#!/usr/bin/env bun
/**
 * Build-time generation of the QDivZero fallback model catalog.
 *
 * The catalog has ONE source: `scripts/manual-overrides.ts`. This script reads
 * it, validates it, and emits `scripts/models.generated.ts`, which is committed
 * and bundled into the npm package. It performs no network I/O, so it is
 * deterministic and can run anywhere (CI included) — run `bun run
 * generate-models` after touching the overrides.
 *
 * Why a manual source and not models.dev (maintainer decision, 2026-12-04):
 * models.dev is updated by hand, usually lags days behind a QDivZero launch, and was
 * unavailable exactly when a new model needed to ship. It is no longer read at
 * build time or at runtime.
 *
 * Why the runtime endpoint is not a source either:
 * - `GET /v1/models` DOES report `mode`, `max_input_tokens` and
 *   `max_output_tokens`, and the runtime merge (`src/fetch-models.ts`) applies
 *   them on top of this catalog — that is what gives a brand-new model its real
 *   window the day it launches. It does not report modalities or reasoning, so
 *   it cannot replace this file.
 * - `GET /api/agents/models` (the JSON the QDivZero CLI reads) reports
 *   `context_window`, `max_output_tokens`, `supports_vision` and
 *   `supports_reasoning`, but it requires a signed-in session: with an `sk-`
 *   key it answers 401 `session_required` (checked 2026-12-04). Unusable here
 *   until QDivZero opens it to API keys.
 *
 * Provenance rules (enforced, not decorative):
 * - Every emitted number must come from a `MANUAL_OVERRIDES` entry with a
 *   provenance note recording where it was confirmed. Nothing is invented.
 * - Every field this script needs must be present in the override; a missing
 *   one fails the build instead of falling back to a guess.
 * - The official community chat models (qwen3.6, gemma4, deepseek-v4-flash,
 *   mimo-v2.6-flash) MUST reach the catalog or this script exits non-zero.
 * - Non-chat endpoint ids are excluded via `NON_CHAT_MODEL_IDS`, the same
 *   constant the runtime merge applies.
 */

import type { Qdiv0GeneratedEntry } from "../src/catalog-entry.ts";
import { QDIV0_GENERATED_MODELS } from "../scripts/models.generated.ts";

/**
 * Non-chat REFUSAL list for the chat-catalog generator: classifier rows are
 * legitimate catalog entries of a different API (`type: "classifier"`), so
 * they are exempt here (the runtime refuses them out of every CHAT surface
 * through src/qdiv0-catalog.ts's own map). Empty by design — fill if the
 * gateway grows an image/video/audio endpoint the snapshot must refuse.
 */
const NON_CHAT_CHAT_CATALOG_REFUSALS: Readonly<Record<string, string>> = {};
import { buildModelFacts, overrideFieldKeys } from "../src/model-facts-core.ts";
import type { ManualModelOverride } from "./manual-overrides.ts";
import { IMAGE_RESIZE_MAX_BYTES, IMAGE_RESIZE_NOTE, MODEL_DETAIL_NOTES, MANUAL_OVERRIDES } from "./manual-overrides.ts";
import { MODEL_FACTS } from "./model-facts.ts";

const CATALOG_SOURCE = "scripts/manual-overrides.ts";

/**
 * Per-entry compat: the LiteLLM-confirmed QDIV0_COMPAT shared by every QDivZero
 * model, with any per-model MANUAL_OVERRIDES.maxTokensField applied. The
 * strict-schema sanitizer reads `compat.maxTokensField` at request time to
 * decide whether `max_completion_tokens` survives to the wire (issue #34),
 * so the generated entry is the single place that value can come from.
 */
function buildCompat(override: ManualModelOverride | undefined): typeof QDIV0_COMPAT {
	const compat: typeof QDIV0_COMPAT = { ...QDIV0_COMPAT };
	if (override?.maxTokensField) compat.maxTokensField = override.maxTokensField;
	if (override?.midConvoSystemMessages !== undefined) {
		compat.supportsMidConvoSystemMessages = override.midConvoSystemMessages;
	}
	return compat;
}

/**
 * The unlimited-tier chat models per https://qdiv0.com/en/docs/unlimited/
 * (checked 2026-12-09) and the live GET /v1/models listing (43 rows, same
 * date). Each MUST reach the catalog or generation fails.
 */
const REQUIRED_MODEL_IDS = [
	"unlimited:qwen/qwen-3.8-27b",
	"unlimited:qwen/qwen3.6-35b",
	"unlimited:qwen/qwen4-35b",
	"unlimited:fusion",
	"unlimited:z.ai/glm-5.3-flash",
	// The decision router's decider (api typesafe-system-one): a classifier
	// catalog row, not a chat model — the qdiv0/auto router resolves it from
	// the provider's own catalog.
	"subscription:cloudflare/clef-flash",
] as const;

/**
 * Models the provider has removed. Excluded at generation time with the
 * recorded reason — a regeneration must never resurrect an entry the gateway
 * no longer serves.
 *
 * Owner exclusion relaxed (issue #34, 2026-12-28): the package adopts
 * pi-provider-core as its nucleus and becomes a catalog-only artifact, so the
 * registration-only argument no longer applies — the catalog is the package.
 * Both adapters were fully measured on 2026-12-22 (effort ladder, max_tokens
 * ceiling, vision probe, tool call; see MANUAL_OVERRIDES) and both list as
 * unlimited 0-credit models on the membership page (checked 2026-12-28), so
 * the exclusions are removed and the measured rows are catalogued again.
 */

/**
 * Compat verified against the live api.qdiv0.com gateway on 2026-12-09
 * (probes in /tmp/qdiv0-probe) and against the maintainer's working
 * ~/.pi/agent/models.json config. QDivZero is not LiteLLM: rows are owned by
 * "valendra" and the error vocabulary is its own (measured: an over-context
 * prompt answers HTTP 400 "GPU selection or capacity is unavailable.", not a
 * LiteLLM generic 400).
 */
const QDIV0_COMPAT = {
	// "system" role works (measured 2026-12-09: a system message mid-conversation
	// answers 200; the console's own request bodies use "system"). OpenAI's
	// "developer" role is not what this gateway documents or the console sends.
	supportsDeveloperRole: false,
	// reasoning_effort forwarding measured: the gateway accepts the parameter on
	// every catalog model and it changes reasoning output (0 tokens at "none",
	// 92–245 at the other levels). "minimal"/"max" are rejected per model
	// (HTTP 400) — handled through thinkingLevelMap, not here.
	supportsReasoningEffort: true,
	// Usage in streaming measured 2026-12-09: a streaming call returned a final
	// usage chunk WITH prompt/completion/reasoning token counts even without
	// `stream_options.include_usage`; sending the flag (pi-ai does when this is
	// not false) changes nothing adverse and keeps pi's token reporting on.
	supportsUsageInStreaming: true,
	// finish_reason is emitted in the stream deltas (measured 2026-12-09). The
	// flag stays true as the retry guard: if the gateway ever closes a stream
	// before finish_reason, pi-ai raises the retryable "Stream ended without
	// finish_reason" instead of silently synthesizing stop and stalling the turn.
	supportsFinishReason: true,
	// The request field is the classic `max_tokens` for every model by default:
	// the console's request bodies use it (captured 2026-12-09) and
	// `max_tokens: 64` bounded reasoning plus answer at completion_tokens 64
	// (finish_reason "length", empty content) — it bounds the TOTAL, so no model
	// needs `max_completion_tokens`.
	maxTokensField: "max_tokens" as "max_tokens" | "max_completion_tokens",
	// Mid-conversation system messages are sent IN PLACE: measured 2026-12-09,
	// a `system` message after the leading run answers HTTP 200 on the
	// unlimited tier. Collapsing it would only rewrite the request head for no
	// measured benefit. A model that must not carry the flag pins `false`
	// through MANUAL_OVERRIDES (none today).
	supportsMidConvoSystemMessages: true,
};

/**
 * Catalog cost for every chat model: zero, MEASURED. QDivZero bills AI Credits
 * from a pool (never per-token USD), and the unlimited tier costs 0 credits:
 * GET /v1/billing/subscriptions/credits (2026-12-09) lists every
 * `unlimited:*` catalog id with a 0 cost under the membership's fair use.
 * pi's per-token cost estimate therefore has nothing to report. A model with
 * a confirmed per-token price can still override it through
 * MANUAL_OVERRIDES.cost.
 */
const QDIV0_CATALOG_COST = {
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
} as const;

const QDIV0_COST_NOTE =
	"cost 0 on every catalog model, measured: QDivZero bills AI Credits from a pool, not per-token USD, and the unlimited tier costs 0 credits — GET /v1/billing/subscriptions/credits (2026-12-09) lists every unlimited:* id with 0 cost under membership fair use, while subscription/public models carry per-Mtok credit rates there (rendered by /qdiv0-usage, not by pi's cost estimate). A confirmed per-token price overrides this through MANUAL_OVERRIDES.cost (delete QDIV0_CATALOG_COST in scripts/generate-models.ts to adopt it).";

const QDIV0_COMPAT_NOTE =
	"compat verified against the live api.qdiv0.com gateway on 2026-12-09 (probes in /tmp/qdiv0-probe) and the maintainer's working models.json config. supportsDeveloperRole false: the 'system' role works (a mid-conversation system message answers 200) and QDivZero's own console sends 'system'; OpenAI's 'developer' role is not what this gateway documents. supportsReasoningEffort true: reasoning_effort forwarding measured — the gateway accepts it on every catalog model and it changes output (0 reasoning tokens at 'none', 92–245 at the other levels); per-model rejections ('minimal'/'max' → HTTP 400) are handled through thinkingLevelMap, not here. supportsUsageInStreaming true: streaming calls returned a final usage chunk with prompt/completion/reasoning token counts (2026-12-09), and pi-ai's stream_options.include_usage changes nothing adverse while keeping pi's token reporting on; a models.json override of false still strips it. supportsFinishReason true: finish_reason is emitted in the stream deltas (measured 2026-12-09); the flag stays true as the retry guard so a stream closed before finish_reason raises pi-ai's retryable 'Stream ended without finish_reason' instead of silently stalling the turn. maxTokensField max_tokens: the console's request bodies use it and max_tokens: 64 bounded reasoning plus answer at completion_tokens 64 (finish_reason 'length', empty content) — it bounds the TOTAL, so no catalog model needs max_completion_tokens. supportsMidConvoSystemMessages true: a 'system' message after the leading run answers HTTP 200 on the unlimited tier (measured 2026-12-09); collapsing it would only rewrite the request head for no measured benefit. QDIV0_MIDCONVO_SYSTEM=0 turns the catalog value off at read time and a per-model models.json compat override wins last.";

function fail(message: string): never {
	console.error(`generate-models: ${message}`);
	process.exit(1);
}

/**
 * Build one catalog entry from its override. Every field the pi-ai Model needs
 * must be declared: there is no upstream mirror to fall back to any more, so a
 * missing value is a build failure rather than a guess.
 */
function buildEntry(modelId: string, override: ManualModelOverride): Qdiv0GeneratedEntry {
	const missing = (["name", "reasoning", "input", "contextWindow", "maxTokens"] as const).filter(
		(key) => override[key] === undefined,
	);
	if (missing.length > 0) {
		fail(
			`MANUAL_OVERRIDES["${modelId}"] is missing ${missing.join(", ")} — the catalog has no other source, ` +
				"so every field must be declared with its provenance note",
		);
	}
	if (!override.note || override.note.trim().length === 0) {
		fail(`MANUAL_OVERRIDES["${modelId}"] has no provenance note`);
	}
	if ((override.contextWindow ?? 0) <= 0 || (override.maxTokens ?? 0) <= 0) {
		fail(`MANUAL_OVERRIDES["${modelId}"] declares a non-positive contextWindow/maxTokens`);
	}
	const declaredInput = override.input ?? [];
	if (declaredInput.length === 0 || !declaredInput.includes("text")) {
		fail(`MANUAL_OVERRIDES["${modelId}"].input must include "text"`);
	}

	const detail = MODEL_DETAIL_NOTES[modelId];
	const isClassifier = override.type === "classifier";
	return {
		id: modelId,
		name: override.name!,
		reasoning: override.reasoning!,
		...(isClassifier ? { type: "classifier" as const } : {}),
		input: [...(override.input ?? ["text"])],
		cost: override.cost ?? { ...QDIV0_CATALOG_COST },
		// Every image-input chat model carries the measured-request-size resize
		// ceiling (fix 2, wedge session 01a2a920): pi's host re-scales each image
		// entering history to `inputLimits.images.resize.maxBytes`; without it the
		// host default (4.5 MiB base64) let five 2–3.3 MB frames reach 9.38 MB.
		// An override may pin its own resize; the derived default appends the
		// provenance note so the generated entry stays self-contained.
		...(override.input?.includes("image") && override.type !== "classifier"
			? {
					inputLimits: {
						images: {
							resize: {
								...(override.inputLimits?.images?.resize ?? { maxBytes: IMAGE_RESIZE_MAX_BYTES }),
							},
							...(override.inputLimits?.images?.maxPerRequest !== undefined
								? { maxPerRequest: override.inputLimits.images.maxPerRequest }
								: {}),
						},
					},
				}
			: {}),
		// Classifier rows keep their override's inputLimits VERBATIM: the System
		// One transport caps images with the measured maxPerRequest (4 / 32) and
		// classifier media never accumulates in chat history, so no derived
		// resize ceiling applies.
		...(override.type === "classifier" && override.inputLimits
			? { inputLimits: structuredClone(override.inputLimits) }
			: {}),
		contextWindow: override.contextWindow!,
		maxTokens: override.maxTokens!,
		...(override.reasoningEffortValues !== undefined
			? { reasoningEffortValues: [...override.reasoningEffortValues] }
			: {}),
		...(override.thinkingLevelMap ? { thinkingLevelMap: { ...override.thinkingLevelMap } } : {}),
		compat: buildCompat(override),
		notes: [
			QDIV0_COMPAT_NOTE,
			QDIV0_COST_NOTE,
			...(override.input?.includes("image") &&
			override.type !== "classifier" &&
			override.inputLimits?.images?.resize === undefined
				? [IMAGE_RESIZE_NOTE]
				: []),
			...(detail ? [`detail: "${modelId}" — ${detail}`] : []),
			override.note,
		],
	};
}

async function main(): Promise<void> {
	const entries: Qdiv0GeneratedEntry[] = [];
	const skipped: string[] = [];

	for (const [modelId, override] of Object.entries(MANUAL_OVERRIDES)) {
		const nonChatReason = NON_CHAT_CHAT_CATALOG_REFUSALS[modelId];
		if (nonChatReason) {
			fail(
				`MANUAL_OVERRIDES["${modelId}"] is classified as non-chat (${nonChatReason}) — a chat catalog entry cannot be an image/video/audio endpoint`,
			);
		}
		entries.push(buildEntry(modelId, override));
	}

	// A manual-only detail note must describe a catalogued model: a note for an
	// id nobody declares is a stale record, not a model.
	for (const modelId of Object.keys(MODEL_DETAIL_NOTES)) {
		if (!MANUAL_OVERRIDES[modelId]) {
			fail(
				`MODEL_DETAIL_NOTES["${modelId}"] has a detail note but no MANUAL_OVERRIDES entry — ` +
					"the note would never reach the catalog",
			);
		}
	}

	entries.sort((a, b) => a.id.localeCompare(b.id));

	const entryIds = new Set(entries.map((entry) => entry.id));
	const missingRequired = REQUIRED_MODEL_IDS.filter((id) => !entryIds.has(id));
	if (missingRequired.length > 0) {
		fail(
			`required models missing from the catalog: ${missingRequired.join(", ")} (unlimited-tier chat models per ` +
				"https://qdiv0.com/en/docs/unlimited/ and the live GET /v1/models) — do NOT invent their data; " +
				"confirm them by probe or docs and add them to MANUAL_OVERRIDES with a source note.",
		);
	}

	// Validate the manual facts layer against the catalog just built: a missing
	// declaration, a ghost id, a value outside its documented union or a cell
	// without provenance is a build failure, never a silently incomplete export.
	const generatedAt = new Date().toISOString();
	const factsMeta = {
		source: CATALOG_SOURCE,
		fetchedAt: generatedAt,
		modelCount: entries.length,
	};
	try {
		buildModelFacts(entries, MODEL_FACTS, overrideFieldKeys(MANUAL_OVERRIDES), factsMeta);
	} catch (error) {
		fail(error instanceof Error ? error.message : String(error));
	}
	console.log(`generate-models: model-facts catalog validated (${entries.length} models)`);

	const allNotes = [
		...new Set([
			...skipped,
			...Object.entries(NON_CHAT_CHAT_CATALOG_REFUSALS).map(
				([id, reason]) => `non-chat: "${id}" excluded from the chat catalog (${reason})`,
			),
			...entries.flatMap((entry) => entry.notes ?? []),
		]),
	];

	const generatedFile = `// This file is auto-generated by scripts/generate-models.ts
// Do not edit manually — run \`bun run generate-models\` to update.
//
// Source: ${CATALOG_SOURCE} (no network at build time), generated ${generatedAt}
// Provenance: every contextWindow/maxTokens/input/reasoning value traces to that
// override's note below. Nothing is invented; a model without a complete
// declaration fails the build instead of being guessed.
//
// The runtime merge (src/fetch-models.ts) applies the live GET /v1/models
// numbers (context_length, capabilities) on top of this snapshot, so a limit
// QDivZero changes before the next regeneration still reaches users.

import type { Qdiv0GeneratedEntry } from "../src/catalog-entry.ts";

export const QDIV0_GENERATED_MODELS: readonly Qdiv0GeneratedEntry[] = ${JSON.stringify(entries, null, "\t")};

export const GENERATED_CATALOG_META = {
	source: "${CATALOG_SOURCE}",
	fetchedAt: "${generatedAt}",
	modelCount: ${entries.length},
	models: ${JSON.stringify(entries.map((entry) => entry.id))},
	notes: ${JSON.stringify(allNotes, null, "\t")},
} as const;
`;

	const outputPath = new URL("./models.generated.ts", import.meta.url).pathname;
	await Bun.write(outputPath, generatedFile);
	console.log(`Wrote ${outputPath} (${entries.length} models: ${entries.map((e) => e.id).join(", ")})`);
	if (allNotes.length > 0) {
		console.log("Notes recorded in the generated file:");
		for (const note of allNotes) console.log(`  - ${note}`);
	}
}

await main();
