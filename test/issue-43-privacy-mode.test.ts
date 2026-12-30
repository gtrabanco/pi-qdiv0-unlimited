/**
 * Issue #43: privacy mode only protects chat. While it is on, qdiv0/auto must
 * not call the unmasked decider and the image/video tools must refuse before
 * sending text or images to endpoints QDivZero does not mask.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	bootRegisteredQdiv0,
	capturingFetch,
	createTempDir,
	removeTempDir,
	saveQdiv0Env,
	restoreQdiv0Env,
	type RegisteredQdiv0,
} from "./registered-qdiv0.ts";

let registered: RegisteredQdiv0;
let baseCwd: string;
let baseAgentDir: string;
let savedEnv: Record<string, string | undefined>;

beforeAll(async () => {
	baseCwd = createTempDir("qdiv0-issue43-base-");
	baseAgentDir = createTempDir("qdiv0-issue43-agent-");
	registered = await bootRegisteredQdiv0({ cwd: baseCwd, agentDir: baseAgentDir });
	savedEnv = saveQdiv0Env();
});

afterAll(() => {
	registered.restore();
	restoreQdiv0Env(savedEnv);
	removeTempDir(baseCwd);
	removeTempDir(baseAgentDir);
});

beforeEach(() => {
	delete process.env.QDIV0_PARANOID;
	delete process.env.QDIV0_WEB_SEARCH;
	delete process.env.QDIV0_VECTOR_DB;
});

function workspace(): string {
	const dir = createTempDir("qdiv0-issue43-ws-");
	process.chdir(dir);
	return dir;
}

function routerRoute(requests: Array<{ url: string; body: any }>) {
	const router = registered.virtualModels.get("qdiv0/auto");
	if (!router) throw new Error("qdiv0/auto was not registered");
	const provider = registered.provider;
	const all = provider.getAllModels();
	const mock = capturingFetch((request) => {
		requests.push({ url: request.url, body: request.body });
		if (request.url.endsWith("/systemone")) {
			return new Response("unavailable", { status: 503 });
		}
		return new Response("unexpected", { status: 500 });
	});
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
	return { router, registry };
}

describe("issue #43 privacy mode", () => {
	test("qdiv0/auto skips the decider and uses an unlimited model while paranoid mode is on", async () => {
		workspace();
		process.env.QDIV0_PARANOID = "mask";
		const requests: Array<{ url: string; body: any }> = [];
		const { router, registry } = routerRoute(requests);
		const route = await router.route(
			{
				model: { provider: "qdiv0", id: "auto", api: "pi-virtual" },
				thinkingLevel: "off",
				reason: "user",
				messages: [{ role: "user", content: "hello from a masked session" }],
				state: undefined,
			} as never,
			{ modelRegistry: registry } as never,
		);
		expect(requests.filter((request) => request.url.endsWith("/systemone"))).toHaveLength(0);
		expect(String(route.model.id)).toStartWith("unlimited:");
	});

	test("image, edit and video tools refuse before sending while paranoid mode is on", async () => {
		const dir = workspace();
		const source = join(dir, "source.png");
		writeFileSync(source, Buffer.from("iVBORw0KGgoAAAANSUhEUg==", "base64"));
		process.env.QDIV0_PARANOID = "mask";
		process.env.QDIV0_API_KEY = "dummy";
		process.env.QDIV0_OUTPUT_DIR = dir;

		const originalFetch = globalThis.fetch;
		let networkCalls = 0;
		(globalThis as { fetch: typeof fetch }).fetch = (async () => {
			networkCalls += 1;
			return new Response("unexpected", { status: 500 });
		}) as unknown as typeof fetch;
		try {
			const cases: Array<[string, Record<string, unknown>]> = [
				["qdiv0_generate_image", { prompt: "a red square" }],
				["qdiv0_edit_image", { prompt: "make it blue", file: source }],
				["qdiv0_generate_video", { prompt: "a cat", seconds: 4 }],
			];
			for (const [name, params] of cases) {
				const tool = registered.tools.get(name);
				expect(tool).toBeDefined();
				const result = await tool.execute("call", params, new AbortController().signal, undefined, {});
				expect(result.isError).toBe(true);
				expect(result.content[0]?.text).toContain("privacy mode");
				expect(result.content[0]?.text).toContain("masked");
			}
			expect(networkCalls).toBe(0);
		} finally {
			(globalThis as { fetch: typeof fetch }).fetch = originalFetch;
		}
	});
});
