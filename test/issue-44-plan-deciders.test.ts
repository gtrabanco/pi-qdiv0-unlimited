/**
 * Issue #44: qdiv0/auto uses only the user's plan by default.
 * Same model -> no decision; plan deciders first, public only on a pin;
 * failure falls through to the second decider; no decision never lands on a
 * paid complex model.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
	bootRegisteredQdiv0,
	capturingFetch,
	createTempDir,
	removeTempDir,
	saveQdiv0Env,
	restoreQdiv0Env,
	writeQdiv0Config,
	type CapturedRequest,
	type RegisteredQdiv0,
} from "./registered-qdiv0.ts";

let baseCwd: string;
let baseAgentDir: string;
let savedEnv: Record<string, string | undefined>;

beforeAll(async () => {
	baseCwd = createTempDir("qdiv0-issue44-base-");
	baseAgentDir = createTempDir("qdiv0-issue44-agent-");
	savedEnv = saveQdiv0Env();
});

afterAll(() => {
	restoreQdiv0Env(savedEnv);
	removeTempDir(baseCwd);
	removeTempDir(baseAgentDir);
});

beforeEach(() => {
	delete process.env.QDIV0_PARANOID;
	delete process.env.QDIV0_WEB_SEARCH;
	delete process.env.QDIV0_VECTOR_DB;
});

function systemOneResponse(complex = false): Response {
	const pComplex = complex ? 0.9 : 0.1;
	return new Response(
		JSON.stringify({
			answers: {
				complexity: {
					type: "choice",
					choice: complex ? "complex" : "standard",
					confidence: Math.max(pComplex, 1 - pComplex),
					probabilities: { complex: pComplex, standard: 1 - pComplex },
				},
			},
			usage: { input_tokens: 10, output_tokens: 0 },
		}),
		{ status: 200, headers: { "content-type": "application/json" } },
	);
}

function routeHelper(
	registered: RegisteredQdiv0,
	options: {
		models?: (provider: string, id: string) => unknown;
		responders?: (request: CapturedRequest) => Response;
		hideClassifiers?: boolean;
	} = {},
) {
	const router = registered.virtualModels.get("qdiv0/auto");
	if (!router) throw new Error("qdiv0/auto was not registered");
	const provider = registered.provider;
	const all = provider.getAllModels();
	const requests: CapturedRequest[] = [];
	const mock = capturingFetch((request) => {
		requests.push(request);
		if (options.responders) return options.responders(request);
		if (request.url.endsWith("/systemone")) return systemOneResponse();
		return new Response("unexpected", { status: 500 });
	});
	const registry = {
		findOfType(type: string, providerId: string, id: string) {
			if (options.hideClassifiers || type !== "classifier") return undefined;
			return all.find((model: any) => model.provider === providerId && model.id === id && model.type === "classifier");
		},
		find(providerId: string, id: string) {
			if (options.models) return options.models(providerId, id);
			return provider.getModels().find((model: any) => model.provider === providerId && model.id === id);
		},
		getProviderAuthStatus(providerId: string) {
			return { configured: providerId === "qdiv0" };
		},
		classify: (model: unknown, context: unknown, opts: unknown) =>
			provider.classify(model, context, { ...(opts as object), apiKey: "dummy", fetch: mock.fetch }),
	};
	return {
		requests,
		route: (state?: unknown) =>
			router.route(
				{
					model: { provider: "qdiv0", id: "auto", api: "pi-virtual" },
					thinkingLevel: "off",
					reason: "user",
					messages: [{ role: "user", content: "hello" }],
					state,
				} as never,
				{ modelRegistry: registry } as never,
			),
	};
}

async function withBoot<T>(config: unknown, run: (registered: RegisteredQdiv0) => Promise<T>): Promise<T> {
	const cwd = createTempDir("qdiv0-issue44-ws-");
	const agentDir = createTempDir("qdiv0-issue44-agent-");
	if (config !== undefined) writeQdiv0Config(cwd, config);
	const registered = await bootRegisteredQdiv0({ cwd, agentDir });
	try {
		process.chdir(cwd);
		return await run(registered);
	} finally {
		registered.restore();
		removeTempDir(cwd);
		removeTempDir(agentDir);
	}
}

describe("issue #44 plan-only deciders", () => {
	test("the default decider is the plan's subscription:cloudflare/clef-2, not public:clef-2", async () => {
		await withBoot(undefined, async (registered) => {
			const harness = routeHelper(registered);
			const result = await harness.route();
			expect(result.model.id).toBe("unlimited:qwen/qwen4-35b");
			const calls = harness.requests.filter((r) => r.url.endsWith("/systemone"));
			expect(calls).toHaveLength(1);
			expect(calls[0]?.body?.model).toBe("subscription:cloudflare/clef-2");
		});
	});

	test("same standard/complex model skips the decision completely", async () => {
		await withBoot(undefined, async (registered) => {
			const onlyQwen = (providerId: string, id: string) => {
				if (id !== "unlimited:qwen/qwen4-35b") return undefined;
				return registered.provider.getModels().find((m: any) => m.provider === providerId && m.id === id);
			};
			const harness = routeHelper(registered, { models: onlyQwen });
			const result = await harness.route();
			expect(result.model.id).toBe("unlimited:qwen/qwen4-35b");
			expect(harness.requests.filter((r) => r.url.endsWith("/systemone"))).toHaveLength(0);
		});
	});

	test("a failing first decider falls through to the second plan decider", async () => {
		await withBoot(undefined, async (registered) => {
			const harness = routeHelper(registered, {
				responders: (request) => {
					if (!request.url.endsWith("/systemone")) return new Response("unexpected", { status: 500 });
					const model = String(request.body?.model ?? "");
					if (model === "subscription:cloudflare/clef-2") return new Response("bad decider", { status: 400 });
					return systemOneResponse(true);
				},
			});
			const result = await harness.route();
			expect(result.model.id).toBe("unlimited:z.ai/glm-5.3-flash");
			const calls = harness.requests.filter((r) => r.url.endsWith("/systemone"));
			const models = calls.map((r) => r.body?.model);
			expect(models[0]).toBe("subscription:cloudflare/clef-2");
			expect(models.at(-1)).toBe("subscription:cloudflare/clef-flash");
			expect(models.every((model) => model.startsWith("subscription:cloudflare/clef-"))).toBe(true);
		});
	});

	test("a public:clef-2 decider is used only when pinned", async () => {
		await withBoot({ router: { decider: { provider: "qdiv0", model: "public:clef-2" } } }, async (registered) => {
			const harness = routeHelper(registered);
			await harness.route();
			const calls = harness.requests.filter((r) => r.url.endsWith("/systemone"));
			expect(calls).toHaveLength(1);
			expect(calls[0]?.body?.model).toBe("public:clef-2");
		});
	});

	test("no decision never falls to a configured credit-priced complex model", async () => {
		await withBoot({ router: { routing: { complex: "subscription:openai/gpt-6-luna" } } }, async (registered) => {
			const harness = routeHelper(registered, { hideClassifiers: true });
			const first = await harness.route();
			expect(first.model.id).toStartWith("unlimited:");
			expect(first.model.id).not.toBe("subscription:openai/gpt-6-luna");
			const second = await harness.route(first.state);
			expect(second.model.id).toBe(first.model.id);
			expect(harness.requests.filter((r) => r.url.endsWith("/systemone"))).toHaveLength(0);
		});
	});
});
