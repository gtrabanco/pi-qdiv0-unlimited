/**
 * The decision router's classifier ("decider") and routing policy.
 *
 * A virtual model `qdiv0/auto` routes every new session through ONE
 * System One decision: is the opening prompt complex or standard work? The
 * phase is router state, so the classification happens ONCE per session under
 * the `default` policy — the measured cheap pattern (~0.067 credits per
 * 150 ms decision on the plan's clef-flash; 225k decisions per month in the
 * Pro allowance). Since 2026-12-12 the preferred decider is `public:clef-2`
 * (pay-as-you-go, 220.8 credits/Mtok of input per QDivZero's pricing) with
 * the plan's clef-flash as the credit-free fallback — see
 * DECIDER_MODEL_CANDIDATES.
 *
 * ## Decider conflict strategy
 *
 * Registering the same `provider/model` pair from two extensions would make
 * pi's model registry nondeterministic, so the resolution is
 * AVAILABILITY-BASED with an explicit precedence:
 *
 * 1. an explicit `router.decider` (`provider` + optional `model`) in
 *    `pi-qdiv0-config.json` always wins — the user pinned the decider;
 * 2. `provider: "auto"` (the default) probes, in order, the providers the
 *    HOST registry already has configured and that carry a System One
 *    classifier model (clef-2 preferred, clef-flash as the credit-free
 *    fallback) — a provider that already ships System One keeps serving it,
 *    and this package only contributes its own decider when nobody else
 *    has one. The concrete precedence list is supplied by the caller
 *    (wired in `src/index.ts` from `ctx.modelRegistry`) so this module
 *    stays registry-agnostic and testable;
 * 3. when nothing resolves, the router routes by the fallback rule and
 *    never spends a credit.
 *
 * The classifier model itself is a plain `ClassifierModel` (api
 * `typesafe-system-one`, Clef's `imageInput: "images"` form): pi-ai's shared
 * System One transport maps `bool`→`noul`, reads `answers` probabilities and
 * the `usage` token counts, and fails soft into `stopReason: "error"` — the
 * router's timeout/fallback handles the rest.
 */

import type { ClassifierModel, Model } from "@earendil-works/pi-ai";
import type { ResolvedRouterConfig, RouterPolicy } from "./qdiv0-config.ts";

/**
 * The preferred physical classifier model id for the decider: Clef 2
 * (launched 2026-12-12, https://qdiv0.com/es/blog/nuevos-modelos-ia-pdf-busqueda-web/).
 * It is a `public:`-tier id — pay-as-you-go credit spend measured in input
 * tokens (220.8 credits/Mtok per the pricing page, 2026-12-12) — so the
 * resolver treats it as PREFERENTIAL, not exclusive: when clef-2 is not
 * available, the plan's clef-flash (execution-priced, included in the
 * membership) answers instead. Pin either id through `router.decider.model`.
 */
export const DECIDER_MODEL_ID = "public:clef-2";

/**
 * The fallback classifier when the preferred one is unavailable: the plan's
 * execution-priced clef-flash (0 credits within the membership's model list).
 * Availability order per provider: clef-2 first, then clef-flash.
 */
export const DECIDER_FALLBACK_MODEL_ID = "subscription:cloudflare/clef-flash";

/** The classifier ids the resolver probes, in availability order. */
export const DECIDER_MODEL_CANDIDATES = [DECIDER_MODEL_ID, DECIDER_FALLBACK_MODEL_ID] as const;

/** Provider ids probed, in precedence order, for a System One decider. */
export const DECIDER_PROVIDER_PRECEDENCE = ["qdiv0"] as const;

/** The classifier API pi-ai's shared System One transport serves. */
export const DECIDER_API = "typesafe-system-one" as const;

/** Clef's image format in the shared transport (data URLs; per-model limit in inputLimits.images.maxPerRequest). */
export const DECIDER_IMAGE_INPUT = "images" as const;

/** Router phases, stored on the session branch. */
export type RoutePhase = "complex" | "standard";

export interface RouterState {
	phase: RoutePhase;
	/** Physical model id chosen for the phase. */
	model: string;
}

/** A resolved decider: the classifier model plus the classify implementation. */
export interface ResolvedDecider {
	provider: string;
	model: ClassifierModel<"typesafe-system-one">;
	/**
	 * The bound classify implementation (pi-ai's ProviderClassifier signature
	 * for the System One api). The resolver leaves it unbound — the host
	 * registry's `classify` IS the implementation, dispatching on `model.api`
	 * to the provider — so the router calls `registry.classify(model, ...)`.
	 */
	classify: never;
}

/**
 * A registry slice of the host ModelRegistry: the classifier lookup plus the
 * provider-id auth question. `getProviderAuthStatus` is the provider-id API
 * — `hasConfiguredAuth` takes a Model, so a resolver that passes a provider
 * id there reads `undefined` and silently skips every provider.
 */
export interface DeciderRegistry {
	findOfType?(type: "classifier", provider: string, id: string): unknown;
	getProviderAuthStatus?(provider: string): { configured?: boolean } | undefined;
}

/**
 * Find the first classifier model from `DECIDER_MODEL_CANDIDATES` on one
 * provider from the host registry. Returns undefined when the provider is
 * unknown, unconfigured for classifiers, or lacks every candidate id.
 */
export function findDeciderModel(
	registry: DeciderRegistry,
	providerId: string,
): ClassifierModel<"typesafe-system-one"> | undefined {
	for (const candidate of DECIDER_MODEL_CANDIDATES) {
		const model = registry.findOfType?.("classifier", providerId, candidate) as { api?: string } | undefined;
		if (!model) continue;
		if (model.api === DECIDER_API) return model as ClassifierModel<"typesafe-system-one">;
	}
	return undefined;
}

/** Whether the host registry has configured auth for one provider id. */
export function providerConfigured(registry: DeciderRegistry, providerId: string): boolean {
	return registry.getProviderAuthStatus?.(providerId)?.configured === true;
}

/**
 * Resolve the decider for one session. `explicit` is the config-pinned
 * provider (or undefined for `auto`); `available` is the ordered list of
 * provider ids the host registry knows (see DECIDER_PROVIDER_PRECEDENCE).
 * A provider qualifies when it registers the classifier model AND its auth
 * status is configured — an unconfigured provider never spends a credit.
 * The classifier implementation itself is resolved lazily by the loader
 * (issue #8 pattern); the caller binds it from the resolved provider/model.
 */
export function resolveDecider(
	registry: DeciderRegistry,
	config: ResolvedRouterConfig,
	availableProviders: readonly string[],
): ResolvedDecider | undefined {
	const wantedProvider = config.deciderProvider === "qdiv0" ? "qdiv0" : undefined;
	const wantedModel = config.deciderModel;
	const order = wantedProvider ? [wantedProvider] : [...DECIDER_PROVIDER_PRECEDENCE];
	for (const providerId of order) {
		// A config pin names ONE exact classifier id: resolve it directly from
		// the registry instead of filtering the default candidate list, so any
		// catalogued classifier id (including subscription:cloudflare/clef-2)
		// is usable. With no pin the cost-ordered candidate list stays as is.
		const model = wantedModel
			? findPinnedDeciderModel(registry, providerId, wantedModel)
			: findDeciderModel(registry, providerId);
		if (!model) continue;
		if (!providerConfigured(registry, providerId)) continue;
		return { provider: providerId, model, classify: undefined as never };
	}
	return undefined;
}

/** Find one exact classifier id from the host registry (config pin path). */
export function findPinnedDeciderModel(
	registry: DeciderRegistry,
	providerId: string,
	modelId: string,
): ClassifierModel<"typesafe-system-one"> | undefined {
	const model = registry.findOfType?.("classifier", providerId, modelId) as { api?: string } | undefined;
	if (!model || model.api !== DECIDER_API) return undefined;
	return model as ClassifierModel<"typesafe-system-one">;
}

/** The classification question, byte-stable so prompt-cached replays compare. */
export const COMPLEXITY_QUESTION = {
	complexity: {
		type: "choice",
		instructions: "How demanding is the software engineering work requested in `prompt`?",
		criteria: {
			standard: "Ordinary features, fixes, reviews, or questions",
			complex: "Subtle design, cross-cutting changes, or hard debugging",
		},
	},
} as const;

/** Extract the last user text of a transcript for the classifier state. */
export function lastUserText(messages: readonly { role: string; content: unknown }[]): string {
	const lastUser = [...messages].reverse().find((message) => message.role === "user");
	if (!lastUser) return "";
	const content = lastUser.content;
	if (typeof content === "string") return content.slice(0, 16_000);
	if (Array.isArray(content)) {
		return content
			.flatMap((block) =>
				typeof block === "object" && block !== null && (block as { type?: string }).type === "text"
					? [String((block as { text?: unknown }).text ?? "")]
					: [],
			)
			.join("\n")
			.slice(0, 16_000);
	}
	return "";
}

/**
 * Classify the opening prompt. `classify` is pi-ai's ProviderClassifier
 * signature; `timeoutMs` bounds the wait (AbortSignal.timeout). Returns the
 * phase, or undefined when anything goes wrong — the caller falls back
 * silently, the turn never blocks on the decider.
 */
export async function classifyComplexity(
	classify: (
		model: ClassifierModel<"typesafe-system-one">,
		context: {
			state: Record<string, unknown>;
			questions: typeof COMPLEXITY_QUESTION;
		},
		options?: { signal?: AbortSignal },
	) => Promise<{
		stopReason: string;
		answers?: Record<string, { type: string; choice?: string; probabilities?: Record<string, number> }>;
	}>,
	model: ClassifierModel<"typesafe-system-one">,
	prompt: string,
	timeoutMs: number,
	externalSignal?: AbortSignal,
): Promise<RoutePhase | undefined> {
	try {
		// The deadline wins over the caller's signal: an aborted turn reports
		// aborted through either path (anySignal keeps whichever fires first).
		const deadline = AbortSignal.timeout(timeoutMs);
		const signal = externalSignal ? AbortSignal.any([deadline, externalSignal]) : deadline;
		const result = await classify(
			model,
			{
				state: { prompt: prompt.slice(0, 16_000) },
				questions: COMPLEXITY_QUESTION,
			},
			{ signal },
		);
		if (result.stopReason !== "stop") return undefined;
		const answer = result.answers?.complexity;
		if (!answer || answer.type !== "choice") return undefined;
		const pComplex = answer.probabilities?.complex ?? 0;
		return pComplex >= 0.5 ? "complex" : "standard";
	} catch {
		return undefined;
	}
}

/**
 * The physical chat models the router switches between, resolved against the
 * qdiv0 provider. `complex` defaults to `unlimited:z.ai/glm-5.3-flash` and
 * `standard` to `subscription:openai/gpt-6-luna` (the config layer accepts
 * the short ids).
 */
/**
 * The credit-free default ladders, strongest first (owner order 2026-12-10:
 * the router never spends AI Credits by default; a credit-priced target is
 * opt-in through explicit config). Every id is an `unlimited:*` chat model —
 * 0 credits under fair use on both plan tiers:
 * - `complex` takes the strongest model the key can actually use: GLM 5.3
 *   Flash on Pro (the live /models row only exists for Pro members), the
 *   strongest Qwen on Basic.
 * - `standard` prefers Qwen4 35B-A3B (the owner's named workhorse) and
 *   degrades through the remaining unlimited Qwen models.
 */
export const COMPLEX_DEFAULT_LADDER: readonly string[] = [
	"unlimited:z.ai/glm-5.3-flash",
	"unlimited:qwen/qwen4-35b",
	"unlimited:qwen/qwen3.6-35b",
	"unlimited:qwen/qwen-3.8-27b",
	"unlimited:fusion",
];

export const STANDARD_DEFAULT_LADDER: readonly string[] = [
	"unlimited:qwen/qwen4-35b",
	"unlimited:qwen/qwen3.6-35b",
	"unlimited:qwen/qwen-3.8-27b",
	"unlimited:fusion",
];

/** A default phase model: undefined means "resolve the unlimited ladder". */
export type PhaseModelSetting = string | undefined;

export function resolvePhaseModels(
	config: ResolvedRouterConfig,
	find: (providerId: string, id: string) => Model<"openai-completions"> | undefined,
): {
	complex: Model<"openai-completions">;
	standard: Model<"openai-completions">;
} {
	// A routing target must be a PHYSICAL model: pi's ModelRuntime.getPhysicalModel
	// rejects `pi-virtual` entries ("routed to ..., which is not a physical model",
	// measured live 2026-12-10). The short-id/alias layer is retired (2026-12-15),
	// so every catalog id is physical and find() can return nothing else.
	const resolvePhysical = (found: Model<"openai-completions"> | undefined): Model<"openai-completions"> | undefined =>
		found;
	const resolveById = (id: string): Model<"openai-completions"> | undefined => {
		// Full provider/id form first, then the plain id on qdiv0.
		const slash = id.includes("/");
		if (slash) {
			const [providerId, ...rest] = id.split("/");
			const model = resolvePhysical(find(providerId!, rest.join("/")));
			if (model) return model;
		}
		return resolvePhysical(find("qdiv0", id));
	};
	const resolveExplicit = (id: string): Model<"openai-completions"> => {
		const model = resolveById(id);
		if (!model) throw new Error(`[pi-qdiv0-unlimited] router routing target "${id}" is not in any catalog`);
		return model;
	};
	// The default ladder walks the credit-free unlimited ids in strength order
	// and takes the first one the registry serves — the live /models filter has
	// already removed what the key cannot use, so this is tier-aware without
	// the router knowing tiers. Missing ids continue down the ladder; only an
	// empty ladder result throws.
	const resolveDefault = (ladder: readonly string[]): Model<"openai-completions"> => {
		for (const id of ladder) {
			const model = resolveById(id);
			if (model) return model;
		}
		throw new Error(
			"[pi-qdiv0-unlimited] router default routing found no available unlimited model — the qdiv0 catalog is empty for this key; " +
				"check the API key/membership or pin explicit router.routing targets in pi-qdiv0-config.json",
		);
	};
	return {
		complex: config.complexModel ? resolveExplicit(config.complexModel) : resolveDefault(COMPLEX_DEFAULT_LADDER),
		standard: config.standardModel ? resolveExplicit(config.standardModel) : resolveDefault(STANDARD_DEFAULT_LADDER),
	};
}

/**
 * Whether this routed request should classify. `default` classifies only
 * when there is no router state yet (once per session branch); `always`
 * classifies every routed request; `never` never does.
 */
export function shouldClassify(policy: RouterPolicy, hasState: boolean): boolean {
	if (policy === "never") return false;
	if (policy === "always") return true;
	return !hasState;
}
