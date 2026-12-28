/**
 * QDivZero API key resolution — a thin alias over pi-provider-core's shared
 * credential module (issue #34).
 *
 * Strategy: pi's stored credential (auth.json) wins → env fallback
 * (`QDIV0_API_KEY`, then the core-generic `PI_CORE_API_KEY`). The core owns
 * the machinery; the names stay exported here so `/qdiv0-usage`, the tools
 * and their tests keep one import source.
 */

// pi-provider-core resolves through the pi extension loader alias at runtime.
import { resolveProviderApiKey } from "pi-provider-core";

/** The QDivZero API key env var used everywhere (the profile's historical name). */
export const QDIV0_API_KEY_ENV = "QDIV0_API_KEY";

/** The QDivZero provider id used for stored-credential lookup. */
const QDIV0_PROVIDER_ID = "qdiv0";

/**
 * Resolve the QDivZero API key through pi's stored credential (auth.json),
 * synchronously (the factory-time ExtensionAPI has NO modelRegistry). Guards
 * the credential shape; wraps in try/catch → undefined on any error.
 */
export function resolveStoredQdiv0ApiKey(): string | undefined {
	return resolveProviderApiKey(QDIV0_PROVIDER_ID);
}

/** Resolve the key: stored credential first, then the env var. */
export function resolveQdiv0ApiKey(registryKey: string | undefined): string | undefined {
	if (registryKey) return registryKey;
	return process.env[QDIV0_API_KEY_ENV] || undefined;
}

/**
 * Attempt to resolve the API key through pi's model registry, asking for THIS
 * provider by id (the core's resolver passes the active profile's id — fine at
 * extension load, but a direct caller without a profile would silently get
 * nothing). Catches any error and returns undefined so the caller can fall
 * back to env.
 */
export async function tryResolveQdiv0ApiKeyViaRegistry(
	modelRegistry: { getApiKeyForProvider(provider: string): Promise<string | undefined> } | undefined,
): Promise<string | undefined> {
	try {
		return await modelRegistry?.getApiKeyForProvider(QDIV0_PROVIDER_ID);
	} catch {
		return undefined;
	}
}
