/**
 * Issue #39 R4: qdiv0/auto classifies again through the registered provider,
 * every catalogued Clef id is usable as an exact router.decider.model pin,
 * and the classifiers never leak into the chat models.
 */
import { describe, expect, test } from "bun:test";
import {
	bootRegisteredQdiv0,
	capturingFetch,
	createTempDir,
	removeTempDir,
	writeQdiv0Config,
	type CapturedRequest,
	type RegisteredQdiv0,
} from "./registered-qdiv0.ts";

const CLEF_IDS = ["public:clef-2", "subscription:cloudflare/clef-2", "subscription:cloudflare/clef-flash"] as const;

function systemOneResponse(pComplex: number): Response {
	const complex = pComplex >= 0.5;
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

function chatChunkResponse(): Response {
	const base = { id: "chatcmpl-test", object: "chat.completion.chunk", created: 1, model: "unlimited:fusion" };
	const events = [
		{ ...base, choices: [{ index: 0, delta: { role: "assistant", content: "ok" }, finish_reason: null }] },
		{
			...base,
			choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
			usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 },
		},
	];
	return new Response(`${events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("")}data: [DONE]\n\n`, {
		status: 200,
		headers: { "content-type": "text/event-stream" },
	});
}

async function routeOnce(
	registered: RegisteredQdiv0,
	prompt: string,
	state: unknown,
	mockRequests: CapturedRequest[],
): Promise<any> {
	const mock = capturingFetch((request) => {
		mockRequests.push(request);
		if (request.url.endsWith("/systemone")) {
			const hard = /hard|complex|refactor|redesign|migrate|architecture/i.test(prompt);
			return systemOneResponse(hard ? 0.9 : 0.1);
		}
		return chatChunkResponse();
	});
	const router = registered.virtualModels.get("qdiv0/auto");
	if (!router) throw new Error("qdiv0/auto was not registered");
	const provider = registered.provider;
	const all = provider.getAllModels();
	const registry = {
		findOfType(type: string, providerId: string, id: string) {
			if (type !== "classifier") return undefined;
			return all.find((model: any) => model.provider === providerId && model.id === id && model.type === "classifier");
		},
		find(providerId: string, id: string) {
			return provider.getModels().find((model: any) => model.provider === providerId && model.id === id);
		},
		getProviderAuthStatus(providerId: string) {
			return { configured: providerId === "qdiv0" };
		},
		classify: (model: unknown, context: unknown, options: unknown) =>
			provider.classify(model, context, { ...(options as object), apiKey: "dummy", fetch: mock.fetch }),
	};
	return router.route(
		{
			model: { provider: "qdiv0", id: "auto", api: "pi-virtual" },
			thinkingLevel: "off",
			reason: "user",
			messages: [{ role: "user", content: prompt }],
			state,
		} as never,
		{ modelRegistry: registry } as never,
	);
}

async function withBoot<T>(config: unknown, run: (registered: RegisteredQdiv0) => Promise<T>): Promise<T> {
	const cwd = createTempDir("qdiv0-issue39-decider-");
	if (config !== undefined) writeQdiv0Config(cwd, config);
	const registered = await bootRegisteredQdiv0({ cwd });
	try {
		return await run(registered);
	} finally {
		registered.restore();
		removeTempDir(cwd);
	}
}

describe("R4 classifier registration and decider routing", () => {
	test("classifiers are registered with the provider and never appear among chat models", async () => {
		await withBoot(undefined, async (registered) => {
			const chatIds = registered.provider.getModels().map((model: any) => model.id);
			for (const id of CLEF_IDS) expect(chatIds).not.toContain(id);
			expect(registered.provider.getModels().every((model: any) => model.type !== "classifier")).toBe(true);
			const all = registered.provider.getAllModels();
			const allIds = all.map((model: any) => model.id);
			for (const id of CLEF_IDS) expect(allIds).toContain(id);
			const classifierIds = all
				.filter((model: any) => model.type === "classifier")
				.map((model: any) => model.id)
				.sort();
			expect(classifierIds).toEqual([...CLEF_IDS].sort());
			expect(typeof registered.provider.classify).toBe("function");
		});
	});

	test("qdiv0/auto sends one /v1/systemone per session and routes standard to standard, complex to complex", async () => {
		await withBoot(undefined, async (registered) => {
			const requests: CapturedRequest[] = [];
			const standard = await routeOnce(registered, "fix this typo", undefined, requests);
			expect(standard.model.id).toBe("unlimited:qwen/qwen4-35b");
			expect(requests.filter((r) => r.url.endsWith("/systemone"))).toHaveLength(1);
			expect(requests[0]?.body?.model).toBe("subscription:cloudflare/clef-2");
			// Same session branch: the stored state skips classifying again.
			const continuation = await routeOnce(registered, "fix this typo", standard.state, requests);
			expect(continuation.model.id).toBe("unlimited:qwen/qwen4-35b");
			expect(requests.filter((r) => r.url.endsWith("/systemone"))).toHaveLength(1);
			// New session: one classification and the complex default.
			const complex = await routeOnce(
				registered,
				"Refactor the whole billing module and explain architecture tradeoffs",
				undefined,
				requests,
			);
			expect(complex.model.id).toBe("unlimited:z.ai/glm-5.3-flash");
			expect(requests.filter((r) => r.url.endsWith("/systemone"))).toHaveLength(2);
		});
	});

	test("no pin keeps the default plan decider order (subscription clef-2 first)", async () => {
		await withBoot(undefined, async (registered) => {
			const requests: CapturedRequest[] = [];
			const result = await routeOnce(registered, "fix this typo", undefined, requests);
			expect(result.model.id).toBe("unlimited:qwen/qwen4-35b");
			expect(requests.filter((r) => r.url.endsWith("/systemone"))).toHaveLength(1);
			expect(requests[0]?.body?.model).toBe("subscription:cloudflare/clef-2");
		});
	});

	for (const deciderModel of CLEF_IDS) {
		test(`router.decider.model pin to ${deciderModel} is used exactly`, async () => {
			await withBoot({ router: { decider: { provider: "qdiv0", model: deciderModel } } }, async (registered) => {
				const requests: CapturedRequest[] = [];
				const result = await routeOnce(registered, "fix this typo", undefined, requests);
				expect(result.model.id).toBe("unlimited:qwen/qwen4-35b");
				const systemOne = requests.filter((r) => r.url.endsWith("/systemone"));
				expect(systemOne).toHaveLength(1);
				expect(systemOne[0]?.body?.model).toBe(deciderModel);
			});
		});
	}
});
