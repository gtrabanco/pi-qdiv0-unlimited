/**
 * The QDivZero catalog through pi-provider-core's seams (issue #34).
 *
 * The core owns the machinery (the two-layer merge, `resolveCatalog`, the
 * overlay, the read paths). This package owns the DATA: the generated
 * snapshot installed through `setCatalogAccess`. These tests pin the
 * MEASURED CATALOG answers through the core's public catalog surface —
 * `baselineModels` and `resolveCatalog` — plus the catalog scope decision
 * (live ids outside the plan are reported, never registered).
 */

import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { activateQdiv0ProfileForTest, deactivateQdiv0ProfileForTest } from "./profile-scope.ts";
import { QDIV0_GENERATED_MODELS } from "../scripts/models.generated.ts";
import { baselineModels, installQdiv0Catalog, QDIV0_PROFILE, resolveCatalog } from "../src/fetch-models.ts";

// The core's attribution strip on the served set throws without an active
// profile (1.12.2); every `baselineModels`/`resolveCatalog` read builds one.
beforeAll(activateQdiv0ProfileForTest);
afterAll(deactivateQdiv0ProfileForTest);

const SOURCE = {
	providerId: "qdiv0",
	baseUrl: "https://api.qdiv0.com/v1",
} as const;

beforeAll(activateQdiv0ProfileForTest);
afterAll(deactivateQdiv0ProfileForTest);

function jsonFetch(body: unknown, status = 200): typeof fetch {
	return (async () =>
		new Response(typeof body === "string" ? body : JSON.stringify(body), {
			status,
			headers: { "Content-Type": "application/json" },
		})) as unknown as typeof fetch;
}

function hangingFetch(): typeof fetch {
	return ((_input: unknown, init?: RequestInit) =>
		new Promise<Response>((_resolve, reject) => {
			init?.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
		})) as unknown as typeof fetch;
}

function catalogOnce() {
	installQdiv0Catalog();
}

describe("baselineModels (generated snapshot through the core seam)", () => {
	test("returns the full generated chat catalog as pi-ai models", () => {
		catalogOnce();
		const models = baselineModels(SOURCE);
		const chatEntries = QDIV0_GENERATED_MODELS.filter((entry) => entry.type !== "classifier");
		expect(models.length).toBe(chatEntries.length);
		for (const model of models) {
			expect(model.api).toBe("openai-completions");
			expect(model.provider).toBe("qdiv0");
			expect(model.baseUrl).toBe(SOURCE.baseUrl);
			expect(model.id).not.toBe("subscription:cloudflare/clef-flash");
		}
	});

	test("covers the plan models with their measured limits (unlimited + subscription)", () => {
		catalogOnce();
		const byIdAll = new Map(baselineModels(SOURCE).map((model) => [model.id, model]));
		expect(byIdAll.get("subscription:z.ai/glm-5.3")).toMatchObject({
			contextWindow: 327_680,
			maxTokens: 131_072,
			reasoning: true,
		});
		expect(byIdAll.get("subscription:moonshotai/kimi-k3.1-pro")).toMatchObject({
			contextWindow: 1_113_088,
			maxTokens: 131_072,
			reasoning: true,
			input: ["text", "image"],
		});
		expect(byIdAll.get("subscription:amazon/ergo-1.0")).toMatchObject({
			contextWindow: 1_000_000,
			maxTokens: 131_072,
		});
	});

	test("covers the unlimited family including the measured LoRA adapters", () => {
		catalogOnce();
		const byId = new Map(baselineModels(SOURCE).map((model) => [model.id, model]));
		expect(byId.get("unlimited:qwen/qwen-3.8-27b")).toMatchObject({
			contextWindow: 262_144,
			maxTokens: 262_144,
			reasoning: true,
			input: ["text", "image"],
		});
		expect(byId.get("unlimited:qwen/qwen4-35b")).toMatchObject({
			contextWindow: 262_144,
			maxTokens: 262_144,
			reasoning: true,
		});
		expect(byId.get("unlimited:qwen/qwen4-35b-pi")).toMatchObject({
			contextWindow: 262_144,
			reasoning: true,
		});
		// Issue #34: the -hermes / -opencode exclusions were relaxed — the rows
		// were measured 2026-12-22 and both are unlimited 0-credit models.
		expect(byId.get("unlimited:qwen/qwen4-35b-hermes")).toMatchObject({
			contextWindow: 262_144,
			maxTokens: 262_144,
			reasoning: true,
			input: ["text", "image"],
		});
		expect(byId.get("unlimited:qwen/qwen4-35b-opencode")).toMatchObject({
			contextWindow: 262_144,
			maxTokens: 262_144,
			reasoning: true,
			input: ["text", "image"],
		});
		expect(byId.get("unlimited:fusion")).toMatchObject({
			contextWindow: 262_144,
			maxTokens: 262_144,
			reasoning: false,
		});
		expect(byId.get("unlimited:z.ai/glm-5.3-flash")).toMatchObject({
			contextWindow: 1_000_000,
			maxTokens: 262_144,
			reasoning: true,
		});
	});

	test("finish-reason compat stays true so truncation is retryable", () => {
		catalogOnce();
		for (const model of baselineModels(SOURCE)) {
			expect(model.compat?.supportsFinishReason, model.id).toBe(true);
		}
	});
});

describe("resolveCatalog (live × generated through the core)", () => {
	test("catalogued ids register with the generated data; a non-chat id stays out", async () => {
		catalogOnce();
		const { models, liveIds, unknownIds, nonChatIds } = await resolveCatalog(SOURCE, {
			fetchImpl: jsonFetch({
				data: [
					{
						id: "unlimited:qwen/qwen4-35b",
						context_length: 262_144,
						capabilities: ["completion", "tools"],
					},
					{
						id: "subscription:z.ai/glm-5.3",
						context_length: 327_680,
						capabilities: ["completion", "vision"],
					},
					// Non-chat by its own capabilities: excluded, never a chat model.
					{ id: "public:qwen/qwen3-embedding-8b", context_length: 8_192, capabilities: ["embedding"] },
				],
			}),
		});
		expect(liveIds).toBeDefined();
		expect(models.map((m) => m.id).sort()).toEqual(["subscription:z.ai/glm-5.3", "unlimited:qwen/qwen4-35b"]);
		const qwen = models.find((model) => model.id === "unlimited:qwen/qwen4-35b")!;
		expect(qwen.contextWindow).toBe(262_144);
		expect(nonChatIds).toEqual(["public:qwen/qwen3-embedding-8b"]);
		expect(unknownIds).toEqual([]);
	});

	test("an out-of-catalog live chat id registers conservatively (the core's scope)", async () => {
		// Catalog scope CHANGE with the adoption (issue #34): the core's merge
		// registers an unknown live chat id with the conservative placeholder
		// (128K/4K, text-only, no reasoning claim) instead of the 2026-12-09
		// "report, never register" rule. The endpoint's own capability list
		// (`completion`) is the core's registration authority, so a tier id the
		// key can actually call is now served — with limits taken as
		// UNKNOWN_MODEL_LIMITS, never fabricating a capability claim.
		catalogOnce();
		const { models } = await resolveCatalog(SOURCE, {
			fetchImpl: jsonFetch({
				data: [{ id: "public:gpt-6.1-sol", context_length: 1_050_000, capabilities: ["completion"] }],
			}),
		});
		const served = models.find((model) => model.id === "public:gpt-6.1-sol");
		expect(served).toMatchObject({
			contextWindow: 128_000,
			maxTokens: 4_096,
			reasoning: false,
			input: ["text"],
		});
	});

	test("the endpoint's canonical limits win over the snapshot", async () => {
		// The core's live-row parser reads `context_window` / `max_input_tokens`
		// (its wire contract). QDivZero's own rows publish `context_length`
		// (measured 2026-12-09) — a field the core does not read, recorded as
		// the adoption's KNOWN DELTA in docs/fix/34-adopt-pi-provider-core:
		// between regenerations, a changed limit reaches users only through a
		// catalog data PR. This case pins the core's canonical path so a future
		// core that reads the QDivZero field flips this to live-wins.
		catalogOnce();
		const { models } = await resolveCatalog(SOURCE, {
			fetchImpl: jsonFetch({
				data: [
					{
						id: "unlimited:qwen/qwen4-35b",
						context_window: 512_000,
						capabilities: ["completion"],
					},
				],
			}),
		});
		expect(models[0]!.contextWindow).toBe(512_000);
	});

	test("failure falls back entirely to the generated chat catalog", async () => {
		catalogOnce();
		const { models, liveIds } = await resolveCatalog(SOURCE, {
			timeoutMs: 25,
			fetchImpl: hangingFetch(),
		});
		expect(liveIds).toBeUndefined();
		const chatEntries = QDIV0_GENERATED_MODELS.filter((entry) => entry.type !== "classifier");
		expect(models.length).toBe(chatEntries.length);
	});

	test("auth error (401) falls back to the generated catalog", async () => {
		catalogOnce();
		const { models, liveIds } = await resolveCatalog(SOURCE, {
			fetchImpl: jsonFetch({ error: { message: "Authentication Error" } }, 401),
		});
		expect(liveIds).toBeUndefined();
		const chatEntries = QDIV0_GENERATED_MODELS.filter((entry) => entry.type !== "classifier");
		expect(models.length).toBe(chatEntries.length);
	});

	test("empty live catalog falls back to the generated catalog", async () => {
		catalogOnce();
		const { models, liveIds } = await resolveCatalog(SOURCE, {
			fetchImpl: jsonFetch({ data: [] }),
		});
		expect(liveIds).toBeUndefined();
		const chatEntries = QDIV0_GENERATED_MODELS.filter((entry) => entry.type !== "classifier");
		expect(models.length).toBe(chatEntries.length);
	});
});

describe("catalog install (seam contract)", () => {
	test("QDIV0_PROFILE carries the measured generic-400 signal", () => {
		// Measured 2026-12-09, 3/3 at ~280k tokens: the over-capacity 400 body.
		expect(QDIV0_PROFILE.signals.genericBadRequest).toBe("GPU selection or capacity is unavailable.");
	});
});
