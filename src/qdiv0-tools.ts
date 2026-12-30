/**
 * QDivZero native multimodal tools — runtime core for the tools registered in
 * src/qdiv0-tool-defs.ts via `pi.registerTool()` — native tools work on
 * every host, including PI WEB, where MCP servers never connect.
 *
 * Endpoints (https://qdiv0.com/es/api-reference/ and the 2026-12-12 launch
 * post https://qdiv0.com/es/blog/nuevos-modelos-ia-pdf-busqueda-web/):
 *   - POST /v1/images/generations — H3 Image, text-to-image (OpenAI-compatible)
 *   - POST /v1/images/edits      — H3 Image, image-to-image (multipart)
 *   - POST /v1/videos            — H3 Lite, clip jobs (480p/768p, 4–15 s),
 *                                  optionally asynchronous
 *   - POST /v1/chat/completions  — document attachment as a `file` content
 *                                  part (`file.filename` + raw base64
 *                                  `file.file_data`), up
 *                                  to 10 files / 50 MiB decoded per request;
 *                                  the gateway extracts text and tables to
 *                                  Markdown with a joint 4 MiB cap that counts
 *                                  inside the context window
 *
 * These endpoints bill AI Credits per image area, per video second and per
 * input token respectively (https://qdiv0.com/es/pricing/, 2026-12-12) — every
 * tool is therefore an explicit user-asked spend, never wired into a default
 * path. Request/response field shapes beyond the documented examples are
 * pending the live probe (see the upstream tools request issue); the parsers
 * here accept both the OpenAI-shaped `data: [{ b64_json | url }]` response and
 * a bare `data`/`b64_json`/`url` field, and fail with the server's status and
 * bounded body rather than guessing.
 *
 * Environment (read live on every call):
 *   QDIV0_API_KEY   — the only credential the tools accept
 *                     (src/api-key.ts resolution: stored credential → env)
 *   QDIV0_BASE_URL  — default https://api.qdiv0.com/v1, plain http only for a
 *                     loopback host
 *   QDIV0_TIMEOUT_MS   — per-request timeout, default 300000 (video jobs)
 *   QDIV0_OUTPUT_DIR   — default ~/qdiv0-output
 */

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, isAbsolute, join, resolve, sep } from "node:path";
import { resolveQdiv0ApiKey, resolveStoredQdiv0ApiKey, QDIV0_API_KEY_ENV } from "./api-key.ts";
import { PROVIDERS } from "./providers.ts";

/** Default inference base (matches the provider registry). */
export const QDIV0_DEFAULT_BASE_URL = "https://api.qdiv0.com/v1";
/** Per-request timeout, default 300000 ms (video generation runs long). */
export const DEFAULT_TIMEOUT_MS = 300_000;
/** Ceiling for any remote text that reaches the conversation. */
export const MAX_REMOTE_TEXT_BYTES = 8 * 1024;
/** Key that must exist locally per tool call, with the error the user sees. */
const KEY_MISSING_ERROR =
	"QDivZero tool failed: no API key — set QDIV0_API_KEY or run /model login for the qdiv0 provider";

// ── environment ────────────────────────────────────────────────────────────

/** The validated base URL: env override, plain http only for loopback. */
export function qdiv0BaseUrl(): string {
	const raw = (process.env.QDIV0_BASE_URL ?? "").trim() || QDIV0_DEFAULT_BASE_URL;
	if (raw.startsWith("https://")) return raw.replace(/\/+$/, "");
	try {
		const url = new URL(raw);
		const loopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
		if (url.protocol === "http:" && loopback) return raw.replace(/\/+$/, "");
	} catch {
		// fall through
	}
	throw new Error(`QDivZero tool failed: invalid QDIV0_BASE_URL "${raw}" — an https URL is required outside loopback`);
}

function timeoutMs(): number {
	const parsed = Number.parseInt(process.env.QDIV0_TIMEOUT_MS ?? "", 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

/** The output directory (created on demand for the session's lifetime). */
export function qdiv0OutputDir(): string {
	const raw = (process.env.QDIV0_OUTPUT_DIR ?? "").trim() || join(homedir(), "qdiv0-output");
	return resolve(raw);
}

/** Resolve the API key: env wins, then pi's stored qdiv0 credential. */
export function qdiv0ApiKey(): string | undefined {
	return process.env[QDIV0_API_KEY_ENV]?.trim() || resolveStoredQdiv0ApiKey() || undefined;
}

// ── request core ───────────────────────────────────────────────────────────

export interface JsonRequest {
	/** Path after the base URL, e.g. "/images/generations". */
	path: string;
	method?: "POST" | "GET";
	body?: unknown;
	/** Multipart form when set (images/edits); body is ignored. */
	form?: FormData;
	signal?: AbortSignal;
}

/**
 * One authenticated JSON request. Returns the parsed payload on 2xx;
 * anything else throws with the status and a bounded body excerpt — the
 * server's own error text is the only diagnosis worth shipping, never a guess.
 */
export async function qdiv0Json(request: JsonRequest): Promise<unknown> {
	const apiKey = qdiv0ApiKey();
	if (!apiKey) throw new Error(KEY_MISSING_ERROR);
	const base = qdiv0BaseUrl();
	const headers: Record<string, string> = {
		Authorization: `Bearer ${apiKey}`,
		Accept: "application/json",
	};
	let payload: FormData | string | undefined;
	if (request.form) {
		payload = request.form;
	} else if (request.body !== undefined) {
		headers["Content-Type"] = "application/json";
		payload = JSON.stringify(request.body);
	}
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs());
	const onAbort = () => controller.abort();
	request.signal?.addEventListener("abort", onAbort, { once: true });
	try {
		const response = await fetch(`${base}${request.path}`, {
			method: request.method ?? "POST",
			headers,
			signal: controller.signal,
			...(payload !== undefined ? { body: payload } : {}),
		});
		const text = await response.text();
		if (!response.ok) {
			throw new Error(
				`QDivZero tool failed: HTTP ${response.status} ${response.statusText} — ${text.slice(0, 400) || "(empty body)"}`,
			);
		}
		try {
			return JSON.parse(text) as unknown;
		} catch {
			throw new Error(`QDivZero tool failed: HTTP 200 with a non-JSON body — ${text.slice(0, 200)}`);
		}
	} finally {
		clearTimeout(timer);
		request.signal?.removeEventListener("abort", onAbort);
	}
}

/**
 * One authenticated request that answers BYTES (the measured `/v1/videos`
 * response: content-type video/mp4, no JSON envelope). Returns the raw body;
 * non-2xx responses keep the JSON/bounded-text error path of `qdiv0Json`.
 */
export async function qdiv0Bytes(request: Omit<JsonRequest, "form">): Promise<Uint8Array> {
	const apiKey = qdiv0ApiKey();
	if (!apiKey) throw new Error(KEY_MISSING_ERROR);
	const base = qdiv0BaseUrl();
	const headers: Record<string, string> = {
		Authorization: `Bearer ${apiKey}`,
		Accept: "*/*",
	};
	let payload: string | undefined;
	if (request.body !== undefined) {
		headers["Content-Type"] = "application/json";
		payload = JSON.stringify(request.body);
	}
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs());
	const onAbort = () => controller.abort();
	request.signal?.addEventListener("abort", onAbort, { once: true });
	try {
		const response = await fetch(`${base}${request.path}`, {
			method: request.method ?? "POST",
			headers,
			signal: controller.signal,
			...(payload !== undefined ? { body: payload } : {}),
		});
		if (!response.ok) {
			const text = await response.text();
			throw new Error(
				`QDivZero tool failed: HTTP ${response.status} ${response.statusText} — ${text.slice(0, 400) || "(empty body)"}`,
			);
		}
		return new Uint8Array(await response.arrayBuffer());
	} finally {
		clearTimeout(timer);
		request.signal?.removeEventListener("abort", onAbort);
	}
}

// ── output writing ─────────────────────────────────────────────────────────

/** Cap any text bound for the conversation (the tool text cap rule). */
export function capText(text: string): string {
	return Buffer.byteLength(text) <= MAX_REMOTE_TEXT_BYTES
		? text
		: `${Buffer.from(text).subarray(0, MAX_REMOTE_TEXT_BYTES).toString("utf8")}… [truncated at ${MAX_REMOTE_TEXT_BYTES} bytes]`;
}

/** Collision-safe binary write under QDIV0_OUTPUT_DIR; returns path and size. */
export function writeOutputBytes(prefix: string, ext: string, bytes: Uint8Array): { path: string; bytes: number } {
	const dir = qdiv0OutputDir();
	mkdirSync(dir, { recursive: true });
	const name = `${prefix}-${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}.${ext}`;
	const path = join(dir, name);
	// wx: never overwrite; a hash collision gets a -1 suffix instead.
	let final = path;
	for (let i = 1; statSyncSafe(final); i++)
		final = join(dir, `${prefix}-${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}-${i}.${ext}`);
	writeFileSync(final, bytes, { flag: "wx", mode: 0o640 });
	return { path: final, bytes: bytes.byteLength };
}

function statSyncSafe(path: string): boolean {
	try {
		statSync(path);
		return true;
	} catch {
		return false;
	}
}

/** Read a local file for edit/attach, refusing anything outside the workspace. */
export function readLocalFile(path: string, maxBytes: number): Uint8Array {
	const resolved = resolve(path);
	// Compare real paths: on macOS /tmp and TMPDIR are symlinks under /private,
	// so the lexical path can differ from process.cwd()'s real path even for a
	// file inside the workspace. Real paths also refuse symlink escapes.
	const workingDir = realpathSync(process.cwd());
	let realResolved = resolved;
	try {
		realResolved = realpathSync(resolved);
	} catch {
		// A missing file keeps the lexical path; statSync below reports it.
	}
	if (!isAbsolute(path) || (realResolved !== workingDir && !realResolved.startsWith(workingDir + sep))) {
		throw new Error(`QDivZero tool failed: "${path}" must be an absolute path inside the session working directory`);
	}
	const stat = statSync(realResolved);
	if (!stat.isFile()) throw new Error(`QDivZero tool failed: "${path}" is not a regular file`);
	if (stat.size > maxBytes)
		throw new Error(`QDivZero tool failed: "${path}" is ${stat.size} bytes, above the ${maxBytes} limit`);
	return new Uint8Array(readFileSync(realResolved));
}

// ── response parsing ─────────────────────────────────────────────────────
//
// MEASURED 2026-12-12 against the live gateway (probe scripts in
// /tmp/qdiv0-probe-1212): both image endpoints answer OpenAI-shaped
// `{ data: [{ b64_json }] }` (JPEG bytes even for a .png-named request); the
// video endpoint answers the MP4 BYTES directly (content-type: video/mp4, no
// JSON envelope, no job id — the async-polling path stays as a fallback for a
// gateway change). Measured credit spend at 746,496 px (864×864): generation
// 22.275, edit 74.746 — above the pricing page's tier rates (20.047 / 24.417)
// — and a 4 s 480p clip costs 63.889 (≈ 15.97 credits/s vs the documented
// 11.5). Clef 2 measured ≈ 246.6 credits per Mtok of input (0.036 credits for
// a 146-token decision), above the page's 220.8. Validation 400s bill 0.

export interface ImageResult {
	prefix: string;
	payload: unknown;
}

/** Extract the first image bytes from an images/generations|edits payload. */
export function firstImageFrom(
	payload: unknown,
): { bytes: Uint8Array; mimeType: string; remoteUrl?: string } | undefined {
	const record = payload as Record<string, unknown> | undefined;
	const data = Array.isArray(record?.data) ? (record.data as unknown[]) : undefined;
	const first = data?.[0] as Record<string, unknown> | undefined;
	const b64 = first?.b64_json ?? record?.b64_json;
	if (typeof b64 === "string" && b64.length > 0) {
		return {
			bytes: new Uint8Array(Buffer.from(b64, "base64")),
			mimeType: "image/png",
		};
	}
	const url = first?.url ?? record?.url;
	if (typeof url === "string" && url.length > 0) {
		return {
			bytes: undefined as never,
			mimeType: "image/png",
			remoteUrl: url,
		} as never;
	}
	return undefined;
}

/** Download a returned remote image URL (the docs example stores a JPEG). */
export async function fetchImageBytes(url: string, signal?: AbortSignal): Promise<Uint8Array> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs());
	const onAbort = () => controller.abort();
	signal?.addEventListener("abort", onAbort, { once: true });
	try {
		const response = await fetch(url, { signal: controller.signal });
		if (!response.ok) throw new Error(`QDivZero tool failed: image download HTTP ${response.status}`);
		return new Uint8Array(await response.arrayBuffer());
	} finally {
		clearTimeout(timer);
		signal?.removeEventListener("abort", onAbort);
	}
}

/** Narrow the provider list to the single QDivZero endpoint this package serves. */
export function defaultProviderBaseUrl(): string {
	return PROVIDERS[0]?.baseUrl ?? QDIV0_DEFAULT_BASE_URL;
}

export { resolveQdiv0ApiKey };
