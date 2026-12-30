/**
 * `qdiv0/auto` — the decision router virtual model.
 *
 * A virtual model that routes every turn to a physical chat model chosen by
 * ONE System One decision: is the opening prompt complex or standard work?
 * Credit-free by default (owner order 2026-12-10): the routing defaults
 * resolve the strongest AVAILABLE `unlimited:*` chat model at route time —
 * `glm-5.3-flash` for complex work on Pro, the strongest Qwen on Basic — and
 * Qwen4 35B-A3B for standard work. A credit-priced target only ever runs
 * when the owner pins it in `pi-qdiv0-config.json`.
 *
 * Policy (see src/qdiv0-config.ts):
 * - `default` — classify ONCE per session branch, only when the router has
 *   no state yet. The phase rides pi's router state, so it survives
 *   compaction and `/tree`, and follow-up turns cost nothing extra. This is
 *   the zero-config behaviour.
 * - `always` — classify on every routed request (deliberate spend mode).
 * - `never` — no classification; every request goes to the `complex` model.
 *
 * Failure modes are silent by design: a missing decider, a timeout
 * (`classifyTimeoutMs`, default 15000 — the measured live choice latency), an
 * unparsable answer, or an unavailable physical model all fall back to the
 * complex model without blocking the turn. The router must never be the
 * reason a session wedges.
 *
 * The decider is resolved per routing call (cheap registry lookups), with
 * the availability precedence from src/decision-router.ts: a config-pinned
 * decider wins, else the plan candidates (`subscription:cloudflare/clef-2`,
 * then `subscription:cloudflare/clef-flash`) — a provider that already ships
 * the classifier keeps serving it; only when nobody has one does this
 * package contribute its own. A failing first decider falls through to the
 * next candidate, equal standard/complex models skip the call, privacy mode
 * skips the unmasked decider entirely, and a missing decision never falls to
 * a credit-priced complex model.
 */

import type { ExtensionAPI, ExtensionContext, ModelRoute, ModelRouteRequest } from "@earendil-works/pi-coding-agent";
import type { Model } from "@earendil-works/pi-ai";
import {
	COMPLEX_DEFAULT_LADDER,
	DECIDER_API,
	DECIDER_MODEL_ID,
	DECIDER_PROVIDER_PRECEDENCE,
	STANDARD_DEFAULT_LADDER,
	classifyComplexity,
	isUnlimitedModel,
	lastUserText,
	resolveDeciderCandidates,
	resolvePhaseModels,
	resolveUnlimitedFallback,
	shouldClassify,
	type RoutePhase,
	type RouterState,
} from "./decision-router.ts";
import { resolveRouterConfig, loadQdiv0Config, QDIV0_CONFIG_FILE, type ResolvedRouterConfig } from "./qdiv0-config.ts";
import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { isPiWebHost } from "./pi-web-host.ts";
import { isPrivacyModeActive } from "./privacy-mode.ts";

/** Provider id the virtual model is listed under (matches the physical catalog). */
export const ROUTER_PROVIDER_ID = "qdiv0";
/** Virtual model id: selectable as `qdiv0/auto`. */
export const ROUTER_MODEL_ID = "auto";

/** Credit-free default ladders (strongest first); see src/decision-router.ts. */
export { COMPLEX_DEFAULT_LADDER, STANDARD_DEFAULT_LADDER };

/** The limits shown before the first response (the widest pair in the catalog). */
const ROUTER_CONTEXT_WINDOW = 1_113_088;
const ROUTER_MAX_TOKENS = 131_072;

interface RoutableContext {
	modelRegistry: {
		findOfType(type: "classifier", provider: string, id: string): unknown;
		find(provider: string, id: string): unknown;
		classify(model: unknown, context: unknown, options?: unknown): Promise<unknown>;
		getProviderAuthStatus(provider: string): { configured?: boolean } | undefined;
	};
}

export interface AutoRouterDeps {
	/** Workspace root for the config search; defaults to process.cwd(). */
	workspaceRoot?: string;
	/** pi agent dir for the config search fallback; defaults to getAgentDir(). */
	agentDir?: string;
	/** Config loader seam for tests. */
	loadConfig?: typeof loadQdiv0Config;
}

/**
 * Register the `qdiv0/auto` virtual model. No-ops on pi builds without
 * virtual models (the short-id registration already warned once for that).
 * Returns the resolved config so the caller can report it.
 */
export function registerQdiv0AutoRouter(pi: ExtensionAPI, deps: AutoRouterDeps = {}): ResolvedRouterConfig | undefined {
	// PI WEB deliberately shadows registerVirtualModel (jmfederico/pi-web#549):
	// a registration here would throw at bind time. The short-id layer warns
	// and serves aliases instead; the router simply does not exist there.
	if (isPiWebHost()) return undefined;
	if (typeof pi.registerVirtualModel !== "function") return undefined;

	const workspaceRoot = deps.workspaceRoot ?? process.cwd();
	const agentDir = deps.agentDir ?? getAgentDir();
	const loaded = (deps.loadConfig ?? loadQdiv0Config)(workspaceRoot, agentDir);
	if (loaded.warning) console.warn(loaded.warning);
	const config = resolveRouterConfig(loaded.config);

	try {
		pi.unregisterVirtualModel(ROUTER_PROVIDER_ID, ROUTER_MODEL_ID);
	} catch {
		// Not previously registered — the common case.
	}

	pi.registerVirtualModel({
		provider: ROUTER_PROVIDER_ID,
		id: ROUTER_MODEL_ID,
		name: "Auto (QDivZero decision router)",
		// Both phase models are reasoning models with `off`; the ladder shown
		// is the intersection the user can reason about.
		thinkingLevels: ["off", "low", "medium", "high", "xhigh"],
		contextWindow: ROUTER_CONTEXT_WINDOW,
		maxTokens: ROUTER_MAX_TOKENS,
		input: ["text", "image"],
		async route(request: ModelRouteRequest<RouterState>, ctx: ExtensionContext): Promise<ModelRoute<RouterState>> {
			const registry = ctx.modelRegistry as unknown as RoutableContext["modelRegistry"];
			const findModel = (providerId: string, modelId: string) =>
				registry.find(providerId, modelId) as Model<"openai-completions"> | undefined;
			const phases = resolvePhaseModels(config, findModel);
			const existing = request.state;
			const existingModel = existing
				? (findModel(ROUTER_PROVIDER_ID, existing.model) ??
					(existing.phase === "complex" ? phases.complex : phases.standard))
				: undefined;
			// A fallback must never land on a configured credit-priced model:
			// unlimited tier is the safe floor when no decision happens.
			const safeFallback = (): Model<"openai-completions"> =>
				isUnlimitedModel(phases.complex) ? phases.complex : resolveUnlimitedFallback(findModel);

			// Privacy mode masks only the chat/responses endpoints; the decider
			// endpoint is not masked (QDivZero confirmed 2026-12-30), so the
			// decision is skipped while privacy mode is on.
			if (isPrivacyModeActive()) {
				const model = existingModel && isUnlimitedModel(existingModel) ? existingModel : safeFallback();
				return {
					model,
					thinkingLevel: request.thinkingLevel,
					...(existing ? {} : { state: undefined }),
				};
			}

			// Rule 1: when both phases resolve to the same model, the decision
			// changes nothing (Lite/Basic default ladders) — skip the call.
			if (phases.standard.id === phases.complex.id) {
				return {
					model: existingModel ?? phases.standard,
					thinkingLevel: request.thinkingLevel,
					...(existing ? {} : { state: undefined }),
				};
			}

			// Requests outside the agent loop (compaction summaries, extension
			// calls) never classify; no decision means the safe unlimited floor.
			if (request.reason === "direct" || !shouldClassify(config.policy, existing !== undefined)) {
				return {
					model: existingModel ?? safeFallback(),
					thinkingLevel: request.thinkingLevel,
					...(existing ? {} : { state: undefined }),
				};
			}

			let phase: RoutePhase | undefined;
			const deciders = resolveDeciderCandidates(
				registry as never,
				config,
				config.deciderProvider === "qdiv0" ? ["qdiv0"] : DECIDER_PROVIDER_PRECEDENCE,
			);
			if (deciders.length === 0) {
				if (config.deciderProvider === "qdiv0") {
					console.warn(
						`[pi-qdiv0-unlimited] router.decider pinned to qdiv0 but ${config.deciderModel ?? DECIDER_MODEL_ID} is not registered/configured; routing to the unlimited fallback model`,
					);
				}
			} else {
				// The registry's classify dispatches on model.api to the serving
				// provider; the request's own signal aborts with the turn. Bound
				// to the registry: a detached method reference runs with `this`
				// undefined and every decision dies on the first property read
				// (measured live 2026-12-10). Try the plan deciders in order so a
				// failing first one falls through to the next candidate.
				for (const decider of deciders) {
					phase = await classifyComplexity(
						registry.classify.bind(registry) as never,
						decider.model as never,
						lastUserText(request.messages as never),
						config.classifyTimeoutMs,
						request.signal,
					);
					if (phase) break;
				}
			}

			// Fallback: no decider, a timeout, or an unparsable answer uses the
			// unlimited floor (never a configured credit-priced complex model)
			// and stores the phase with the concrete fallback id.
			const chosen = phase ?? "complex";
			const model = phase ? (chosen === "complex" ? phases.complex : phases.standard) : safeFallback();
			return {
				model,
				thinkingLevel: request.thinkingLevel,
				state: { phase: chosen, model: model.id },
			};
		},
	});

	return config;
}

/** Exposed for tests and docs: the config file this package reads. */
export { QDIV0_CONFIG_FILE };
