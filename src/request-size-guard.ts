/**
 * Request-size guard — the deterministic-503 fix (issue #79, owner-diagnosed
 * 2026-12-10).
 *
 * Root cause (measured against the live gateway with a repro script): QDivZero
 * answers oversized `/chat/completions` payloads with a deterministic HTTP 503
 * ("503 · Service unavailable | Valendra" HTML page) — 5.25 MB → 503 in ~5 s,
 * 1.5–4.5 MB → 200. pi-ai's `retryProviderRequest` retries every 5xx, and the
 * owner's settings amplify that (agent 200 × provider 50 × 5 s base delay), so
 * one too-big paste wedges the session on `isStreaming: true` for hours. The
 * sidecar corroborates it: real attempts with `payload_bytes` 6,080,189, two
 * 503s, no third attempt and no terminal record — the retry chain was still
 * spinning.
 *
 * The guard measures the fully serialized request payload — AFTER the strict
 * sanitizer and the platform-feature extensions, i.e. the exact bytes that
 * would hit the wire — and throws `RequestSizeLimitError` before the OpenAI
 * client is even constructed. The throw happens inside pi-ai's openai-
 * completions `try` block (`options?.onPayload?.(params, model)` runs before
 * `retryProviderRequest`), so the error becomes a terminal `error` event with
 * ZERO fetch calls and ZERO retries: the SDK is built with `maxRetries: 0` and
 * the error never enters the retry helper.
 *
 * The message wording is load-bearing: it must NOT match pi-ai's
 * `RETRYABLE_PROVIDER_ERROR_PATTERN` (no status codes, no "timed out", no
 * "unavailable", no "rate limit"…), nor the `retry delay` phrasing of
 * `validateServerRetryDelayMs`, nor any `isContextOverflow` pattern (pi would
 * enter compaction-retry instead of stopping). The verified-safe phrasing
 * names the actual failure — request bytes — and the actual remedy — compact
 * or truncate. Byte counts are contiguous digit runs (never a bare 5xx code)
 * and the spill path sanitizes every digit run of the session label, so no
 * filename segment can ever read as a retryable status.
 *
 * Spillover: when the oversize is dominated by ONE user text message, that
 * text is written verbatim to `<workspace>/.qdiv0/spill/<label>-<hash>.log`
 * (tmp fallback) BEFORE the throw, and the error carries both the path and the
 * pointer text that would replace the message — so the content is never lost
 * and can be consumed with ranged reads (`rg`, offset-limited `Read`). The
 * file name hashes the text (sha-256, 10 hex chars): a repeat turn spilling
 * the same message reuses the file instead of growing the disk. Spilling is
 * best-effort — a failed spill only drops the path from the error, which
 * still fails fast.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isObject } from "./value-utils.ts";
import type { ProviderStreams } from "@earendil-works/pi-ai";

/** Default request-size threshold: 4.5 MB, safely under the measured ~5 MB gateway limit. */
export const DEFAULT_QDIV0_MAX_REQUEST_BYTES = 4_500_000;

/** Env override read once per wrap, documented in the README. */
export const QDIV0_MAX_REQUEST_BYTES_ENV = "QDIV0_MAX_REQUEST_BYTES";

/** The error type recorded in evidence sidecars and error rows. */
export const REQUEST_SIZE_LIMIT_ERROR_TYPE = "request_size_limit";

/** Resolution order: explicit option → env (when finite and ≥ 0) → default. */

/**
 * The terminal, non-retryable error message. The phrasing is verified against
 * pi-ai 1.9.0's retry and overflow pattern lists (see the test suite): a
 * status-number prefix would be fatal — the retryable pattern matches bare
 * 5xx codes and pi-ai's `formatProviderError` prepends statuses — so the
 * message speaks of bytes, never of statuses.
 */
export function requestSizeLimitErrorMessage(
	payloadBytes: number,
	limitBytes: number,
	spill?: SpillResult | null,
): string {
	const base =
		`request ${REQUEST_SIZE_LIMIT_MARKER} (${payloadBytes} bytes > ${limitBytes}). ` +
		"Compact or truncate the request; blind retries always fail at this size.";
	if (!spill) return base;
	return (
		`request ${REQUEST_SIZE_LIMIT_MARKER} (${payloadBytes} bytes > ${limitBytes}). ` +
		`The largest user message (${spill.bytes} bytes) was preserved at ${spill.path} — ` +
		"read it in ranges when its content matters. " +
		"Compact or truncate the request; blind retries always fail at this size."
	);
}

/** True when a terminal error message is this package's size-limit signal. */
export function isRequestSizeLimitMessage(message: string | undefined | null): boolean {
	return typeof message === "string" && message.includes(REQUEST_SIZE_LIMIT_MARKER);
}

/** Thrown before any network I/O; terminal by wording (see the module header). */
export class RequestSizeLimitError extends Error {
	readonly payloadBytes: number;
	readonly limitBytes: number;
	/** The sidecar `error_type` this error maps to. */
	readonly errorType = REQUEST_SIZE_LIMIT_ERROR_TYPE;
	/** Spill path when the dominant user message was preserved, null otherwise. */
	readonly spillPath: string | null;
	/** The pointer text that replaces the spilled message in a recovered request. */
	readonly pointerMessage: string | null;

	constructor(payloadBytes: number, limitBytes: number, spill?: SpillResult | null) {
		super(requestSizeLimitErrorMessage(payloadBytes, limitBytes, spill));
		this.name = "RequestSizeLimitError";
		this.payloadBytes = payloadBytes;
		this.limitBytes = limitBytes;
		this.spillPath = spill?.path ?? null;
		this.pointerMessage = spill?.pointerMessage ?? null;
	}
}

/** The marker every size-limit error message carries (the sidecar recognizer). */
const REQUEST_SIZE_LIMIT_MARKER = "exceeds QDivZero gateway limit";

/**
 * The text marker left in place of every pruned tool-result image (see
 * `pruneToolResultMedia`). Byte-light (no digit run that could read as a 5xx
 * status) and self-explanatory to the model reading the trimmed history.
 */
export const WITHOUT_MEDIA_LIMIT_MARKER =
	"[image removed from this tool result: the media was already delivered in the turn that read it and the request size limit requires pruning old media from history]";
export function resolveMaxRequestBytes(options: { maxBytes?: number } = {}): number {
	if (options.maxBytes !== undefined) return options.maxBytes;
	const raw = process.env[QDIV0_MAX_REQUEST_BYTES_ENV];
	if (raw !== undefined && raw !== "") {
		const parsed = Number(raw);
		if (Number.isFinite(parsed) && parsed >= 0) return parsed;
	}
	return DEFAULT_QDIV0_MAX_REQUEST_BYTES;
}

/** The utf8 byte length of the serialized payload, or null when unserializable. */
function measurePayloadBytes(payload: unknown): number | null {
	try {
		return Buffer.byteLength(JSON.stringify(payload) ?? "", "utf8");
	} catch {
		return null;
	}
}

/**
 * Where spill files live by default: `<workspace>/.qdiv0/spill/` (the owner's
 * prescribed location; process.cwd() is pi's workspace for extensions). A dir
 * that cannot be created falls back to the OS temp dir at spill time.
 */
export function defaultSpillDir(): string {
	return join(process.cwd(), ".qdiv0", "spill");
}

export interface SpillResult {
	/** Absolute file path, null when the spill could not be written. */
	path: string | null;
	/** Byte size of the preserved text. */
	bytes: number;
	/** The pointer text that replaces the message (names the path when spilled). */
	pointerMessage: string;
}

/**
 * Session-id label for a spill file name. Every digit run of 3+ digits is
 * collapsed to "n": a label segment like "-503-" would otherwise surface in
 * the error message and match pi-ai's bare-5xx retryable pattern. Timestamps
 * and hashes stay untouched (contiguous runs can never read as a status).
 */
function spillLabel(sessionId: string | undefined): string {
	const raw = sessionId && sessionId.trim().length > 0 ? sessionId.trim() : "session";
	const sanitized = raw
		.slice(0, 80)
		.replace(/[^\w.-]/g, "_")
		.replace(/[0-9]{3,}/g, "n");
	return sanitized.length > 0 ? sanitized : "session";
}

/**
 * Oversize spill for one user message (issue #79): write the text verbatim and
 * return the pointer that replaces it in a recovered request. Never throws —
 * a failed spill downgrades to a pointer without a path, and the turn still
 * fails fast with the size error. The file name hashes the text, so a repeat
 * spill of the same content reuses the existing file (flag "wx" + EEXIST
 * reuse) instead of rewriting megabytes every turn.
 */
export function spillOversizeUserMessage(
	text: string,
	sessionId: string | undefined,
	dir: string = defaultSpillDir(),
): SpillResult {
	const bytes = Buffer.byteLength(text, "utf8");
	const hash = createHash("sha256").update(text).digest("hex").slice(0, 10);
	let path: string | null = null;
	try {
		mkdirSync(dir, { recursive: true });
		path = join(dir, `${spillLabel(sessionId)}-${hash}.log`);
		try {
			writeFileSync(path, text, { encoding: "utf8", flag: "wx" });
		} catch {
			// EEXIST with the same content hash is a reuse, not a failure; anything
			// else (or a missing file after the throw) downgrades to no path.
			if (!existsSync(path)) path = null;
		}
	} catch {
		path = null;
	}
	const pointerMessage =
		path === null
			? `[oversized message removed: ${bytes} bytes; the text could not be spilled to disk. ` +
				"Compact or truncate the request; the QDivZero gateway limit is fixed.]"
			: `[oversized message truncated from the request: ${bytes} bytes; the full text was preserved at ${path}. ` +
				"Read it in ranges (rg / offset-limited reads) when the content matters; " +
				"this request must stay under the QDivZero gateway limit.]";
	return { path, bytes, pointerMessage };
}

/**
 * The largest user TEXT message of the payload, when it dominates the oversize
 * (its bytes alone are at least half the limit) — the only case where spilling
 * one message plausibly explains the size and preserving it verbatim is worth
 * a file. Returns null for payloads whose oversize comes from many messages,
 * system content or tool schemas: there the error message is the remedy.
 */
function findDominantUserText(payload: unknown, limitBytes: number): { text: string } | null {
	if (!isObject(payload)) return null;
	const messages = payload.messages;
	if (!Array.isArray(messages)) return null;
	let dominant: string | null = null;
	for (const message of messages) {
		if (!isObject(message) || message.role !== "user") continue;
		const content = message.content;
		if (typeof content !== "string") continue;
		if (content.length > (dominant?.length ?? 0)) dominant = content;
	}
	if (dominant === null) return null;
	if (Buffer.byteLength(dominant, "utf8") < limitBytes / 2) return null;
	return { text: dominant };
}

/**
 * KNOWN DEFECT (session 01a2a920, 2026-12-24 18:09) — this pruner is a NO-OP on
 * the real wire shape. pi-ai's openai-completions serializer does NOT put
 * tool-result images on `tool` messages: their `content` is a plain STRING
 * ("Read image file /tmp/x.png [image/png]"), and the image bytes ride a
 * SYNTHESIZED `user` message right after the tool result:
 *
 *   { role: "user", content: [
 *       { type: "text", text: "Attached image(s) from tool result:" },
 *       { type: "image_url", image_url: { url: "data:…;base64,…" } }] }
 *
 * (pi-ai dist/api/openai-completions.js, toolResult branch). This function only
 * maps content arrays on `role:"tool"` messages — which on the real chain carry
 * string content — so the prune pass finds nothing, the payload stays oversize
 * and the guard re-throws. The shipped tests passed because they hand-built the
 * OpenAI-preview shape (images inside the tool message content array), a shape
 * the real serializer never produces. Measured replay of the session: 2 frames,
 * 6,460,915-byte payload → throws today; with synthesized-message pruning the
 * same payload fits. Candidate fixes, and where each belongs:
 *
 *   1. Extend this pruner to ALSO prune `image_url`/`image` parts of the
 *      synthesized user message (marker match on the leading text constant —
 *      version-pinned in tests — plus adjacency `messages[i-1].role==="tool"`).
 *      Generic pi-ai-shape machinery → belongs in pi-provider-core; until the
 *      core gains consumers (its #13 in progress) the urgent fix lands HERE.
 *
 *   2. Declare `inputLimits.images.resize.maxBytes` (~0.6–1 MB) on the chat
 *      models with `input: image` in the generated catalog. pi's host already
 *      re-scales every tool-result image through `normalizeToolResultImages`
 *      with the model's resize options, so this alone stops the pile-up at the
 *      source. Catalog values are measured per gateway → provider repo only.
 *
 *   3. Progressive fallback: if still oversize after pass 1, prune the OLDEST
 *      image parts of remaining `user` messages (marker text, keep the newest)
 *      until the payload fits. Same machinery class as #1 → core; user-attached
 *      media is real content, so gate that pass behind an explicit option/env.
 *
 *   5. Deterministic ingest hygiene: solution 2 already IS the code form of the
 *      skill idea — the host normalize path runs on every tool result. A custom
 *      extension `tool_result` handler would only duplicate it; prefer host +
 *      catalog limits. (Skill form: video-QA hygiene, downscale frames with
 *      ffmpeg before reading them — behavioral complement, not the fix.)
 */
/**
 * The payload with every `image_url` content part of every `tool` role message
 * replaced by the pruning marker text, rebuilt into a fresh object (the input
 * is never mutated — pi reuses its context between turns). Returns the
 * original reference untouched when nothing was pruned.
 *
 * Media loses in TWO shapes (the measured wedge, PI WEB sessions
 * 01a2a8d1/01a2a8b0/01a2a920, 2026-12-24):
 *
 *   - `tool` messages with array content (the pi transcript shape and the
 *     OpenAI-preview shape): each `image`/`image_url` part becomes the marker.
 *   - THE REAL WIRE SHAPE: pi-ai's openai-completions serializer gives `tool`
 *     messages a plain string content and mounts the image bytes on a
 *     SYNTHESIZED `user` message appended after the tool result — leading text
 *     "Attached image(s) from tool result:", then `image_url` parts. That
 *     message is recognized strictly: the lead text must match, an image part
 *     must be present, and the immediately preceding wire message must be
 *     `role:"tool"`. Anything else (a real user attachment) is direct user
 *     content and survives.
 *
 * A user-attached image is never pruned. Double mapping covers both image
 * part shapes (`type:"image"` transcript blocks and `type:"image_url"` wire
 * parts) because the guard sits after pi-ai's translation on the real chain.
 */
const TOOL_RESULT_MEDIA_LEAD = "Attached image(s) from tool result:";

function isImagePart(part: unknown): boolean {
	return (
		isObject(part) &&
		((part as { type?: unknown }).type === "image" || (part as { type?: unknown }).type === "image_url")
	);
}

// A user attachment can have exactly the same wire shape as synthesized
// tool media. Protect matching data URLs only for that ambiguous caption.
function userAttachments(context: unknown): Set<string> {
	const urls = new Set<string>();
	if (!isObject(context) || !Array.isArray(context.messages)) return urls;
	for (const msg of context.messages) {
		if (!isObject(msg) || msg.role !== "user" || !Array.isArray(msg.content)) continue;
		const first = msg.content.find((p: unknown) => isObject(p) && !(p.type === "text" && p.text === ""));
		if (!isObject(first) || first.type !== "text" || first.text !== TOOL_RESULT_MEDIA_LEAD) continue;
		for (const part of msg.content) {
			if (
				isObject(part) &&
				part.type === "image" &&
				typeof part.data === "string" &&
				typeof part.mimeType === "string"
			) {
				urls.add(`data:${part.mimeType};base64,${part.data}`);
			}
		}
	}
	return urls;
}

export function pruneToolResultMedia(payload: unknown, context?: unknown): unknown {
	if (!isObject(payload) || !Array.isArray(payload.messages)) return payload;
	const protectedUrls = userAttachments(context);
	let changed = false;
	const messages = payload.messages.map((message: unknown, index: number) => {
		if (!isObject(message)) return message;
		const role = (message as { role?: unknown }).role;
		const content = (message as { content?: unknown }).content;
		if (role === "tool" && Array.isArray(content)) {
			const parts = content.map((part: unknown) => {
				if (isImagePart(part)) {
					changed = true;
					return { type: "text", text: WITHOUT_MEDIA_LIMIT_MARKER };
				}
				return part as Record<string, unknown>;
			});
			return changed ? { ...(message as Record<string, unknown>), content: parts } : message;
		}
		// The synthesized tool-media user message (the real wire shape): strict
		// lead-text + image-part + tool-adjacency recognition.
		if (role === "user" && Array.isArray(content) && index > 0) {
			const previous = (payload.messages as unknown[])[index - 1];
			if (!isObject(previous) || (previous as { role?: unknown }).role !== "tool") return message;
			const lead = content[0];
			if (!isObject(lead) || (lead as { type?: unknown }).type !== "text") return message;
			if ((lead as { text?: unknown }).text !== TOOL_RESULT_MEDIA_LEAD) return message;
			if (!content.some(isImagePart)) return message;
			if (
				protectedUrls.size &&
				content.some(
					(p: unknown) =>
						isObject(p) &&
						isObject(p.image_url) &&
						typeof p.image_url.url === "string" &&
						protectedUrls.has(p.image_url.url),
				)
			)
				return message;
			changed = true;
			const parts = content.map((part: unknown) =>
				isImagePart(part) ? { type: "text", text: WITHOUT_MEDIA_LIMIT_MARKER } : (part as Record<string, unknown>),
			);
			return { ...(message as Record<string, unknown>), content: parts };
		}
		return message;
	});
	return changed ? { ...(payload as Record<string, unknown>), messages } : payload;
}

/** Env override for the opt-in progressive remedy: prune OLDEST remaining user-media parts when a payload still will not fit after tool-result pruning. Default OFF — user-attached media is real content. */
export const QDIV0_PRUNE_USER_MEDIA_ENV = "QDIV0_PRUNE_USER_MEDIA";

/**
 * Resolution order for the progressive remedy: explicit option → env
 * (`"1"/"true"`, case-insensitive) → disabled. Default OFF by design: pass 2
 * can touch media a USER attached, so it must never run unrequested.
 */
export function resolvePruneUserMedia(options: { pruneUserMedia?: boolean } = {}): boolean {
	if (options.pruneUserMedia !== undefined) return options.pruneUserMedia;
	const raw = process.env[QDIV0_PRUNE_USER_MEDIA_ENV];
	if (raw !== undefined) {
		const normalized = raw.trim().toLowerCase();
		if (normalized === "1" || normalized === "true") return true;
	}
	return false;
}

/** The marker replacing a user-attached image pruned by the opt-in fallback. */
export const WITHOUT_USER_MEDIA_LIMIT_MARKER =
	"[image removed from this earlier user message: the request size limit required pruning the oldest media; the newest user media is kept]";

/**
 * The opt-in progressive remedy (fix 3): replace the OLDEST `image`/`image_url`
 * parts of remaining `user` messages with a marker until the payload fits,
 * walking oldest-first and keeping the newest user media. Pure: never mutates
 * the input; returns the original reference when nothing was pruned or when it
 * already fits. The caller re-measures — this returns the candidate payload.
 */
export function pruneOldestUserMedia(payload: unknown, limitBytes: number): unknown {
	if (!isObject(payload) || !Array.isArray(payload.messages)) return payload;
	const measured = measurePayloadBytes(payload);
	if (measured === null || measured <= limitBytes) return payload;
	let working = payload;
	let workingBytes = measured;
	// Oldest-first walk over user messages carrying image parts.
	const allMessages = (working as { messages: unknown[] }).messages as unknown[];
	const userMessageIndexes: number[] = [];
	for (let i = 0; i < allMessages.length; i++) {
		const message = allMessages[i];
		if (!isObject(message) || (message as { role?: unknown }).role !== "user") continue;
		if (!Array.isArray((message as { content?: unknown }).content)) continue;
		if (((message as { content: unknown[] }).content as unknown[]).some(isImagePart)) userMessageIndexes.push(i);
	}
	for (const index of userMessageIndexes) {
		if (workingBytes <= limitBytes) break;
		const message = (allMessages[index] as { content: unknown[] }) ?? null;
		if (message === null) continue;
		const parts = (message.content as unknown[]).map((part: unknown) => {
			if (!isImagePart(part)) return part as Record<string, unknown>;
			return { type: "text", text: WITHOUT_USER_MEDIA_LIMIT_MARKER };
		});
		const candidateMessages = [...((working as { messages: unknown[] }).messages as unknown[])];
		candidateMessages[index] = { ...(message as Record<string, unknown>), content: parts };
		const candidate = { ...(working as Record<string, unknown>), messages: candidateMessages };
		const candidateBytes = measurePayloadBytes(candidate);
		if (candidateBytes === null) break;
		working = candidate;
		workingBytes = candidateBytes;
	}
	return working;
}

/**
 * Install the size guard on an api. The guard wraps `onPayload` — the hook
 * pi-ai calls with the final request params right before `retryProviderRequest`
 * — so an oversize request never reaches the OpenAI client, never opens a
 * socket, and never enters the retry loop.
 *
 * The caller's own `onPayload` is preserved and chained AFTER the guard: the
 * guard measures what the caller is about to send. An oversize throw skips the
 * caller's hook by design — there is nothing left to send. The measured
 * payload object is passed through UNCHANGED (never re-serialized), so key
 * order and reference identity survive for the rest of the chain.
 *
 * The session id for spill names rides the stream options' own `sessionId`
 * (pi-ai forwards it for cache routing); an explicit option overrides it.
 */
export function withRequestSizeGuard(
	api: ProviderStreams,
	options: { maxBytes?: number; sessionId?: string; spillDir?: string; pruneUserMedia?: boolean } = {},
): ProviderStreams {
	const limitBytes = resolveMaxRequestBytes(options);
	const spillDir = options.spillDir ?? defaultSpillDir();
	const pruneUserMedia = resolvePruneUserMedia(options);
	const guardPayload = <TOptions extends object | undefined>(streamOptions: TOptions, context: unknown): TOptions => {
		const opts = { ...((streamOptions ?? {}) as Record<string, unknown>) };
		const sessionId =
			options.sessionId ??
			(typeof opts.sessionId === "string" && opts.sessionId.length > 0 ? opts.sessionId : undefined);
		const userOnPayload = opts.onPayload;
		opts.onPayload = async (payload: unknown, model: unknown) => {
			let working = payload;
			const measured = measurePayloadBytes(working);
			if (measured !== null && measured > limitBytes) {
				// First remedy BEFORE any spill or terminal throw: prune tool-result
				// media (images the model already received and answered) and
				// re-measure. The smallest `tool` message rides along: the overflow
				// is the media pile, not the text the model reads.
				const pruned = pruneToolResultMedia(working, context);
				if (pruned !== working) working = pruned;
				let workingBytes = measurePayloadBytes(working);
				if (workingBytes !== null && workingBytes <= limitBytes) {
					if (typeof userOnPayload === "function") {
						const next = await (userOnPayload as (p: unknown, m: unknown) => unknown)(working, model);
						return next === undefined ? working : next;
					}
					return working;
				}
				// Opt-in progressive remedy: whether pass 1 changed anything or not, when
				// the payload is still over the limit prune the OLDEST remaining
				// user-media parts (keep the newest). Off unless QDIV0_PRUNE_USER_MEDIA=1
				// or the explicit option — user-attached media is real content.
				if (pruneUserMedia) {
					const prunedUser = pruneOldestUserMedia(working, limitBytes);
					if (prunedUser !== working) {
						working = prunedUser;
						workingBytes = measurePayloadBytes(working);
						if (workingBytes !== null && workingBytes <= limitBytes) {
							if (typeof userOnPayload === "function") {
								const next = await (userOnPayload as (p: unknown, m: unknown) => unknown)(working, model);
								return next === undefined ? working : next;
							}
							return working;
						}
					}
				}
			}
			const measuredFinal = measurePayloadBytes(working);
			if (measuredFinal !== null && measuredFinal > limitBytes) {
				const dominant = findDominantUserText(working, limitBytes);
				const spill = dominant ? spillOversizeUserMessage(dominant.text, sessionId, spillDir) : null;
				throw new RequestSizeLimitError(measuredFinal, limitBytes, spill);
			}
			if (typeof userOnPayload === "function") {
				const next = await (userOnPayload as (p: unknown, m: unknown) => unknown)(working, model);
				return next === undefined ? working : next;
			}
			return working;
		};
		return opts as TOptions;
	};

	return {
		...api,
		stream: (model, context, streamOptions) => api.stream(model, context, guardPayload(streamOptions, context)),
		streamSimple: (model, context, streamOptions) =>
			api.streamSimple(model, context, guardPayload(streamOptions, context)),
	};
}
