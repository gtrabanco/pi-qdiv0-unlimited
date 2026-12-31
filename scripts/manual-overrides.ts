/**
 * MANUAL_OVERRIDES — the catalog's single source of capability data.
 *
 * `scripts/generate-models.ts` reads this table and emits
 * `scripts/models.generated.ts`; nothing else describes a QDivZero chat model at
 * build time. There is no upstream mirror (models.dev or pi-ai provider data):
 * QDivZero publishes no machine-readable capability feed, so every value here
 * traces to a live measurement or to QDivZero's own docs.
 *
 * The catalog covers the **unlimited tier** — the five `unlimited:*` ids that
 * a QDivZero membership serves at zero AI Credits under fair use
 * (https://qdiv0.com/en/docs/unlimited/, checked 2026-12-09). The `public:` and
 * `subscription:` tiers keep working through pi's own `models.json` mechanism;
 * they are not this package's catalog because their billing and limits belong
 * to the credit pool, which `GET /v1/billing/subscriptions/credits` reports and
 * `/qdiv0-usage` renders — not to a static snapshot.
 *
 * The runtime layer adds what only the live gateway can say: `GET /v1/models`
 * reports `context_length` and `capabilities` per row (measured 2026-12-09:
 * 43 rows, keys `id`, `object`, `created`, `owned_by`, `context_length`,
 * `capabilities`), and `src/fetch-models.ts` applies them over this snapshot —
 * so a limit QDivZero changes tomorrow reaches users before any package update.
 * Everything `/v1/models` does not report (modalities, reasoning, the effort
 * ladder, the max-tokens ceiling, mid-conversation system messages) lives here.
 *
 * Provenance rules (mirrors AGENTS.md):
 * - `note` is REQUIRED and must state where the value was confirmed (URL
 *   and/or who confirmed it, plus the date) — and, when the value contradicts
 *   a public source, that source and its value, so the entry can be
 *   re-verified later.
 * - Never guess a number. The generator fails when a field is missing instead
 *   of inventing one.
 *
 * An entry may also act as a pin — a value a public source already agrees
 * with, kept so an upstream change cannot silently drop a confirmed
 * capability. A pin's note must say it is a pin; never present it as a
 * divergence.
 */

export interface ManualModelOverride {
	/** Display name. */
	name?: string;
	/** Whether the model reasons (pi shows thinking levels). */
	reasoning?: boolean;
	/**
	 * Catalog model type. `"chat"` (the default, omitted) is an ordinary chat
	 * model; `"classifier"` is a System One decision model — it answers typed
	 * questions over POST {baseUrl}/systemone, never chat/completions, and pi
	 * serves it through the classifier type instead of /model. Only the
	 * measured decider carries it.
	 */
	type?: "chat" | "classifier";
	/** pi-representable input modalities. */
	input?: ("text" | "image")[];
	/**
	 * Provider input limits passed to pi-ai (typed `ModelInputLimits`).
	 * `images.maxPerRequest` is the guard pi-ai 1.11+ enforces before sending
	 * a classifier/chat request; declare only measured values.
	 */
	inputLimits?: {
		images?: {
			maxPerRequest?: number;
			/**
			 * pi's per-image resize options (pi-ai `ModelImageResizeOptions`):
			 * `{ maxBytes }` is the base64 ceiling the host re-scales every
			 * entering image to — see IMAGE_RESIZE_MAX_BYTES below.
			 */
			resize?: { maxBytes?: number };
		};
	};
	/** Per-token cost (USD/Mtok). QDivZero bills AI Credits from a pool, never per-token USD, and the unlimited tier costs 0 credits — so 0 on every catalog model (measured, see the credits probe in each note). */
	cost?: {
		input: number;
		output: number;
		cacheRead: number;
		cacheWrite: number;
	};
	/** Context window (tokens). */
	contextWindow?: number;
	/** Max output tokens. */
	maxTokens?: number;
	/** Reasoning effort values the gateway accepts for this model. Measured per level, never inferred from a sibling model. */
	reasoningEffortValues?: string[];
	/**
	 * Mapping from pi-ai's user-facing thinking levels to model-specific effort
	 * strings. `off` supplies the effort value that disables reasoning
	 * (QDivZero: `"none"`). A `null` entry EXCLUDES a pi-ai level from the
	 * selector (pi-ai drops levels whose map entry is null) — used for
	 * `minimal`, which QDivZero rejects with HTTP 400 on the Qwen/Fusion
	 * models (measured 2026-12-09). `xhigh`/`max` are opt-in in pi-ai and need
	 * their own non-null entry.
	 */
	thinkingLevelMap?: Partial<Record<string, string | null>>;
	/**
	 * Compat max-tokens request field override, applied over QDIV0_COMPAT.
	 * The default for every QDivZero model is the classic `max_tokens` field
	 * (measured 2026-12-09: the console's own request body uses `max_tokens`,
	 * and `max_tokens: 64` with `reasoning_effort: high` bounded reasoning plus
	 * answer at `completion_tokens: 64` — the field bounds the TOTAL).
	 */
	maxTokensField?: "max_tokens" | "max_completion_tokens";
	/**
	 * Per-model `compat.supportsMidConvoSystemMessages` pin, applied over
	 * QDIV0_COMPAT. The catalog default is `true` — a mid-conversation system
	 * message is sent in place instead of being folded into the leading prompt.
	 * Measured 2026-12-09: a `system` message mid-conversation answers HTTP 200
	 * on the unlimited tier, so the default holds for every catalog model and
	 * no entry pins `false` today.
	 */
	midConvoSystemMessages?: boolean;
	/** Required provenance note; emitted verbatim onto the generated entry. */
	note: string;
}

/**
 * Reasoning effort values are NOT a separate table: every model declares its own
 * `reasoningEffortValues` (and `thinkingLevelMap`) inside MANUAL_OVERRIDES below,
 * next to the provenance note that justifies the list. QDivZero publishes no
 * per-model effort ladder, so each list is a MEASUREMENT: one request per level
 * (`none|minimal|low|medium|high|xhigh|max`), recording HTTP status and
 * `usage.completion_tokens_details.reasoning_tokens` (probe: /tmp/qdiv0-probe/ladder.ts, 2026-12-09).
 *
 * `off` is the load-bearing level: pi maps `reasoning: "off"` to
 * `reasoningEffort: undefined`, and pi-ai only emits `reasoning_effort` when the
 * map supplies a value — QDivZero understands `"none"` as "no reasoning"
 * (measured: 0 reasoning tokens at `none` on every reasoning model), so every
 * reasoning model maps `off → "none"`.
 *
 * `xhigh` and `max` need an entry of their own. pi-ai treats both as OPT-IN:
 * `getSupportedThinkingLevels()` only lists them when the map carries a non-null
 * entry. Without it pi clamps a requested `max` down to `high` and the gateway
 * never sees it, even though QDivZero accepts it.
 */

/**
 * Shared provenance fragments, spelled out in every note so each generated
 * entry stays self-contained (the notes are the audit trail).
 */
const MEASURED_2026_12_09 =
	"measured live against https://api.qdiv0.com/v1 with the maintainer's key on 2026-12-09 (probe scripts in /tmp/qdiv0-probe, reproduced by hand per the AGENTS.md probing procedure)";

/**
 * IMAGE_RESIZE_LIMITS — the per-image resize ceiling declared on every
 * image-input chat model (fix 2 of the request-size wedge, 2026-12-24).
 *
 * Why: pi's host re-scales EVERY image entering history (read tool and
 * tool-result normalize path, dist/utils/tool-result-images.js) down to the
 * model's `inputLimits.images.resize` options; without a declared cap it uses
 * the host default (2000x2000 px, 4.5 MiB base64), which left video-frame
 * reads of 2–3.3 MB untouched — five of them put the serialized request at
 * 9.38 MB against the 4.5 MB gateway limit and wedged PI WEB session 01a2a920
 * terminally.
 *
 * The value is POLICY, not a gateway measurement: QDivZero accepts multi-MB
 * images (the 2026-12-09 red-PNG probe and the wedge's own frames both went
 * through), so the ceiling protects the REQUEST SIZE, not acceptance. It is
 * chosen against the measured 4.5 MB request limit: a 1,000,000-byte (base64)
 * per-image cap keeps four frames (~4.0 MB serialized) under the limit while
 * leaving detail well above what a QA-round-trip needs (the gateway sees the
 * same lossless PNG pi would have sent after a mild re-encode). The gateway
 * does not document a per-image limit for chat rows; when it does, re-probe
 * and adopt the measured number.
 */
export const IMAGE_RESIZE_MAX_BYTES = 1_000_000;
export const IMAGE_RESIZE_NOTE =
	"inputLimits.images.resize: NOT a gateway measurement — a policy ceiling protecting the request-size limit (measured 4.5 MB serialised; the 2026-12-24 wedge session 01a2a920 put five screenshot/video-frame PNGs at 9.38 MB and the gateway deterministically 503s past ~5 MB). pi's host re-scales every entering image to this base64 ceiling (host default without a declaration: 4.5 MiB, which left 2–3.3 MB frames untouched). 1000000 bytes/image keeps four frames under the request limit; re-probe when the gateway documents a per-image chat limit.";

/** Detail notes for the generated catalog (MODEL_DETAIL_NOTES), one per catalog model. */
export const MODEL_DETAIL_NOTES: Record<string, string> = {};

/**
 * Provenance for the plan's credit-priced models (2026-12-09 probes).
 *
 * The plan boundary is `GET /v1/billing/subscriptions/credits`: its `models`
 * array is the definitive membership list (5 `unlimited:*` + 15
 * `subscription:*` rows measured 2026-12-09), and every `subscription:*` row
 * carries its own per-Mtok credit rates. The `public:*` tier is NOT part of
 * the plan (pay-as-you-go on top; the docs call the plan's shared list
 * "premium models"), so public rows stay out of this catalog.
 */
const PLAN_MEASURED_2026_12_09 =
	"plan-tier model measured live against https://api.qdiv0.com/v1 with the maintainer's key on 2026-12-09; " +
	"plan membership proven by GET /v1/billing/subscriptions/credits (the subscription's own model list, 2026-12-09)";

/** Billing note for every credit-priced plan model: membership credits, standard pool. */
const PLAN_CREDIT_COST_NOTE =
	"bills AI Credits at the per-Mtok rates the credits endpoint reports for this id (GET /v1/billing/subscriptions/credits, 2026-12-09); catalog cost stays 0 because pi's per-token estimate is USD, not credits - the credit cost renders through /qdiv0-usage";

export const MANUAL_OVERRIDES: Record<string, ManualModelOverride> = {
	"unlimited:qwen/qwen-3.8-27b": {
		name: "Qwen 3.8 27B",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 262_144,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Unlimited-tier Qwen 3.8 27B (https://qdiv0.com/en/docs/unlimited/, checked 2026-12-09). " +
			`contextWindow 262144 from the live GET /v1/models row (context_length), ${MEASURED_2026_12_09}. ` +
			"maxTokens 262144 MEASURED: max_tokens 65536/131072/262144 all answered HTTP 200 (the ceiling was not probed higher; 262144 is the largest verified value and equals the context window). " +
			"max_tokens bounds reasoning PLUS answer (measured: max_tokens 64 with reasoning_effort high → finish_reason length, completion_tokens 64, empty content). " +
			"Effort ladder MEASURED: none→0 reasoning tokens, low/medium/high/xhigh all reasoned (102–147), minimal and max → HTTP 400 'GPU selection or capacity is unavailable.' — so minimal is excluded (null map entry) and max is not offered. " +
			"input text+image MEASURED: a 1×1 red PNG as an image_url data URL made the model answer 'Rojo'. " +
			"reasoning true: reasoning tokens measured at every level except none. cost 0: the unlimited tier bills no AI Credits (GET /v1/billing/subscriptions/credits lists this id with 0 cost, membership fair use).",
	},

	"unlimited:qwen/qwen3.6-35b": {
		name: "Qwen3.6 35B",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 256_000,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Unlimited-tier Qwen3.6 35B (https://qdiv0.com/en/docs/unlimited/, checked 2026-12-09). " +
			`contextWindow 256000 from the live GET /v1/models row (context_length — note the gateway's own 256000, not the 262144 the sibling Qwen models report), ${MEASURED_2026_12_09}. ` +
			"maxTokens 262144 MEASURED: answered HTTP 200 like every other unlimited model. " +
			"Effort ladder MEASURED: none→0 reasoning tokens, low/medium/high/xhigh reasoned (92–202), minimal and max → HTTP 400 'GPU selection or capacity is unavailable.' — minimal excluded, max not offered. " +
			"input text+image MEASURED: red-PNG probe answered 'Rojo'. " +
			"cost 0: unlimited tier, no AI Credits (GET /v1/billing/subscriptions/credits).",
	},

	"unlimited:qwen/qwen4-35b": {
		name: "Qwen4 35B-A3B",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 262_144,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Unlimited-tier Qwen4 35B-A3B — the credits endpoint names it 'Qwen4 35B-A3B' " +
			"(GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			`contextWindow 262144 from the live GET /v1/models row (context_length), ${MEASURED_2026_12_09}. ` +
			"maxTokens 262144 MEASURED: answered HTTP 200. " +
			"Effort ladder MEASURED: none→0 reasoning tokens, low/medium/high/xhigh reasoned (102–145), minimal and max → HTTP 400 'GPU selection or capacity is unavailable.' — minimal excluded, max not offered. " +
			"input text+image MEASURED: red-PNG probe answered 'Rojo'. " +
			"cost 0: unlimited tier, no AI Credits.",
	},

	"unlimited:qwen/qwen4-35b-pi": {
		name: "Qwen4 35B-A3B Pi",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 262_144,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Unlimited-tier Qwen4 35B-A3B Pi — the LoRA specialization of unlimited:qwen/qwen4-35b tuned for pi, " +
			"launched 2026-12-17 (owner announcement; the credits endpoint names it 'Qwen4 35B-A3B Pi', " +
			"GET /v1/billing/subscriptions/credits, measured 2026-12-17). " +
			"contextWindow 262144 from the live GET /v1/models row (context_length; capabilities completion+tools+vision), measured 2026-12-17 with the maintainer's key. " +
			"maxTokens 262144 MEASURED: max_tokens 262144 with reasoning_effort none answered HTTP 200. " +
			"Effort ladder MEASURED 2026-12-17: none/low/medium/high/xhigh → HTTP 200, minimal and max → HTTP 400 — same measured ladder as the base qwen4-35b, minimal excluded (null map entry), max not offered. " +
			"max_tokens bounds reasoning PLUS answer (MEASURED 2026-12-17: max_tokens 64 with reasoning_effort high → finish_reason length, completion_tokens 64, empty content). " +
			"input text+image MEASURED 2026-12-17: red-PNG probe answered 'red'. " +
			"tool calling MEASURED 2026-12-17: an OpenAI function tool produced a correct get_weather call with finish_reason tool_calls. " +
			"Usage-shape note (2026-12-17): completion_tokens_details.reasoning_tokens no longer appears in the usage chunk (the 2026-12-09 probes read it); reasoning arrives as message.reasoning and high effort grew completion_tokens — the model reasons, the usage reporting shape changed gateway-side. " +
			"cost 0: unlimited tier, no AI Credits.",
	},

	"unlimited:qwen/qwen4-35b-hermes": {
		name: "Qwen4 35B-A3B Hermes",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 262_144,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Unlimited-tier Qwen4 35B-A3B Hermes — the LoRA specialization of unlimited:qwen/qwen4-35b for Hermes Agent, listed on the membership page (2026-12-22; the credits endpoint names it 'Qwen4 35B-A3B Hermes', 0 credits). " +
			"contextWindow 262144 from the live GET /v1/models row (context_length; capabilities completion+tools+vision), measured 2026-12-22. " +
			"maxTokens 262144 MEASURED 2026-12-22: max_tokens 262144 with reasoning_effort none answered HTTP 200. " +
			"Effort ladder MEASURED 2026-12-22: none/low/medium/high/xhigh → HTTP 200, minimal and max → HTTP 400 — same measured ladder as the base qwen4-35b, minimal excluded (null map entry), max not offered. " +
			"max_tokens bounds reasoning PLUS answer (MEASURED 2026-12-22: max_tokens 64 with reasoning_effort high → finish_reason length, completion_tokens 64, empty content). " +
			"input text+image MEASURED 2026-12-22: red-PNG probe answered 'Pink' (a color, image input works). " +
			"tool calling MEASURED 2026-12-22: an OpenAI function tool produced a correct get_weather call with finish_reason tool_calls. " +
			"cost 0: unlimited tier, no AI Credits.",
	},

	"unlimited:qwen/qwen4-35b-opencode": {
		name: "Qwen4 35B-A3B OpenCode",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 262_144,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Unlimited-tier Qwen4 35B-A3B OpenCode — the LoRA specialization of unlimited:qwen/qwen4-35b for OpenCode, listed on the membership page (2026-12-22; the credits endpoint names it 'Qwen4 35B-A3B OpenCode', 0 credits). " +
			"contextWindow 262144 from the live GET /v1/models row (context_length; capabilities completion+tools+vision), measured 2026-12-22. " +
			"maxTokens 262144 MEASURED 2026-12-22: max_tokens 262144 with reasoning_effort none answered HTTP 200. " +
			"Effort ladder MEASURED 2026-12-22: none/low/medium/high/xhigh → HTTP 200, minimal and max → HTTP 400 — same measured ladder as the base qwen4-35b, minimal excluded (null map entry), max not offered. " +
			"max_tokens bounds reasoning PLUS answer (MEASURED 2026-12-22: max_tokens 64 with reasoning_effort high → finish_reason length, completion_tokens 64, empty content). " +
			"input text+image MEASURED 2026-12-22: red-PNG probe answered 'Pink' (a color, image input works). " +
			"tool calling MEASURED 2026-12-22: an OpenAI function tool produced a correct get_weather call with finish_reason tool_calls. " +
			"cost 0: unlimited tier, no AI Credits.",
	},

	"unlimited:fusion": {
		name: "Fusion",
		reasoning: false,
		input: ["text", "image"],
		contextWindow: 262_144,
		maxTokens: 262_144,
		note:
			"Unlimited-tier Fusion (https://qdiv0.com/en/docs/unlimited/, checked 2026-12-09). " +
			`contextWindow 262144 from the live GET /v1/models row (context_length), ${MEASURED_2026_12_09}. ` +
			"maxTokens 262144 MEASURED: answered HTTP 200. " +
			"reasoning FALSE — MEASURED: the gateway accepts reasoning_effort (none/low/high/xhigh and no parameter at all) but reports 0 reasoning tokens at every level, so the model does not reason and pi gets only the 'off' level; no effort ladder and no thinkingLevelMap are declared (nothing to send: pi-ai emits no reasoning_effort for a non-reasoning model without a map). " +
			"input text+image MEASURED: red-PNG probe answered 'Rojo'. " +
			"cost 0: unlimited tier, no AI Credits.",
	},

	"unlimited:z.ai/glm-5.3-flash": {
		name: "GLM 5.3 Flash",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_000_000,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none", xhigh: "xhigh", max: "max" },
		note:
			"Unlimited-tier GLM 5.3 Flash (Pro membership; https://qdiv0.com/en/docs/unlimited/, checked 2026-12-09 — the Unlimited Pro plan adds it). " +
			`contextWindow 1000000 from the live GET /v1/models row (context_length), ${MEASURED_2026_12_09}; the live row also carries the 'vision' capability. ` +
			"maxTokens 262144 MEASURED: answered HTTP 200. " +
			"Effort ladder MEASURED: the FULL ladder none|minimal|low|medium|high|xhigh|max answers HTTP 200 (none and minimal → 0 reasoning tokens, default → 245, xhigh/max → 227 reasoning tokens) — the only unlimited model that accepts minimal and max, so all seven levels are declared and xhigh/max carry their opt-in entries. " +
			"input text+image MEASURED: red-PNG probe answered 'Rojo'. " +
			"cost 0: unlimited tier, no AI Credits.",
	},

	// ── Plan credit-priced models (subscription tier) ────────────────────────
	// Measured 2026-12-09 (see PLAN_MEASURED_2026_12_09): the plan's shared
	// premium list rides AI Credits. Ladder probes: one call per level per
	// model (max_tokens 32); vision = red-PNG probe; non-chat plan endpoints
	// (embedding, whisper, clef-flash) stay out - they are not chat models.
	// `subscription:z.ai/glm-5.3-flash` is the SAME model as the unlimited id
	// under a different tier key, so its catalog data mirrors that entry.

	"subscription:z.ai/glm-5.3-flash": {
		name: "GLM 5.3 Flash (subscription)",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_000_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none", xhigh: "xhigh", max: "max" },
		note:
			"Same GLM 5.3 Flash served under the plan's credit pricing (subscription tier key; the unlimited id covers it at zero credits for Pro members). " +
			`contextWindow 1000000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200 (not probed higher). " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200 (same backend as unlimited:z.ai/glm-5.3-flash, whose full-ladder probe measured none/minimal at 0 reasoning tokens and accepted xhigh/max). " +
			"input text+image MEASURED: red-PNG probe answered 'Red'. " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:deepseek/deepseek-v4.1-flash": {
		name: "DeepSeek V4.1 Flash",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced DeepSeek V4.1 Flash. " +
			"contextWindow 1048576 and input text+image from the live GET /v1/models row (context_length; capabilities completion+tools+vision), re-measured 2026-12-22: the row now reports both (on 2026-12-09 it omitted context_length and carried no vision capability, when contextWindow 262144 was a conservative pin). " +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200; reasoning_effort 'none' produced a direct answer with no reasoning_content and 'high' produced reasoning_content (behavioural probe, completion_tokens 9 vs 53 on a longer prompt). " +
			"credits: GET /v1/billing/subscriptions/credits (2026-12-22) now reports input 0 / output 0 per Mtok (2026-12-09 was in 27.6 / out 110.4 / cached 5.52). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:deepseek/deepseek-v4.1-flash-1017": {
		name: "DeepSeek V4.1 Flash 1017",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_000_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced DeepSeek V4.1 Flash 1017 snapshot. " +
			`contextWindow 1000000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200; 'none' answered directly, 'high' answered with reasoning_content. " +
			"input text+image MEASURED: red-PNG probe answered 'Red'. " +
			"credits: in 27.6 / out 110.4 / cached 5.52 per Mtok on 2026-12-09 — NOW FREE: GET /v1/billing/subscriptions/credits re-read 2026-12-24 reports input 0 / output 0 per Mtok with region EU (the row moved to zero credits like its deepseek-v4.1-flash sibling, which hit 0/0 by 2026-12-22), and the live GET /v1/models row now reports context_length 1048576 with completion+tools+vision. " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:deepseek/deepseek-v4-flash-0731": {
		name: "DeepSeek V4 Flash 0731",
		reasoning: true,
		input: ["text"],
		contextWindow: 1_000_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced DeepSeek V4 Flash 0731 snapshot. " +
			`contextWindow 1000000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row carries no 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200; 'none' answered directly, 'high' with reasoning_content. " +
			"credits: in 41.4 / out 82.8 / cached 8.28 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09; re-read 2026-12-24 unchanged, region US). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:z.ai/glm-5.3": {
		name: "GLM 5.3",
		reasoning: true,
		input: ["text"],
		contextWindow: 327_680,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none", xhigh: "xhigh", max: "max" },
		note:
			"Plan credit-priced GLM 5.3 (the large MoE, text-only). " +
			`contextWindow 327680 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row carries no 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200 - like the Flash sibling, the gateway applies GLM's ladder in full, so xhigh/max carry their opt-in entries; GLM never stops reasoning entirely and 'off' maps to 'none' per the shared gateway contract (measured on the Flash sibling: none/minimal at 0 reasoning tokens). " +
			"credits: in 901.6 / out 2833.6 / cached 165.6 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:moonshotai/kimi-k3": {
		name: "Kimi K3",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_000_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced Kimi K3. " +
			`contextWindow 1000000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200; 'none' answered directly without reasoning_content, 'high' with reasoning_content. " +
			"input text+image MEASURED: red-PNG probe returned HTTP 200 with image commentary (the model described the 1x1 probe's darkness). " +
			"credits: in 1794 / out 8970 / cached 179.4 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:moonshotai/kimi-k3.1-pro": {
		name: "Kimi K3.1 Pro",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_113_088,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced Kimi K3.1 Pro. " +
			`contextWindow 1113088 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: all seven levels answer HTTP 200; 'none' answered directly without reasoning_content (completion_tokens 13), 'high' with reasoning_content (53) - the usage chunk omits reasoning_tokens for this id (rt: None measured). " +
			"input text+image MEASURED: red-PNG probe with max_tokens 512 answered a description plus reasoning_content (the 256-token variant burned the budget on reasoning and returned empty content - set generous max_tokens for vision turns). " +
			"credits: in 1288 / out 6440 / cached 128.8 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:openai/gpt-6.1-sol": {
		name: "GPT-6.1 Sol",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_050_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6.1 Sol. " +
			`contextWindow 1050000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: none/low/medium/high/xhigh/max answer HTTP 200 while 'minimal' answered HTTP 503 three times in a row (persistent, not the intermittent availability blip - other levels answered around it), so minimal is not offered; the OpenAI family never emitted reasoning_content at any level in the probes. " +
			"input text+image: the live row carries the 'vision' capability; the vision probe hit the intermittent 503 on every retry, so image input is declared from the ENDPOINT ROW (capabilities: vision), not from a completed probe. " +
			"credits: in 920 / out 4600 / cached 46 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:openai/gpt-6.1-terra": {
		name: "GPT-6.1 Terra",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_050_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6.1 Terra. " +
			`contextWindow 1050000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: none/low/medium/high/xhigh/max answer HTTP 200; 'minimal' answered HTTP 503 three times in a row - not offered. " +
			"input text+image declared from the live row's 'vision' capability (the vision probe hit the intermittent 503; no completed image probe on this id). " +
			"credits: in 920 / out 4600 / cached 46 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:openai/gpt-6-astra": {
		name: "GPT-6 Astra",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_050_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6 Astra. " +
			`contextWindow 1050000 from the live GET /v1/models row (context_length, 2026-12-14 re-read: the row still carries 1050000); endpoint values take precedence over manual notes per owner policy 2026-12-14 - the earlier 384000 manual confirmation (2026-12-10, "the row's 1050000 overstates the window") is superseded as a pin and kept as history; ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: none/low/medium/high/xhigh/max answer HTTP 200; 'minimal' answered HTTP 503 three times in a row - not offered. " +
			"input text+image declared from the live row's 'vision' capability (the vision probe hit the intermittent 503; no completed image probe on this id). " +
			"credits: in 4600 / out 23000 / cached 460 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:openai/gpt-6-luna": {
		name: "GPT-6 Luna",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_050_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6 Luna (the cheap workhorse of the OpenAI family). " +
			`contextWindow 1050000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row also carries the 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200. " +
			"Effort ladder MEASURED: none/low/medium/high/xhigh/max answer HTTP 200; 'minimal' answered HTTP 503 three times in a row - not offered. " +
			"input text+image declared from the live row's 'vision' capability (the vision probe hit the intermittent 503; no completed image probe on this id). " +
			"credits: in 46 / out 230 / cached 4.6 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:cloudflare/clef-flash": {
		name: "CLEF Flash (decision)",
		reasoning: false,
		input: ["text", "image"],
		inputLimits: { images: { maxPerRequest: 4 } },
		contextWindow: 16_384,
		maxTokens: 16_384,
		type: "classifier",
		note:
			"The plan's System One decision model — the classifier qdiv0/auto routes through. " +
			"Image limit MEASURED 2026-12-22 (bench/qdiv0-parameter-discovery/probe.ts classifier-images, maintainer's key): 4 red-PNG data URLs in the images array answered HTTP 200, 5 answered HTTP 400 'invalid decision request' — so inputLimits.images.maxPerRequest is 4 on this id (matches the Cloudflare Clef vendor limit pi-ai documents). " +
			`contextWindow 16384 from the live GET /v1/models row (context_length; capabilities decision+vision, no completion), ${PLAN_MEASURED_2026_12_09}. ` +
			"maxTokens 16384 mirrors the context window: no max-token ceiling was probed for a decision model (chat max_tokens semantics do not apply — the protocol is POST /v1/systemone, not chat/completions). " +
			"Endpoint MEASURED 2026-12-09: POST https://api.qdiv0.com/v1/systemone with the native System One protocol answered 200 — model id in the payload, bool questions as type noul, answers carrying probabilities, usage with input/output tokens (150 input, 0 output on the probe); an empty body answers 400 'invalid decision request', i.e. the endpoint exists and validates. " +
			"Image input: the transport maps Clef to imageInput 'images' (data URLs; PNG/JPEG/WebP), declared here as the input modalities. The 2026-12-22 sweep above IS this row's image probe: 4 accepted / 5 rejected bounds images.maxPerRequest at 4. " +
			"credits: GET /v1/billing/subscriptions/credits (2026-12-09) prices it input 0 / output 0 per Mtok with execution_priced true — CLEF bills per execution time, not per token; the docs size the plan at ~225,000 decisions per month for the 15,000-credit pool (~0.067 credits per 150 ms decision). " +
			"A decision model does not chat: pi lists it under the classifier type and it is never selectable in /model. " +
			PLAN_CREDIT_COST_NOTE,
	},

	// Clef 2 — MEASURED 2026-12-12 against the live gateway (probe scripts in
	// /tmp/qdiv0-probe-1212): the System One protocol answers 200 with the same
	// shapes clef-flash measured on 2026-12-09. The thinking-level and ladder
	// vocabulary stays empty: a decision model never receives chat/completions
	// parameters (same posture as clef-flash).
	"public:clef-2": {
		name: "Clef 2 (decision)",
		reasoning: false,
		input: ["text", "image"],
		inputLimits: { images: { maxPerRequest: 32 } },
		contextWindow: 65_536,
		maxTokens: 65_536,
		type: "classifier",
		note:
			"MEASURED 2026-12-12 against the live gateway with the maintainer's key (probe scripts in /tmp/qdiv0-probe-1212): POST /v1/systemone with the native System One protocol answered 200 on choice and bool questions — choice answers carry confidence + probabilities, bool answers ride wire type 'noul' with the probability in the 'noul' field, usage carries input/output tokens (146–163 input, 0 output on the probes); an empty body answers 400 'invalid decision request' without billing. " +
			"Image limit MEASURED 2026-12-22 (bench/qdiv0-parameter-discovery/probe.ts classifier-images, maintainer's key): 32 red-PNG data URLs in the images array answered HTTP 200 (input_tokens 2283), 33 answered HTTP 400 'invalid decision request' — so inputLimits.images.maxPerRequest is 32 on this id; pi-ai 1.11's transport caps at the declared limit. " +
			"contextWindow 65536 from the live GET /v1/models row (context_length; capabilities decision+vision, no completion), measured 2026-12-12. maxTokens 65536 mirrors the context window: no max-token ceiling applies to a decision model (the protocol is POST /v1/systemone, not chat/completions). " +
			"Tier public (pay-as-you-go): the live GET /v1/billing/subscriptions/credits (2026-12-12) ALSO carries subscription:cloudflare/clef-2 at input 220.8 / output 0 per Mtok; the public id's own credit spend MEASURED at ~246.6 credits per Mtok of input (0.036 credits for a 146-token decision) — above the pricing page's 220.8, so the measurement wins; catalog cost stays 0 because pi's estimate is USD, not credits — the credit rate renders through /qdiv0-usage. " +
			"Vision declared from the live row's 'vision' capability; image input is probe-verified through the 2026-12-22 sweep above (images stay opt-in through the router, which sends none). " +
			"Not the default decider since 2026-12-30: the plan order is subscription:cloudflare/clef-2 then subscription:cloudflare/clef-flash (DECIDER_MODEL_CANDIDATES, src/decision-router.ts); this public-tier id is used only when pinned through router.decider.model. The two Clef 2 ids are not paid the same way: subscription:cloudflare/clef-2 bills the plan's AI Credits, public:clef-2 is pay-as-you-go from the euro balance — a user can have plenty of credits and still not be covered for a public: model, so who wants to stay on their plan pins a subscription: id. " +
			"A decision model does not chat: pi lists it under the classifier type and it is never selectable in /model.",
	},

	"subscription:openai/gpt-6.2-sol": {
		name: "GPT-6.2 Sol",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6.2 Sol — launched 2026-12-17 (membership page, 'GPT-6.2 Sol'). " +
			"contextWindow 1048576 from the live GET /v1/models row (context_length; capabilities text/vision), measured 2026-12-17 with the maintainer's key. " +
			"maxTokens 131072 KEPT at the family value: the sibling rows measure 131072 and max_tokens 262144 also answered HTTP 200 on this id (2026-12-17), so 131072 is conservative, not an endpoint figure. " +
			"Effort ladder MEASURED 2026-12-17: none/low/medium/high/xhigh/max answer HTTP 200 while 'minimal' answered HTTP 503 — the OpenAI-family shape (persistent 503 on minimal on the 2026-12-09 probes), so minimal is not offered. " +
			"Unlike gpt-6-luna, 'max' DID answer HTTP 200 on this id (probe 2026-12-17); the OpenAI family never emits reasoning_content. " +
			"input text+image declared from the live row's vision capability; the vision probe could not complete (HTTP 402 'insufficient AI Credits' — image input bills faster than the remaining pool, 2026-12-17), no completed image probe on this id. " +
			"credits: in 920 / out 4600 / cached 46 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-17). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:openai/gpt-6.2-astra": {
		name: "GPT-6.2 Astra",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6.2 Astra — launched 2026-12-17 (membership page, 'GPT-6.2 Astra'). " +
			"contextWindow 1048576 from the live GET /v1/models row (context_length; text/vision), measured 2026-12-17. " +
			"maxTokens 131072 KEPT at the family value: max_tokens 262144 also answered HTTP 200 on this id (2026-12-17). " +
			"Effort ladder MEASURED 2026-12-17: none/low/medium/high/xhigh/max answer HTTP 200; 'minimal' answered HTTP 503 — not offered (OpenAI-family shape). " +
			"input text+image declared from the live row's vision capability; the vision probe hit HTTP 402 'insufficient AI Credits' (2026-12-17), no completed image probe on this id. " +
			"credits: in 3680 / out 18400 / cached 184 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-17). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:openai/gpt-6.3-astra": {
		name: "GPT-6.3 Astra",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced GPT-6.3 Astra — launched 2026-12-17 (membership page, 'GPT-6.3 Astra'); the most expensive id in the plan (in 7360 / out 36800 per Mtok). " +
			"contextWindow 1048576 from the live GET /v1/models row (context_length; text/vision), measured 2026-12-17. " +
			"maxTokens 131072 KEPT at the family value: max_tokens 262144 also answered HTTP 200 on this id (2026-12-17). " +
			"Effort ladder MEASURED 2026-12-17: none/low/medium/high/xhigh/max answer HTTP 200 (grew up to ct 20 at max against ct 5 at none); 'minimal' answered HTTP 503 — not offered (OpenAI-family shape). " +
			"input text+image declared from the live row's vision capability; the vision probe hit HTTP 402 'insufficient AI Credits' (2026-12-17), no completed image probe on this id. " +
			"credits: in 7360 / out 36800 / cached 368 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-17). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:z.ai/glm-5.4": {
		name: "GLM 5.4",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none", xhigh: "xhigh", max: "max" },
		note:
			"Plan credit-priced GLM 5.4 — launched 2026-12-17 (membership page, 'GLM 5.4'). MEASURED 2026-12-24: the id ANSWERS today (2026-12-17 answered 503 on every probe, then a 402 while ~1057 credits remained) — bench/qdiv0-parameter-discovery/probe.ts, maintainer's key. " +
			"Effort ladder MEASURED 2026-12-24: all SEVEN levels answer HTTP 200 (none → ct 27 with 104 reasoning chars, minimal/low/medium/high → ct 3 direct, xhigh → ct 27 with 106 chars, max → ct 14 with 45 chars; reasoning rides message.reasoning and completion_tokens_details.reasoning_tokens stays absent, the 2026-12-17 gateway shape) — the DECLARED family contract measured for real on this id. " +
			"max_tokens bounds reasoning PLUS answer (MEASURED 2026-12-24: max_tokens 64 with reasoning_effort high → finish_reason length, completion_tokens 64). " +
			'Tool calling MEASURED 2026-12-24: an OpenAI function tool produced a correct get_weather({"city": "Paris"}) with finish_reason tool_calls. ' +
			"input text+image declared from the live GET /v1/models row (context_length 1048576; capabilities completion+tools+vision) — the 2026-12-24 vision probe answered HTTP 200 with content 'no image attached' (the 1×1 PNG was not seen), so the modality is declared from the ENDPOINT ROW on this id, not from a completed image probe. " +
			"contextWindow 1048576 from the live GET /v1/models row (context_length; text/vision), measured 2026-12-17, re-read 2026-12-24 unchanged. " +
			"maxTokens 262144 MEASURED 2026-12-24: max_tokens 131072 AND 262144 with reasoning_effort none both answered HTTP 200 — the id exceeds the GLM subscription-family value (glm-5.3 measured 131072); 262144 is the largest verified value and matches the unlimited Qwen rows' ceiling. " +
			"credits: in 1288 / out 4048 / cached 239.2 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-17; re-read 2026-12-24 unchanged). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:deepseek/deepseek-v4.1-flash-1214": {
		name: "DeepSeek V4.1 Flash 1214",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced DeepSeek V4.1 Flash 1214 snapshot — launched 2026-12-17 (membership page, 'DeepSeek V4.1 Flash 1214'). " +
			"contextWindow 1048576 from the live GET /v1/models row (context_length), measured 2026-12-17. " +
			"maxTokens 131072 KEPT at the DeepSeek family value: max_tokens 262144 also answered HTTP 200 on this id (2026-12-17). " +
			"Effort ladder MEASURED 2026-12-17: ALL SEVEN levels answer HTTP 200 — 'none'/'minimal' answered directly with no reasoning_content (completion_tokens 2), low…max returned message.reasoning_content (ct 10–16): full ladder, unlike the 2026-12-09 siblings measured before the 'minimal' vocabulary existed on the DeepSeek rows. " +
			"input text+image MEASURED 2026-12-22: the live GET /v1/models row now carries capabilities completion+tools+vision (it listed no vision on 2026-12-17) and the red-PNG probe answered HTTP 200 'Red' again — the 2026-12-17 text-only row/probe conflict is resolved, so the modality is declared. " +
			"Temporarily unlimited (owner, 2026-12-22): 0 AI credits and never consumes the monthly bag until 2026-01-31; GET /v1/billing/subscriptions/credits (2026-12-22) now reports input 0 / output 0 per Mtok (on 2026-12-17 it reported in 55.2 / out 220.8 / cached 2.76 per Mtok). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:cloudflare/clef-2": {
		name: "Clef 2 (decision, subscription)",
		reasoning: false,
		input: ["text", "image"],
		inputLimits: { images: { maxPerRequest: 32 } },
		contextWindow: 65_536,
		maxTokens: 65_536,
		type: "classifier",
		note:
			"The SAME Clef 2 model as public:clef-2 now served under the plan's credit pricing — the GET /v1/billing/subscriptions/credits model list carries subscription:cloudflare/clef-2 since the 2026-12-17 refresh (in 220.8 / out 0 per Mtok), so the tier moved from pay-as-you-go-only to plan credit-priced; this subscription id is DECIDER_MODEL_ID in src/decision-router.ts and the default first decider (the public row stays registered, measured 2026-12-12, and is pin-only). " +
			"Image limit MEASURED 2026-12-22 (bench/qdiv0-parameter-discovery/probe.ts classifier-images, maintainer's key): 32 red-PNG data URLs answered HTTP 200 (input_tokens 2283), 33 answered HTTP 400 'invalid decision request' — so inputLimits.images.maxPerRequest is 32 on this id too. " +
			"Every capability value here mirrors the measured public:clef-2 entry: POST /v1/systemone with the native System One protocol (choice → confidence + probabilities; bool → wire 'noul'), contextWindow 65536 from the live GET /v1/models row, decision+vision capabilities, no completion — a decision model never receives chat/completions parameters. " +
			"DECIDER note: the plan's clef-2 bills through the monthly pool at 220.8 credits/Mtok of input, which may make the execution-priced clef-flash (~0.067 credits per 150 ms decision) the cheaper decider under load; the candidate order is subscription:cloudflare/clef-2 then subscription:cloudflare/clef-flash and both are pin-able via router.decider.model. " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:amazon/ergo-1.0": {
		name: "Amazon Ergo 1.0",
		reasoning: true,
		input: ["text"],
		contextWindow: 1_000_000,
		maxTokens: 131_072,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none" },
		note:
			"Plan credit-priced Amazon Ergo 1.0. " +
			`contextWindow 1000000 from the live GET /v1/models row (context_length), ${PLAN_MEASURED_2026_12_09}; the row carries no 'vision' capability. ` +
			"maxTokens 131072 MEASURED: max_tokens 131072 answered HTTP 200 (through the flaky window; see below). " +
			"Effort ladder PARTIALLY MEASURED: 'none' answered HTTP 200 with a direct answer; 'high' answered HTTP 503 on three separate probes minutes apart and HTTP 200 on a fourth try minutes later - the id sits behind visibly intermittent availability (the documented public-tier 503), so no level is EXCLUDED on a 503 alone; the ladder is declared none/low/medium/high/xhigh/max with 'off - none' as the only gateway-contract mapping. " +
			"credits: in 920 / out 2760 / cached 27.6 per Mtok (GET /v1/billing/subscriptions/credits, 2026-12-09). " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:thinkingmachines/inkling-2-small": {
		name: "Inkling 2 Small",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "minimal", "low", "medium", "high", "xhigh", "max"],
		thinkingLevelMap: { off: "none", xhigh: "xhigh", max: "max" },
		note:
			"Plan credit-priced Inkling 2 Small — launched 2026-12-22 (membership page lists 'Inkling 2 Small'; GET /v1/billing/subscriptions/credits names it and prices it in 276 / out 920 / cached 92 per Mtok). " +
			"contextWindow 1048576 and input text+image from the live GET /v1/models row (context_length; capabilities completion+tools+vision), measured 2026-12-22. " +
			"maxTokens 262144 MEASURED 2026-12-22: max_tokens 262144 with reasoning_effort none answered HTTP 200. " +
			"Effort ladder MEASURED 2026-12-22: ALL SEVEN levels (none, minimal, low, medium, high, xhigh, max) answered HTTP 200. Reasoning note: message.reasoning was present at EVERY level including 'none' (86–170 chars on the ladder probes), while completion_tokens_details.reasoning_tokens is no longer reported by the gateway — the effort parameter is accepted but did not suppress reasoning, so off→none is declared and reasoning stays true. " +
			"max_tokens bounds reasoning PLUS answer (MEASURED 2026-12-22: max_tokens 64 with reasoning_effort high → finish_reason length, completion_tokens 64, empty content). " +
			"Vision MEASURED 2026-12-22: the red-PNG probe answered HTTP 200 with content 'Black' at max_tokens 1024 (finish_reason stop, reasoning 870 chars); at max_tokens 256 the reasoning consumed the budget and content was empty — the image is accepted and the model names a color (colour accuracy not verified). " +
			"Tool calling MEASURED 2026-12-22: an OpenAI function tool produced a correct get_weather call with finish_reason tool_calls. " +
			PLAN_CREDIT_COST_NOTE,
	},

	"subscription:qwen/qwen4-35-max-context": {
		name: "Qwen4 35B Max Context",
		reasoning: true,
		input: ["text", "image"],
		contextWindow: 1_048_576,
		maxTokens: 262_144,
		reasoningEffortValues: ["none", "low", "medium", "high", "xhigh"],
		thinkingLevelMap: { off: "none", minimal: null, xhigh: "xhigh" },
		note:
			"Plan credit-priced Qwen4 35B Max Context — launched 2026-12-22 (membership page lists 'Qwen4 35B Max Context'; GET /v1/billing/subscriptions/credits names it and prices it in 38.64 / out 231.84 / cached 1.84 per Mtok, region EU). NOT PROBE-VERIFIED YET: every probe against this id answered HTTP 503 (the Valendra service-unavailable HTML page) or timed out on 2026-12-22 — the id is NOT ANSWERING, so the ladder, maxTokens and tool protocol here are the Qwen4 35B family contract (mirrors unlimited:qwen/qwen4-35b, measured 2026-12-09, and the 2026-12-22 LoRA adapters), not measurements for this id. " +
			"contextWindow 1048576 and input text+image from the live GET /v1/models row (context_length; capabilities completion+tools+vision), measured 2026-12-22. " +
			"maxTokens 262144 kept at the Qwen4 35B family value; ladder DECLARED per family (none, low, medium, high, xhigh accepted; minimal/max rejected with HTTP 400 on the measured siblings) — re-probe when availability arrives. " +
			PLAN_CREDIT_COST_NOTE,
	},
};

/** Chat models with a detail note — derived so tests assert the same keys the generator sees. */
export const DETAILED_MODELS: Record<string, ManualModelOverride> = Object.fromEntries(
	Object.entries(MANUAL_OVERRIDES).filter(([id]) => MODEL_DETAIL_NOTES[id] !== undefined),
);
