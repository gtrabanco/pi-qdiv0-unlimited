/**
 * Provider registry for this package (issue #34): one entry, registered
 * through pi-provider-core's `createOpenAICompatibleProvider` — adding a provider
 * is one entry here plus its catalog data, never a second implementation file.
 */

/** The OpenAI-compatible provider config the core's factory consumes. */
export interface ProviderConfig {
	/** Provider id as registered in pi, e.g. "qdiv0". */
	id: string;
	/** Display name shown in /login and the model selector, e.g. "QDivZero". */
	name: string;
	/** OpenAI-compatible base URL including version path. */
	baseUrl: string;
	/** Env vars consulted (in order) when no credential is stored. */
	envVars: readonly string[];
}

/**
 * QDivZero — https://qdiv0.com — OpenAI-compatible API gateway (api.qdiv0.com).
 *
 * Base URL and env var confirmed against the live gateway and QDivZero's
 * docs (https://qdiv0.com/en/docs/getting-started/quickstart/, checked
 * 2026-12-09). Compat is measured, not copied from a docs example: the
 * gateway takes the "system" role and the classic `max_tokens` field
 * (see QDIV0_COMPAT in scripts/generate-models.ts).
 */
export const QDIV0_PROVIDER: ProviderConfig = {
	id: "qdiv0",
	name: "QDivZero",
	baseUrl: "https://api.qdiv0.com/v1",
	envVars: ["QDIV0_API_KEY"],
};

export const PROVIDERS: readonly ProviderConfig[] = [QDIV0_PROVIDER];
