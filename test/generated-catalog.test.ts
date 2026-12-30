/**
 * Contract tests for the generated fallback catalog (scripts/models.generated.ts)
 * and the manual override layer (scripts/manual-overrides.ts).
 *
 * QDivZero's `/v1/models` reports ids, `context_length` and `capabilities` but
 * nothing about effort ladders or modalities, so MANUAL_OVERRIDES exists: every
 * value not on the wire is recorded there with a dated provenance note (live
 * probe 2026-12-09 and/or https://qdiv0.com/en/docs/unlimited/) instead of
 * hand-editing the generated file. A measurement beats the docs.
 */

import { describe, expect, test } from "bun:test";
import { DETAILED_MODELS, MANUAL_OVERRIDES } from "../scripts/manual-overrides.ts";
import { GENERATED_CATALOG_META, QDIV0_GENERATED_MODELS } from "../scripts/models.generated.ts";

const byId = new Map(QDIV0_GENERATED_MODELS.map((entry) => [entry.id, entry]));

describe("manual overrides in the generated catalog", () => {
	test("catalog covers the whole plan: unlimited ids + the credit-priced subscription ids (2026-12-09)", () => {
		// The plan is the credits endpoint's model list (measured 2026-12-09):
		// 5 `unlimited:*` ids at 0 credits at the time (the 2026-12-17 launch
		// added qwen4-35b-pi, also 0 credits) + 15 `subscription:*` rows at
		// per-Mtok credit rates. The catalog registers the chat subscription
		// rows too (the embedding/whisper/clef rows are not chat models), so
		// everything the plan serves appears in the selector. The `public:*`
		// tier is NOT part of the plan and stays out, except public:clef-2.
		// Issue #34 relaxed the -hermes/-opencode exclusion (2026-12-28): the
		// package is catalog-only now and both adapters were fully measured on
		// 2026-12-22, so all three Qwen4 LoRA specializations are catalogued.
		const ids = [...byId.keys()].sort();
		expect(ids.filter((id) => id.startsWith("unlimited:"))).toEqual([
			"unlimited:fusion",
			"unlimited:qwen/qwen-3.8-27b",
			"unlimited:qwen/qwen3.6-35b",
			"unlimited:qwen/qwen4-35b",
			"unlimited:qwen/qwen4-35b-hermes",
			"unlimited:qwen/qwen4-35b-opencode",
			"unlimited:qwen/qwen4-35b-pi",
			"unlimited:z.ai/glm-5.3-flash",
		]);
		expect(ids.filter((id) => id.startsWith("subscription:"))).toEqual([
			"subscription:amazon/ergo-1.0",
			"subscription:cloudflare/clef-2",
			"subscription:cloudflare/clef-flash",
			"subscription:deepseek/deepseek-v4-flash-0731",
			"subscription:deepseek/deepseek-v4.1-flash",
			"subscription:deepseek/deepseek-v4.1-flash-1017",
			"subscription:deepseek/deepseek-v4.1-flash-1214",
			"subscription:moonshotai/kimi-k3",
			"subscription:moonshotai/kimi-k3.1-pro",
			"subscription:openai/gpt-6-astra",
			"subscription:openai/gpt-6-luna",
			"subscription:openai/gpt-6.1-sol",
			"subscription:openai/gpt-6.1-terra",
			"subscription:openai/gpt-6.2-astra",
			"subscription:openai/gpt-6.2-sol",
			"subscription:openai/gpt-6.3-astra",
			"subscription:qwen/qwen4-35-max-context",
			"subscription:thinkingmachines/inkling-2-small",
			"subscription:z.ai/glm-5.3",
			"subscription:z.ai/glm-5.3-flash",
			"subscription:z.ai/glm-5.4",
		]);
		expect(
			ids.every((id) => id.startsWith("unlimited:") || id.startsWith("subscription:") || id === "public:clef-2"),
		).toBe(true);
		// The decider is the one classifier entry: it never appears in /model,
		// the decision router resolves it from the provider catalog instead.
		expect(byId.get("subscription:cloudflare/clef-flash")?.type).toBe("classifier");
		// public:clef-2 is the same kind of row (public tier, 2026-12-12), kept for explicit pins.
		expect(byId.get("public:clef-2")?.type).toBe("classifier");
	});

	const MODELS = [
		{
			id: "unlimited:qwen/qwen-3.8-27b",
			name: "Qwen 3.8 27B",
			contextWindow: 262_144,
			reasoning: true,
		},
		{
			id: "unlimited:qwen/qwen3.6-35b",
			name: "Qwen3.6 35B",
			contextWindow: 256_000,
			reasoning: true,
		},
		{
			id: "unlimited:qwen/qwen4-35b",
			name: "Qwen4 35B-A3B",
			contextWindow: 262_144,
			reasoning: true,
		},
		{
			id: "unlimited:fusion",
			name: "Fusion",
			contextWindow: 262_144,
			reasoning: false,
		},
		{
			id: "unlimited:z.ai/glm-5.3-flash",
			name: "GLM 5.3 Flash",
			contextWindow: 1_000_000,
			reasoning: true,
		},
	] as const;
	for (const expected of MODELS) {
		test(`${expected.id} ships its measured capabilities with provenance (2026-12-09)`, () => {
			const entry = byId.get(expected.id);
			expect(entry).toBeDefined();
			expect(entry!.name).toBe(expected.name);
			expect(entry!.contextWindow).toBe(expected.contextWindow);
			expect(entry!.maxTokens).toBe(262_144);
			expect(entry!.input).toEqual(["text", "image"]);
			expect(entry!.reasoning).toBe(expected.reasoning);
			expect(entry!.cost).toEqual({
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
			});
			expect(entry!.compat?.supportsFinishReason).toBe(true);
			expect(entry!.compat?.supportsUsageInStreaming).toBe(true);
			expect(entry!.compat?.maxTokensField).toBe("max_tokens");
			expect(entry!.compat?.supportsMidConvoSystemMessages).toBe(true);
			const provenance =
				entry!.notes?.filter(
					(n) =>
						n.includes("2026-12-09") &&
						(n.includes("qdiv0.com/en/docs/unlimited") || n.includes("billing/subscriptions/credits")),
				) ?? [];
			expect(provenance.length, `${expected.id} provenance note`).toBeGreaterThan(0);
		});
	}

	test("the Qwen models carry the measured ladder without minimal or max", () => {
		// MEASURED: none→0 reasoning tokens, low/medium/high/xhigh reasoned,
		// minimal and max → HTTP 400. `minimal: null` suppresses the level and
		// the ladder stops before xhigh's opt-in neighbor.
		for (const id of ["unlimited:qwen/qwen-3.8-27b", "unlimited:qwen/qwen3.6-35b", "unlimited:qwen/qwen4-35b"]) {
			const entry = byId.get(id);
			expect(entry!.reasoningEffortValues).toEqual(["none", "low", "medium", "high", "xhigh"]);
			expect(entry!.thinkingLevelMap).toEqual({
				off: "none",
				minimal: null,
				xhigh: "xhigh",
			});
		}
	});

	test("GLM 5.3 Flash carries the full measured ladder with both opt-in entries", () => {
		// MEASURED: none|minimal|low|medium|high|xhigh|max all answer 200 — the
		// only unlimited model that accepts minimal and max.
		const entry = byId.get("unlimited:z.ai/glm-5.3-flash");
		expect(entry!.reasoningEffortValues).toEqual(["none", "minimal", "low", "medium", "high", "xhigh", "max"]);
		expect(entry!.thinkingLevelMap).toEqual({
			off: "none",
			xhigh: "xhigh",
			max: "max",
		});
	});

	test("fusion declares no effort ladder and no thinkingLevelMap", () => {
		// MEASURED: 0 reasoning tokens at every level — nothing to send.
		const entry = byId.get("unlimited:fusion");
		expect(entry!.reasoningEffortValues).toBeUndefined();
		expect(entry!.thinkingLevelMap).toBeUndefined();
	});

	test("every manual entry reaches the catalog with its provenance note", () => {
		for (const [modelId, manual] of Object.entries(DETAILED_MODELS)) {
			const entry = byId.get(modelId);
			expect(entry, `generated catalog is missing "${modelId}"`).toBeDefined();
			expect(entry!.contextWindow, `${modelId}.contextWindow`).toBe(manual.contextWindow!);
			expect(entry!.maxTokens, `${modelId}.maxTokens`).toBe(manual.maxTokens!);
			expect(entry!.input, `${modelId}.input`).toEqual(manual.input!);
			expect(entry!.reasoning, `${modelId}.reasoning`).toBe(manual.reasoning!);
			expect(
				entry!.notes?.some((value) => value.includes(manual.note)),
				`${modelId} note`,
			).toBe(true);
		}
	});

	test("manual entries never fabricate values or provenance", () => {
		for (const [modelId, manual] of Object.entries(DETAILED_MODELS)) {
			expect(manual.note.trim().length, `${modelId} note`).toBeGreaterThan(40);
			expect(manual.input!.includes("text"), `${modelId} input must include text`).toBe(true);
			expect(manual.contextWindow!, `${modelId} contextWindow`).toBeGreaterThan(0);
			expect(manual.maxTokens!, `${modelId} maxTokens`).toBeGreaterThan(0);
		}
	});

	test("every declared override lands on the generated entry and carries its provenance note", () => {
		for (const [modelId, override] of Object.entries(MANUAL_OVERRIDES)) {
			// PROVIDER_REMOVED_MODEL_IDS exclusions (owner decisions) keep the
			// override as a preserved measurement but out of the catalog.
			const exclusionNote = GENERATED_CATALOG_META.notes.find(
				(n) => n.startsWith("provider-removed:") && n.includes(`"${modelId}"`),
			);
			if (exclusionNote) {
				expect(
					byId.get(modelId),
					`excluded override "${modelId}" must stay out of the generated catalog`,
				).toBeUndefined();
				continue;
			}
			const entry = byId.get(modelId);
			expect(entry, `generated catalog is missing overridden model "${modelId}"`).toBeDefined();
			const { note, ...fields } = override;
			for (const [field, value] of Object.entries(fields)) {
				if (field === "maxTokensField" || field === "midConvoSystemMessages") {
					const compatKey = field === "maxTokensField" ? "maxTokensField" : "supportsMidConvoSystemMessages";
					const compat = (entry!.compat ?? {}) as Record<string, unknown>;
					expect(compat[compatKey], `${modelId}.compat.${compatKey}`).toEqual(value);
				} else {
					expect((entry as unknown as Record<string, unknown>)[field], `${modelId}.${field}`).toEqual(value);
				}
			}
			expect(
				entry!.notes?.some((value) => value === note),
				`${modelId} note`,
			).toBe(true);
		}
	});

	test("every generated entry treats a missing finish_reason as a retryable error (issue #2)", () => {
		expect(QDIV0_GENERATED_MODELS.length).toBeGreaterThan(0);
		for (const entry of QDIV0_GENERATED_MODELS) {
			expect(entry.compat?.supportsFinishReason, entry.id).toBe(true);
		}
		expect(
			GENERATED_CATALOG_META.notes.some((note) => note.includes("supportsFinishReason") && note.includes("true")),
		).toBe(true);
	});

	test("overrides never fabricate values without a note", () => {
		for (const [modelId, override] of Object.entries(MANUAL_OVERRIDES)) {
			const { note, ...fields } = override;
			if (Object.keys(fields).length > 0) {
				expect(note.trim().length, `${modelId} override note`).toBeGreaterThan(20);
			}
		}
	});

	test("the meta records the measured compat and the pinned cost decision", () => {
		const notes = GENERATED_CATALOG_META.notes.join("\n");
		expect(notes).toContain("supportsMidConvoSystemMessages true");
		expect(notes).toContain("QDIV0_CATALOG_COST");
		expect(GENERATED_CATALOG_META.fetchedAt >= "2026-12-09").toBe(true);
	});

	// The request-size wedge fix 2 (session 01a2a920, 2026-12-24): every
	// image-input chat model must declare the per-image resize ceiling so the
	// pi host re-scales media entering history instead of piling multi-MB
	// frames into the serialized request. Migration guard: if the core ever
	// regenerates or replaces this catalog without the resize declaration,
	// this pin fails loudly instead of wedge-ing sessions again.
	test("every image-input chat model declares the per-image resize ceiling (fix 2, session 01a2a920)", () => {
		// Chat models only: classifier rows (clef) cap media with the measured
		// maxPerRequest and never accumulate images in chat history.
		const imageModels = QDIV0_GENERATED_MODELS.filter(
			(entry) => entry.input.includes("image") && entry.type !== "classifier",
		);
		expect(imageModels.length).toBeGreaterThan(0);
		for (const entry of imageModels) {
			const resize = (entry.inputLimits as { images?: { resize?: { maxBytes?: number } } } | undefined)?.images?.resize;
			expect(resize, `${entry.id}.inputLimits.images.resize`).toBeDefined();
			expect(typeof resize?.maxBytes, `${entry.id}.resize.maxBytes`).toBe("number");
			expect(resize?.maxBytes ?? 0, `${entry.id}.resize.maxBytes positive`).toBeGreaterThan(0);
			expect(resize?.maxBytes ?? Infinity, `${entry.id}.resize.maxBytes under the 4.5 MB request limit`).toBeLessThan(
				4_500_000,
			);
			expect(
				entry.notes?.some((note) => note.includes("inputLimits.images.resize")),
				`${entry.id} resize provenance note`,
			).toBe(true);
		}
	});
});
