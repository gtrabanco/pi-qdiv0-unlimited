/**
 * pi-qdiv0-unlimited — QDivZero catalog provider for pi, on pi-provider-core
 * (issue #34).
 *
 * This package is a catalog + identity layer over the shared provider core:
 * everything the core does not carry — the measured QDivZero catalog, the
 * System One decision router, the multimodal tools, the credits-pool usage
 * command — is registered here; the defense chain, the guards, the evidence
 * sidecars and the debug/settings command framework are inherited from
 * `pi-provider-core`.
 *
 * What this extension registers:
 *
 *  1. Identity: `activateProfile(QDIV0_PROFILE)` — the core's single
 *     parameter surface (env families `QDIV0_*` with `PI_CORE_*` aliases,
 *     sidecar names `<prefix>-<name>.jsonl`, log tag, measured signals).
 *
 *  2. Catalog: `installQdiv0Catalog()` — the generated snapshot
 *     (`scripts/models.generated.ts`) through `setCatalogAccess` +
 *     `setCatalogMeta`; pi's Models runtime merges the live `/models` rows
 *     over it on network refreshes, and the core's read-time overlay re-applies
 *     the generated data on every read.
 *
 *  3. Provider: `createNanCompatibleProvider` — the full defense chain
 *     (sanitizer → guards → classifier → admission → sidecars) around the
 *     lazy openai-completions streaming api, the live-merge fetchModels and
 *     the tier-aware filterModels. The core factory registers the generated
 *     classifier catalog (`typesafe-system-one` System One deciders) and its
 *     `classify` implementation; this package layers the core's platform
 *     features plus its staged-attachment drain on the request path.
 *
 *  4. Decision router (`qdiv0/auto`): a virtual model (no-op on PI WEB hosts)
 *     recommended as the account default (`getDefaultModelId`, pi >= 1.11)
 *     unless `defaultModel` in pi-qdiv0-config.json says otherwise.
 *
 *  5. Commands: `/qdiv0-debug` + `/qdiv0-settings` from `pi-provider-core/pi`;
 *     `/qdiv0-usage` stays in this package (the plan has no `/v1/usage`
 *     consumption endpoint — the credits pool is the billing endpoint).
 *
 *  6. Native multimodal tools (image generation/edit, video, document staging
 *     for the chat `file` part) — provider-specific, credit-priced surfaces.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { Provider } from "@earendil-works/pi-ai";
import {
	activateProfile,
	configureProviderAttribution,
	createNanCompatibleProvider,
	registerIdleWatchdog,
	resolveProviderAttributionEnabled,
	validateDefinition,
	withQdiv0PlatformFeatures,
} from "pi-provider-core";
import { registerDebugCommand, registerSettingsCommand } from "pi-provider-core/pi";
import { resolveRecommendedDefaultModel } from "./qdiv0-config.ts";
import { QDIV0_PROFILE, installQdiv0Catalog } from "./qdiv0-catalog.ts";
import { loadQdiv0Config } from "./qdiv0-config.ts";
import { PROVIDERS, type ProviderConfig } from "./providers.ts";
import { registerQdiv0UsageCommand } from "./usage.ts";
import { registerQdiv0AutoRouter } from "./auto-router.ts";
import { isPiWebHost } from "./pi-web-host.ts";
import { qdiv0MultimodalTools } from "./qdiv0-tool-defs.ts";
import { withQdiv0StagedAttachments } from "./platform-features.ts";
import { QDIV0_API_KEY_ENV } from "./api-key.ts";

/**
 * The provider definition this package ships — validated loudly at load
 * (`validateDefinition` returns every problem it can see; a wrong definition
 * otherwise breaks at first use).
 */
function qdiv0Definition(config: ProviderConfig) {
	return {
		profile: QDIV0_PROFILE,
		auth: "stored-credential-env" as const,
		defaultBaseUrl: config.baseUrl,
		apiKeyEnvSuffix: "API_KEY",
		catalog: {
			baseline: [],
			loadBaseline: () => [],
		},
		capabilities: [
			{ id: "platform-tools", envSuffix: "WEB_SEARCH", defaultEnabled: false },
			{ id: "paranoid-mode", envSuffix: "PARANOID", defaultEnabled: false },
			{ id: "debug-command", envSuffix: "DEBUG", defaultEnabled: true },
		],
	};
}

/**
 * Register the provider on pi: the core's factory covers the defense chain,
 * models, auth and api resolution. A pi build without `registerProvider`
 * (the legacy (name, config) form) is NOT supported anymore — the core
 * requires the Provider-overload surface, and AC3 of issue #34 retires the
 * env-only fallback with it.
 */
async function registerProvider(pi: ExtensionAPI, config: ProviderConfig): Promise<void> {
	const errors = validateDefinition(qdiv0Definition(config) as never);
	if (errors.length > 0) throw new Error(`[pi-qdiv0-unlimited] invalid provider definition: ${errors.join("; ")}`);

	const coreProvider = await createNanCompatibleProvider({
		id: config.id,
		name: config.name,
		baseUrl: config.baseUrl,
		envVars: config.envVars,
	});
	// pi-provider-core 1.12.2 registers the generated classifier catalog and
	// the System One `classify` implementation on the provider itself, so the
	// package layers only the request-path features: the core's platform tools
	// and paranoid headers, plus this package's staged-attachment drain (the
	// core publishes no producer for its own attachment queue).
	const provider = withQdiv0StagedAttachments(
		withQdiv0PlatformFeatures(coreProvider),
	) as Provider<"openai-completions">;
	// The account-default recommendation (pi >= 1.11 `Provider.getDefaultModelId`)
	// rides as a post-construction override: the core factory composes the
	// catalog; the recommendation is this package's product decision.
	const recommended = loadQdiv0Config(process.cwd(), undefined);
	const defaultModelId = resolveRecommendedDefaultModel(recommended.config, {
		routerAvailable: !isPiWebHost() && typeof pi.registerVirtualModel === "function",
	});
	pi.registerProvider(
		defaultModelId !== undefined ? { ...provider, getDefaultModelId: () => defaultModelId } : provider,
	);
}

// ── Extension entrypoint ─────────────────────────────────────────────────

export default async function qdiv0ProviderExtension(pi: ExtensionAPI): Promise<void> {
	// 1. Identity first: every env family, sidecar name and signal resolves
	//    through the profile from here on (a core read without one throws).
	activateProfile(QDIV0_PROFILE);

	// 2. Catalog: the generated snapshot installs before ANY core read, so
	//    baselineModels/fetchModels/debug-report all answer measured data.
	installQdiv0Catalog();

	// Attribution privacy gate: the header identifies this package, so it
	// follows `QDIV0_NO_ATTRIBUTION` (and, on hosts that still have it, pi's
	// install-telemetry setting). Evaluated fresh on every read.
	configureProviderAttribution(() => resolveProviderAttributionEnabled(undefined));

	// The package config is read once here for the router; the provider's own
	// default-model recommendation reads it again inside registerProvider.
	const loadedConfig = loadQdiv0Config(process.cwd(), undefined);
	if (loadedConfig.warning) console.warn(loadedConfig.warning);

	for (const config of PROVIDERS) {
		await registerProvider(pi, config);
	}

	// The decision router (`qdiv0/auto`): classifies the opening prompt once
	// per session branch (policy `default`) and routes complex/standard work.
	// A PI WEB host no-ops inside (registerVirtualModel is shadowed there).
	registerQdiv0AutoRouter(pi, {});

	// Native multimodal tools registered with `pi.registerTool()`: image
	// generation/edit (H3 Image), video (H3 Lite) and document staging for the
	// chat `file` part. Deferred by default — they spend credits per call —
	// except attach_document, which only stages locally.
	if (typeof pi.registerTool === "function") {
		for (const tool of qdiv0MultimodalTools()) {
			pi.registerTool(tool);
		}
	} else {
		console.warn(
			"[pi-qdiv0-unlimited] pi lacks registerTool — native multimodal tools skipped; upgrade pi for image/video/document tools.",
		);
	}

	if (typeof pi.registerCommand === "function") {
		// `/qdiv0-usage` is this package's: the credits endpoint, not /v1/usage.
		registerQdiv0UsageCommand(pi);
		// `/qdiv0-debug` and `/qdiv0-settings` come from the core's pi adapters.
		registerDebugCommand(pi, "qdiv0-debug");
		registerSettingsCommand(pi);
	}

	// Idle-turn watchdog: the core's abort → kick → report ladder over the
	// measured inter-turn park. QDIV0_IDLE_WATCHDOG_MS=0 disables it entirely.
	registerIdleWatchdog(pi as never);
}

/** Exposed for tests: the env var this package uses for every QDivZero surface. */
export { QDIV0_API_KEY_ENV };

/** The native multimodal tool definitions (image/video/document). */
export {
	MAX_ATTACHMENTS_PER_REQUEST,
	MAX_ATTACHMENT_TOTAL_BYTES,
	qdiv0MultimodalTools,
	stagedAttachmentCount,
	takeStagedAttachments,
	type StagedAttachment,
} from "./qdiv0-tool-defs.ts";

/**
 * The model-facts catalog (issue #47 pattern): a frozen, provenance-carrying
 * record of what each QDivZero unlimited model is. Plain data — no pi-ai Model
 * objects and no policy — so a consumer can plan context and spend from it
 * without reading this package's internals.
 */
export {
	QDIV0_ENDPOINT_FACTS,
	QDIV0_FACT_SOURCES,
	QDIV0_MODEL_FACTS,
	QDIV0_MODEL_FACTS_META,
	type ModelFactsDeclaration,
	type Qdiv0BillingClass,
	type Qdiv0CacheMode,
	type Qdiv0EndpointFacts,
	type Qdiv0FactCell,
	type Qdiv0FactSource,
	type Qdiv0MaxTokensSemantics,
	type Qdiv0ModelCostFact,
	type Qdiv0ModelFacts,
	type Qdiv0ModelFactsMeta,
	type Qdiv0ThinkingBudget,
	type Qdiv0ToolCalling,
	type Qdiv0TriState,
} from "./model-facts.ts";

/**
 * The inherited core surfaces keep their public names on this package's root
 * (advanced consumers could import them from here before the adoption). The
 * live machinery lives in pi-provider-core; the names are re-exports, not
 * parallel implementations.
 *
 * 1.12.3 renamed the protocol family (the `Nan*`/`Qdiv0*` names became
 * `OpenAICompatible*`/`Profile*` — e.g. `createNanCompatibleProvider` →
 * `createOpenAICompatibleProvider`, `withQdiv0PlatformFeatures` →
 * `withProfilePlatformFeatures`); the legacy names above ride the core's
 * deprecated identity-true aliases (measured present and behavior-identical
 * on the 1.12.3 root, issue #47) until a rename sweep adopts the new ones.
 */
export {
	createNanCompatibleProvider,
	composeDefenseChain,
	wrapApiForStrictSanitization,
	sanitizeOpenAICompatPayload,
} from "pi-provider-core";
export {
	CONTEXT_CEILING_ERROR_TYPE,
	ContextCeilingError,
	DEFAULT_COMPACT_THRESHOLD_PCT,
	MAX_COMPACT_THRESHOLD_PCT,
	COMPACT_THRESHOLD_PCT_SUFFIX,
	contextCeilingGuardErrorMessage,
	contextCeilingTokens,
	contextTokensFromUsage,
	isContextCeilingMessage,
	parseCompactThresholdPct,
	realContextTokens,
	resolveCompactThresholdPct,
	withContextCeilingGuard,
} from "pi-provider-core";
export {
	DEFAULT_MAX_REQUEST_BYTES,
	MAX_REQUEST_BYTES_SUFFIX,
	PRUNE_USER_MEDIA_SUFFIX,
	REQUEST_SIZE_LIMIT_ERROR_TYPE,
	RequestSizeLimitError,
	requestSizeLimitErrorMessage,
	requestSizeLimitMarkerText,
	resolveMaxRequestBytes,
	spillOversizeUserMessage,
	WITHOUT_MEDIA_LIMIT_MARKER,
	WITHOUT_USER_MEDIA_LIMIT_MARKER,
	pruneOldestUserMedia,
	pruneToolResultMedia,
	resolvePruneUserMedia,
	withRequestSizeGuard,
} from "pi-provider-core";
export {
	ADMISSION_WINDOW_MS,
	QUOTA_RETRY_AFTER_SECONDS,
	AdmissionConfigError,
	AdmissionWaitError,
	DEFAULT_ADMISSION_MAX_QUEUED,
	DEFAULT_ADMISSION_MAX_WAIT_MS,
	DEFAULT_ADMISSION_MODE,
	DEFAULT_ADMISSION_RPM,
	admissionShadowFile,
	classifyAdmission429,
	createAdmissionShadowFileSink,
	defaultAdmissionShadowPath,
	fingerprintApiKey,
	readAdmissionShadow,
	resetAdmissionState,
	resolveAdmissionConfig,
	withAdmissionLayer,
} from "pi-provider-core";
/**
 * The shared-decider seam this package consumes indirectly (1.12.2 added it):
 * the System One classifier resolver and the pi-ai factory-extraction helpers
 * the registration path rides. Re-exported, not re-implemented — the live
 * machinery stays in pi-provider-core.
 */
export {
	TYPESAFE_SYSTEM_ONE_FACTORY_EXPORT,
	TYPESAFE_SYSTEM_ONE_LAZY_ENTRY,
	resolveTypesafeSystemOneApi,
	typesafeSystemOneApiFrom,
	type PiAiLoaderHost,
	type TypesafeSystemOneApiFactory,
} from "pi-provider-core";
export { PROVIDERS, QDIV0_PROVIDER } from "./providers.ts";
