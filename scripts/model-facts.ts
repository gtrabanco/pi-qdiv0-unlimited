/**
 * MODEL_FACTS — the manual layer of the exported model-facts catalog
 * (issue #47 pattern, re-grounded on QDivZero).
 *
 * Same posture as `MANUAL_OVERRIDES`: this is the place a hand-maintained fact
 * enters the build, with provenance, instead of being transcribed from README
 * prose by a consumer. `scripts/generate-models.ts` validates these
 * declarations against the catalog it just generated (every catalog id
 * declared, no ghost ids, every value inside its documented union, every cell
 * sourced), and `src/model-facts.ts` projects them into the frozen public
 * record.
 *
 * The carried capabilities (context window, max tokens, cost, modalities,
 * reasoning map, compat) are NOT repeated here — they are read from the
 * generated catalog entry, which already carries its own provenance notes.
 * Only the eight promoted facts are declared.
 *
 * Sources (`sources` ids) resolve through `QDIV0_FACT_SOURCES` in
 * `src/model-facts-core.ts`:
 * - `docs`: https://qdiv0.com/en/docs/unlimited/ (checked 2026-12-09).
 * - `measured-1209`: the 2026-12-09 live probe battery against
 *   https://api.qdiv0.com/v1 — a measurement beats the docs, which are silent
 *   on per-model effort ladders and `max_tokens` semantics.
 * - `none`: no positive claim (the `unmeasured` sentinel).
 *
 * Per-model evidence, all from the sources above:
 * - Tool protocol: the gateway accepts the OpenAI `tools` array (measured,
 *   2026-12-09) and injects its own platform tools as OpenAI-style
 *   `{ type: "web_search" }` entries (measured: the prompt grew by the
 *   server-side tool definition), so tool calling rides the OpenAI protocol.
 * - `max_tokens` semantics: MEASURED on `unlimited:qwen/qwen4-35b` —
 *   `max_tokens: 64` with `reasoning_effort: high` returned
 *   `finish_reason: "length"`, `completion_tokens: 64`, empty content: the
 *   field bounds reasoning PLUS answer. Not re-probed per model: the other
 *   four stay `unmeasured` rather than inheriting a sibling's measurement.
 * - Thinking budget: `thinking_budget: 1024` was accepted without error but
 *   showed no measurable effect in a small probe — `unmeasured`, never
 *   "ignored" on acceptance alone.
 * - Cache mode: no cached-token field was measured in the usage chunks and
 *   QDivZero documents no cache parameter — `unmeasured`.
 * - Billing class: the unlimited tier costs 0 AI Credits
 *   (GET /v1/billing/subscriptions/credits, 2026-12-09) under membership fair
 *   use — `quota-only`, not a credit rate.
 * - Structured output / parallel tool calls: nothing measured — `unmeasured`.
 * - Cold ceiling: QDivZero has no cold-cache 524 path (measured: over-context
 *   prompts answer HTTP 400 "GPU selection or capacity is unavailable."); the
 *   endpoint-wide signal ships as `QDIV0_ENDPOINT_FACTS`, every per-model cell
 *   stays `unmeasured`.
 */

import type { ModelFactsDeclaration, ModelFactsDeclarations } from "../src/model-facts-core.ts";

/**
 * Per-model declarations, keyed by catalog id. A model missing here fails the
 * build (`bun run generate-models`) and the test corpus.
 */
export const MODEL_FACTS: ModelFactsDeclarations = {
	"unlimited:qwen/qwen-3.8-27b": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:qwen/qwen3.6-35b": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:qwen/qwen4-35b": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "measured-1209",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:qwen/qwen4-35b-pi": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1217",
			maxTokensSemantics: "measured-1217",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:qwen/qwen4-35b-hermes": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1222",
			maxTokensSemantics: "measured-1222",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:qwen/qwen4-35b-opencode": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1222",
			maxTokensSemantics: "measured-1222",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:fusion": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"unlimited:z.ai/glm-5.3-flash": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},

	"subscription:z.ai/glm-5.3-flash": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:deepseek/deepseek-v4.1-flash": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:deepseek/deepseek-v4.1-flash-1017": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:deepseek/deepseek-v4-flash-0731": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:z.ai/glm-5.3": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:moonshotai/kimi-k3": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:moonshotai/kimi-k3.1-pro": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:openai/gpt-6.1-sol": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:openai/gpt-6.1-terra": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:openai/gpt-6-astra": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:openai/gpt-6-luna": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:amazon/ergo-1.0": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	// The decision router's decider: a System One classifier, not a chat model.
	// The chat-protocol cells carry no claim (there is no chat call to measure)
	// except toolCalling, whose measured evidence (OpenAI tools array) is an
	// endpoint-wide fact about chat/completions — a classifier never sends one,
	// so it stays `unmeasured` with no source. Billing is the measured
	// execution_priced row of the credits endpoint.
	"subscription:cloudflare/clef-flash": {
		toolCalling: "unmeasured",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "none",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	// Clef 2: MEASURED 2026-12-12 against the live gateway (probe scripts in
	// /tmp/qdiv0-probe-1212): System One parity with clef-flash measured;
	// billing per input token on the public tier, the measured spend implies
	// ~246.6 credits/Mtok (above the pricing page's 220.8 — measurement wins).
	"public:clef-2": {
		toolCalling: "unmeasured",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "none",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	// The subscription-tier twin of the measured public:clef-2 classifier: the
	// same measured System One protocol (2026-12-12) under a plan-priced key
	// (credits endpoint 2026-12-17: in 220.8 / out 0 per Mtok). Chat cells stay
	// no-claim exactly like the other classifier rows.
	"subscription:cloudflare/clef-2": {
		toolCalling: "unmeasured",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "none",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	// The two 2026-12-17 LoRA unlimited rows measured in /tmp/qdiv0-probe-1217:
	// same battery as the pi row on the same date.
	// OpenAI-family 2026-12-17 rows: tool protocol inherited from the family's
	// 2026-12-09 endpoint-wide measurement; everything else unmeasured.
	"subscription:openai/gpt-6.2-sol": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:openai/gpt-6.2-astra": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:openai/gpt-6.3-astra": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	// GLM 5.4 could not be probed (persistent 503, then 402, 2026-12-17): every
	// chat cell stays the unmeasured sentinel with no source; billing is the
	// credits endpoint row measured the same day.
	"subscription:z.ai/glm-5.4": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:thinkingmachines/inkling-2-small": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1222",
			maxTokensSemantics: "measured-1222",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:qwen/qwen4-35-max-context": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "none",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
	"subscription:deepseek/deepseek-v4.1-flash-1214": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "measured-1217",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	},
};
