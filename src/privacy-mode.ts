/**
 * Privacy-mode detection shared by the decision router and the multimodal
 * tools. `x-paranoid` is honoured only by the chat/responses endpoints;
 * `/v1/systemone` and the image/video endpoints send data unmasked even when
 * the mode is on (measured 2026-12-30, issue #43).
 */
import { resolveParanoidHeaders } from "pi-provider-core";

export type PrivacyMode = "mask" | "redacted";

/**
 * The active privacy mode, if any. Returns undefined when no profile is
 * active (direct helper tests without the extension bootstrap); the
 * production path always activates the profile before any request.
 */
export function activeParanoidMode(): PrivacyMode | undefined {
	try {
		const headers = resolveParanoidHeaders();
		if (!headers) return undefined;
		return headers["x-paranoid-mode"] === "redacted" ? "redacted" : "mask";
	} catch (error) {
		if (error instanceof Error && error.message.includes("no provider profile active")) return undefined;
		throw error;
	}
}

/** Whether privacy mode (mask or redacted) is active for the current request. */
export function isPrivacyModeActive(): boolean {
	return activeParanoidMode() !== undefined;
}
