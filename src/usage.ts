/**
 * `/qdiv0-usage` — slash command: QDivZero AI Credits allowance and rates.
 *
 * Data source: `GET /v1/billing/subscriptions/credits` on the provider's base
 * URL (https://api.qdiv0.com/v1), authenticated with the same API key used for
 * chat (`Authorization: Bearer`) — pi's stored credential (`/login qdiv0`) or
 * `QDIV0_API_KEY`. Verified live 2026-12-09: the endpoint answers the key with
 * the membership's credit pool (`allowance`, `available`, `reserved`,
 * `period_start`/`period_end`, `active`) and one row per model the membership
 * can use:
 *
 * - `unlimited:*` rows carry `input_per_million: 0, output_per_million: 0` —
 *   the catalog's models bill no credits (membership fair use);
 * - `subscription:*` rows carry per-Mtok AI-credit rates (`cached_input_per_
 *   million`, `input_per_million`, `output_per_million`, and `audio_per_hour`
 *   for the transcription models), plus an optional `region` and, for the
 *   decision model, `execution_priced`.
 *
 * QDivZero has no `/v1/usage` consumption endpoint (measured 2026-12-09: every
 * candidate path answers 404) — this command reports the pool and the price
 * sheet, not per-day token totals.
 */

import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import {
	PROVIDER_ATTRIBUTION_HEADER,
	providerAttributionEnabled,
	providerAttributionHeaderValue,
} from "pi-provider-core";
import { QDIV0_API_KEY_ENV, resolveQdiv0ApiKey, tryResolveQdiv0ApiKeyViaRegistry } from "./api-key.ts";
import { QDIV0_PROVIDER } from "./providers.ts";

// ── GET /v1/billing/subscriptions/credits types (measured 2026-12-09) ─────

export interface CreditsModelRow {
	model: string;
	name?: string;
	/** Billing region tag the endpoint reports for subscription models (e.g. "EU", "US"). */
	region?: string;
	/** AI credits per 1M cached input tokens, when the model prices them. */
	cached_input_per_million?: number;
	input_per_million?: number;
	output_per_million?: number;
	/** AI credits per hour of audio, on the transcription models. */
	audio_per_hour?: number;
	/** Present on the decision model: billed per execution. */
	execution_priced?: boolean;
}

export interface CreditsReport {
	/** Credits included in the membership for the period. */
	allowance: number;
	/** Credit unit label the endpoint reports ("ai_credits"). */
	unit?: string;
	/** Credits still available this period. */
	available: number;
	/** Credits reserved by in-flight work. */
	reserved: number;
	/** Period start (ISO 8601 UTC). */
	period_start: string;
	/** Period end (ISO 8601 UTC), when the allowance renews. */
	period_end: string;
	/** `false` while the subscription is not active. */
	active?: boolean;
	/** One row per model the membership can use. */
	models: CreditsModelRow[];
}

export interface UsageFetchError {
	/** HTTP status when the endpoint answered with an error. */
	status?: number;
	/** `Retry-After` seconds, present on 429. */
	retryAfterSeconds?: number;
	/** Endpoint or transport detail (error message / provider message). */
	detail?: string;
}

export type FetchUsageResult = { ok: true; report: CreditsReport } | { ok: false; error: UsageFetchError };

export const CREDITS_TIMEOUT_MS = 10_000;

const USAGE_LINE = "Usage: /qdiv0-usage — AI Credits allowance, period and per-model rates. /qdiv0-usage help";

// ── Time helpers ──────────────────────────────────────────────────────────

/**
 * Rolling window of `days` inclusive days ending today (UTC), clamped to 1–90.
 * Kept for the `/qdiv0-debug` window machinery; the credits endpoint has no
 * window parameter of its own.
 */
export interface UsageWindow {
	/** Inclusive start, `YYYY-MM-DD` UTC. */
	start: string;
	/** Inclusive end, `YYYY-MM-DD` UTC. */
	end: string;
	/** Inclusive day count. */
	days: number;
}

function isoDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

function daysBetween(start: string, end: string): number {
	const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
	return Math.round(ms / 86_400_000) + 1;
}

export function rollingWindow(days: number, now = new Date()): UsageWindow {
	const span = Math.min(Math.max(Math.trunc(days), 1), 90);
	const start = isoDate(new Date(now.getTime() - (span - 1) * 86_400_000));
	const end = isoDate(now);
	return { start, end, days: daysBetween(start, end) };
}

// ── Formatting helpers ────────────────────────────────────────────────────

/** Format a credit value — integer or one decimal, thousands-separated. */
function formatCredits(value: number): string {
	if (Number.isInteger(value)) return value.toLocaleString("en-US");
	return value.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

/** Credits progress bar: fills based on percentage, width N. */
function creditsBar(pct: number, width = 20): string {
	const clamped = Math.min(Math.max(pct, 0), 100);
	const filled = Math.round((clamped / 100) * width);
	const empty = width - filled;
	return `[${"█".repeat(filled)}${"░".repeat(empty)}]`;
}

/** True for the catalog's zero-cost unlimited rows. */
function isUnlimitedRow(row: CreditsModelRow): boolean {
	return row.model.startsWith("unlimited:") && !row.audio_per_hour && !row.execution_priced;
}

/** One subscription rate row: "Name (region) · cached c / in i / out o". */
function rateRow(row: CreditsModelRow): string {
	const label = row.name ?? row.model;
	const region = row.region ? ` (${row.region})` : "";
	if (row.audio_per_hour !== undefined)
		return `  ${label}${region} · ${formatCredits(row.audio_per_hour)} cr / audio hour`;
	if (row.execution_priced) return `  ${label}${region} · priced per execution`;
	const cached =
		row.cached_input_per_million !== undefined ? `${formatCredits(row.cached_input_per_million)} cached` : "";
	const input = `${formatCredits(row.input_per_million ?? 0)} in`;
	const output = `${formatCredits(row.output_per_million ?? 0)} out`;
	const parts = [cached, input, output].filter(Boolean);
	return `  ${label}${region} · ${parts.join(" / ")} (per 1M tokens)`;
}

/** Render the credits report. */
export function buildCreditsMessage(report: CreditsReport): string {
	const lines: string[] = [];
	const used = Math.max(report.allowance - report.available, 0);
	const pct = report.allowance > 0 ? (used / report.allowance) * 100 : 0;

	lines.push("💳 QDivZero AI Credits");
	lines.push(
		`  ${creditsBar(pct)} ${pct.toFixed(1)}% used · ${formatCredits(report.available)} available / ` +
			`${formatCredits(report.allowance)}${report.reserved > 0 ? ` (reserved ${formatCredits(report.reserved)})` : ""}`,
	);
	const periodEnd = report.period_end ? report.period_end.slice(0, 10) : "?";
	lines.push(
		`  Period: ${report.period_start.slice(0, 10)} → ${periodEnd} UTC${report.active === false ? " · ⚠️ inactive" : ""}`,
	);

	const unlimited = (report.models ?? []).filter(isUnlimitedRow);
	const priced = (report.models ?? []).filter((row) => !isUnlimitedRow(row));

	if (unlimited.length > 0) {
		lines.push("");
		lines.push("⚡ Unlimited models — 0 credits (membership fair use)");
		for (const row of unlimited) lines.push(`  ${row.name ?? row.model}`);
	}

	if (priced.length > 0) {
		lines.push("");
		lines.push("💰 Other models — AI credits per unit");
		for (const row of priced) lines.push(rateRow(row));
	}

	lines.push("");
	lines.push("💡 Source: GET /v1/billing/subscriptions/credits");
	return lines.join("\n");
}

/** Static guidance — shown when no API key resolves. */
export function buildStaticMessage(): string {
	return [
		"📊 QDivZero AI Credits",
		"",
		`💡 Set ${QDIV0_API_KEY_ENV} or run \`/login qdiv0\` to see your allowance`,
		"(GET /v1/billing/subscriptions/credits).",
	].join("\n");
}

/** Map an endpoint/transport failure to an actionable message. */
export function formatUsageError(error: UsageFetchError): string {
	const { status, retryAfterSeconds, detail } = error;
	const suffix = detail ? ` (${detail})` : "";
	if (status === 401)
		return `QDivZero rejected the API key (401). Run /login qdiv0 or set ${QDIV0_API_KEY_ENV} to a valid key${suffix}.`;
	if (status === 404) return `QDivZero has no billing identity for this key (404)${suffix}.`;
	if (status === 429) {
		const wait = retryAfterSeconds === undefined ? "a few" : String(retryAfterSeconds);
		return `Rate limited (429): retry in ${wait}s${suffix}.`;
	}
	if (status !== undefined && status >= 500)
		return `QDivZero billing endpoint is failing (HTTP ${status})${suffix}. Try again shortly.`;
	return `Could not fetch QDivZero credits${suffix}.`;
}

// ── Endpoint client ───────────────────────────────────────────────────────

export interface FetchUsageOptions {
	apiKey: string;
	/** Provider base URL; defaults to the QDivZero provider's. */
	baseUrl?: string;
	fetchImpl?: typeof fetch;
	timeoutMs?: number;
}

/**
 * `GET <baseUrl>/billing/subscriptions/credits` with Bearer auth. Never throws
 * — failures come back as `{ ok: false, error }`.
 */
export async function fetchUsageReport(options: FetchUsageOptions): Promise<FetchUsageResult> {
	const { apiKey, baseUrl = QDIV0_PROVIDER.baseUrl, fetchImpl = fetch, timeoutMs = CREDITS_TIMEOUT_MS } = options;
	const url = `${baseUrl.replace(/\/+$/, "")}/billing/subscriptions/credits`;

	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);
	const attribution = providerAttributionEnabled() ? providerAttributionHeaderValue() : undefined;
	try {
		const response = await fetchImpl(url, {
			method: "GET",
			headers: {
				Authorization: `Bearer ${apiKey}`,
				Accept: "application/json",
				...(attribution ? { [PROVIDER_ATTRIBUTION_HEADER]: attribution } : {}),
			},
			cache: "no-store",
			signal: controller.signal,
		});
		if (!response.ok) {
			const retryAfter = Number(response.headers.get("retry-after"));
			let detail: string | undefined;
			try {
				const body = (await response.json()) as {
					error?: { message?: string };
					message?: string;
				};
				detail = body?.error?.message ?? body?.message;
			} catch {
				// Non-JSON error body (proxy/edge page) — status alone is enough.
			}
			return {
				ok: false,
				error: {
					status: response.status,
					...(Number.isFinite(retryAfter) && retryAfter > 0 ? { retryAfterSeconds: retryAfter } : {}),
					...(detail ? { detail } : {}),
				},
			};
		}
		const report = (await response.json()) as CreditsReport;
		if (!report || typeof report !== "object" || typeof report.allowance !== "number") {
			return {
				ok: false,
				error: {
					detail: "unexpected payload from /billing/subscriptions/credits (no allowance)",
				},
			};
		}
		return { ok: true, report };
	} catch (error) {
		return {
			ok: false,
			error: { detail: error instanceof Error ? error.message : String(error) },
		};
	} finally {
		clearTimeout(timeout);
	}
}

// ── Command registration ──────────────────────────────────────────────────

export interface Qdiv0UsageCommandOptions {
	/** Injected transport (tests); defaults to the global fetch. */
	fetchImpl?: typeof fetch;
	/** Injected API-key resolution (tests); defaults to pi's registry + env. */
	resolveApiKey?: (ctx: ExtensionCommandContext) => Promise<string | undefined>;
}

export function registerQdiv0UsageCommand(pi: ExtensionAPI, options: Qdiv0UsageCommandOptions = {}): void {
	if (typeof pi.registerCommand !== "function") return;

	const resolveApiKey =
		options.resolveApiKey ??
		(async (ctx: ExtensionCommandContext): Promise<string | undefined> => {
			const registryKey = await tryResolveQdiv0ApiKeyViaRegistry(ctx.modelRegistry);
			return resolveQdiv0ApiKey(registryKey);
		});

	pi.registerCommand("qdiv0-usage", {
		description:
			"Show QDivZero AI Credits allowance, period and per-model rates (GET /v1/billing/subscriptions/credits)",
		getArgumentCompletions: (argumentPrefix: string) => {
			const prefix = argumentPrefix.trim().toLowerCase();
			const items = [{ value: "help", label: "help", description: "Show the usage line" }];
			const filtered = items.filter((item) => item.value.startsWith(prefix));
			return filtered.length > 0 ? filtered : null;
		},
		handler: async (args: string, ctx: ExtensionCommandContext) => {
			const tokens = args.trim().split(/\s+/).filter(Boolean);
			if (tokens.length === 1 && ["help", "-h", "--help"].includes(tokens[0]!.toLowerCase())) {
				ctx.ui.notify(USAGE_LINE, "info");
				return;
			}
			if (tokens.length > 1 || (tokens.length === 1 && !["help", "-h", "--help"].includes(tokens[0]!.toLowerCase()))) {
				ctx.ui.notify(`Unknown argument "${args.trim()}". ${USAGE_LINE}`, "warning");
				return;
			}

			const apiKey = await resolveApiKey(ctx);
			if (!apiKey) {
				ctx.ui.notify(buildStaticMessage(), "info");
				return;
			}

			const result = await fetchUsageReport({
				apiKey,
				...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
			});
			ctx.ui.notify(
				result.ok ? buildCreditsMessage(result.report) : formatUsageError(result.error),
				result.ok ? "info" : "warning",
			);
		},
	});
}
