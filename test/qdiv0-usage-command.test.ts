import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { activateQdiv0ProfileForTest, deactivateQdiv0ProfileForTest } from "./profile-scope.ts";
import {
	CREDITS_TIMEOUT_MS,
	buildCreditsMessage,
	buildStaticMessage,
	fetchUsageReport,
	formatUsageError,
	rollingWindow,
	registerQdiv0UsageCommand,
	type CreditsReport,
} from "../src/usage.ts";

// The core's attribution read throws without an active profile (1.12.2);
// `fetchUsageReport` attaches the X-Pi-Provider header per request.
beforeAll(activateQdiv0ProfileForTest);
afterAll(deactivateQdiv0ProfileForTest);

// ── Harness ───────────────────────────────────────────────────────────────

function fakePi() {
	const recorded: Array<{
		name: string;
		handler: (args: string, ctx: unknown) => Promise<void>;
	}> = [];
	const pi = {
		registerCommand: (name: string, definition: { handler: (args: string, ctx: unknown) => Promise<void> }) => {
			recorded.push({ name, handler: definition.handler });
		},
	} as never;
	return { pi, recorded };
}

function fakeCtx(apiKey?: string) {
	const notifications: Array<{ message: string; level: string }> = [];
	const ctx = {
		ui: {
			notify: (message: string, level: string) => {
				notifications.push({ message, level });
			},
		},
		modelRegistry: {
			getApiKeyForProvider: async (_provider: string) => apiKey,
		},
	};
	return { ctx, notifications };
}

/** Scoped QDIV0_API_KEY so an ambient key can never leak into a test. */
function envScope() {
	const saved = process.env.QDIV0_API_KEY;
	return {
		set(value: string) {
			process.env.QDIV0_API_KEY = value;
		},
		restore() {
			if (saved === undefined) delete process.env.QDIV0_API_KEY;
			else process.env.QDIV0_API_KEY = saved;
		},
	};
}

afterEach(() => {
	delete process.env.QDIV0_API_KEY;
});

interface CapturedRequest {
	url: string;
	headers: Record<string, string>;
}

function recordingFetch(response: Response | (() => Promise<Response>), captured: CapturedRequest[]): typeof fetch {
	return (async (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
		captured.push({
			url: typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
			headers: Object.fromEntries(
				Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]),
			),
		});
		return typeof response === "function" ? response() : response;
	}) as unknown as typeof fetch;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", ...headers },
	});
}

/**
 * Credits report fixture with the measured shape (2026-12-09): zero-cost
 * `unlimited:*` rows, a priced `subscription:*` row with cached/input/output
 * rates and a region, an audio row and a per-execution decision row.
 */
function creditsFixture(): CreditsReport {
	return {
		allowance: 15000,
		unit: "ai_credits",
		available: 14900.181,
		reserved: 0,
		period_start: "2026-12-09T15:06:25Z",
		period_end: "2027-01-09T15:06:25Z",
		active: true,
		models: [
			{ model: "unlimited:fusion", name: "Fusion" },
			{ model: "unlimited:z.ai/glm-5.3-flash", name: "GLM-5.3-Flash" },
			{
				model: "subscription:z.ai/glm-5.3",
				name: "GLM-5.3",
				region: "EU",
				cached_input_per_million: 0.2,
				input_per_million: 1.2,
				output_per_million: 4.5,
			},
			{
				model: "public:openai/whisper-large-v3-turbo",
				name: "Whisper Large v3 Turbo",
				audio_per_hour: 0.006,
			},
			{
				model: "subscription:cloudflare/clef-flash",
				name: "Clef Flash",
				execution_priced: true,
			},
		],
	};
}

// ── Registration + static fallback ────────────────────────────────────────

describe("/qdiv0-usage command", () => {
	test("registers under the qdiv0-usage name", () => {
		const { pi, recorded } = fakePi();
		registerQdiv0UsageCommand(pi);
		expect(recorded.length).toBe(1);
		expect(recorded[0]!.name).toBe("qdiv0-usage");
	});

	test("static mode: points at the credential paths when no API key resolves", async () => {
		const { pi, recorded } = fakePi();
		const { ctx, notifications } = fakeCtx(undefined);
		registerQdiv0UsageCommand(pi);
		await recorded[0]!.handler("", ctx);

		expect(notifications.length).toBe(1);
		expect(notifications[0]!.level).toBe("info");
		expect(notifications[0]!.message).toContain("QDivZero AI Credits");
		expect(notifications[0]!.message).toContain("QDIV0_API_KEY");
		expect(notifications[0]!.message).toContain("/login qdiv0");
		expect(notifications[0]!.message).toContain("billing/subscriptions/credits");
	});

	test("unknown arguments warn with the usage line and never fetch", async () => {
		const captured: CapturedRequest[] = [];
		const { pi, recorded } = fakePi();
		const { ctx, notifications } = fakeCtx("sk-test");
		registerQdiv0UsageCommand(pi, {
			fetchImpl: recordingFetch(jsonResponse(creditsFixture()), captured),
		});
		await recorded[0]!.handler("yesterday", ctx);

		expect(captured.length).toBe(0);
		expect(notifications[0]!.level).toBe("warning");
		expect(notifications[0]!.message).toContain("Usage: /qdiv0-usage");
	});

	test("`help` prints the usage line without fetching", async () => {
		const captured: CapturedRequest[] = [];
		const { pi, recorded } = fakePi();
		const { ctx, notifications } = fakeCtx("sk-test");
		registerQdiv0UsageCommand(pi, {
			fetchImpl: recordingFetch(jsonResponse(creditsFixture()), captured),
		});
		await recorded[0]!.handler("--help", ctx);

		expect(captured.length).toBe(0);
		expect(notifications[0]!.level).toBe("info");
		expect(notifications[0]!.message).toContain("Usage: /qdiv0-usage");
	});
});

// ── Credits endpoint client ───────────────────────────────────────────────

describe("/qdiv0-usage against GET /v1/billing/subscriptions/credits", () => {
	test("calls the credits endpoint with the stored credential", async () => {
		const captured: CapturedRequest[] = [];
		const { pi, recorded } = fakePi();
		const { ctx, notifications } = fakeCtx("sk-registry");
		const env = envScope();
		env.set("sk-env");
		registerQdiv0UsageCommand(pi, {
			fetchImpl: recordingFetch(jsonResponse(creditsFixture()), captured),
		});
		await recorded[0]!.handler("", ctx);
		env.restore();

		expect(captured.length).toBe(1);
		const [request] = captured;
		expect(request!.url).toBe("https://api.qdiv0.com/v1/billing/subscriptions/credits");
		expect(request!.headers.authorization).toBe("Bearer sk-registry");

		const result = notifications.at(-1)!;
		expect(result.level).toBe("info");
		expect(result.message).toContain("💳 QDivZero AI Credits");
		// Pool line: available / allowance.
		expect(result.message).toContain("14,900.181 available");
		expect(result.message).toContain("15,000");
		// Period line.
		expect(result.message).toContain("2026-12-09 → 2027-01-09 UTC");
		// Unlimited rows: 0 credits, membership fair use.
		expect(result.message).toContain("⚡ Unlimited models — 0 credits (membership fair use)");
		expect(result.message).toContain("Fusion");
		expect(result.message).toContain("GLM-5.3-Flash");
		// Priced rows: rates per unit.
		expect(result.message).toContain("💰 Other models — AI credits per unit");
		expect(result.message).toContain("GLM-5.3 (EU) · 0.2 cached / 1.2 in / 4.5 out (per 1M tokens)");
		expect(result.message).toContain("Whisper Large v3 Turbo · 0.006 cr / audio hour");
		expect(result.message).toContain("Clef Flash · priced per execution");
		expect(result.message).toContain("💡 Source: GET /v1/billing/subscriptions/credits");
	});

	test("falls back to QDIV0_API_KEY when the registry has no credential", async () => {
		const captured: CapturedRequest[] = [];
		const { pi, recorded } = fakePi();
		const { ctx, notifications } = fakeCtx(undefined);
		const env = envScope();
		env.set("sk-env");
		registerQdiv0UsageCommand(pi, {
			fetchImpl: recordingFetch(jsonResponse(creditsFixture()), captured),
		});
		await recorded[0]!.handler("", ctx);
		env.restore();

		expect(captured[0]!.headers.authorization).toBe("Bearer sk-env");
		expect(notifications.at(-1)!.message).toContain("💳 QDivZero AI Credits");
	});

	test("an inactive subscription is flagged", async () => {
		const report = { ...creditsFixture(), active: false };
		const message = buildCreditsMessage(report);
		expect(message).toContain("⚠️ inactive");
	});

	test("a payload without an allowance is an error, never a crash", async () => {
		const result = await fetchUsageReport({
			apiKey: "sk-test",
			fetchImpl: recordingFetch(jsonResponse({ hello: "world" }), []),
		});
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.error.detail).toContain("allowance");
	});

	test("the timeout constant bounds the request", () => {
		expect(CREDITS_TIMEOUT_MS).toBe(10_000);
	});
});

// ── Error mapping ─────────────────────────────────────────────────────────

describe("/qdiv0-usage error reporting", () => {
	const run = async (response: Response | (() => Promise<Response>)) => {
		const { pi, recorded } = fakePi();
		const { ctx, notifications } = fakeCtx("sk-test");
		registerQdiv0UsageCommand(pi, { fetchImpl: recordingFetch(response, []) });
		await recorded[0]!.handler("", ctx);
		return notifications.at(-1)!;
	};

	test("401 points at the pi login flow", async () => {
		const result = await run(jsonResponse({ error: { message: "Invalid API key" } }, 401));
		expect(result.level).toBe("warning");
		expect(result.message).toContain("401");
		expect(result.message).toContain("/login qdiv0");
		expect(result.message).toContain("Invalid API key");
	});

	test("404 explains the missing billing identity", async () => {
		const result = await run(jsonResponse({ error: { message: "No billing identity" } }, 404));
		expect(result.level).toBe("warning");
		expect(result.message).toContain("404");
		expect(result.message).toContain("billing identity");
	});

	test("429 surfaces Retry-After", async () => {
		const result = await run(
			jsonResponse({ error: { message: "Rate limit exceeded" } }, 429, {
				"retry-after": "7",
			}),
		);
		expect(result.level).toBe("warning");
		expect(result.message).toContain("429");
		expect(result.message).toContain("7");
	});

	test("5xx reports a server-side failure", async () => {
		const result = await run(jsonResponse({ error: { message: "boom" } }, 503));
		expect(result.level).toBe("warning");
		expect(result.message).toContain("503");
	});

	test("transport failures never throw", async () => {
		const result = await run(() => Promise.reject(new Error("connection reset")));
		expect(result.level).toBe("warning");
		expect(result.message).toContain("connection reset");
	});

	test("a non-JSON error body degrades to the status alone", async () => {
		const result = await run(new Response("<html>edge error</html>", { status: 524 }));
		expect(result.level).toBe("warning");
		expect(result.message).toContain("524");
	});
});

// ── Window helper (kept for /qdiv0-debug) ─────────────────────────────────

describe("rolling window helper", () => {
	test("rolling windows end today and span exactly N days", () => {
		const window = rollingWindow(7, new Date("2026-03-15T10:00:00Z"));
		expect(window.start).toBe("2026-03-09");
		expect(window.end).toBe("2026-03-15");
		expect(window.days).toBe(7);
	});

	test("the window is clamped to 1–90 days", () => {
		expect(rollingWindow(90).days).toBe(90);
		expect(rollingWindow(120).days).toBe(90);
		expect(rollingWindow(0).days).toBe(1);
		expect(rollingWindow(-5).days).toBe(1);
	});
});

// ── Regression guard: no CLI session dependency ───────────────────────────

describe("qdiv0-usage auth source", () => {
	test("the command reads the credits endpoint on the provider's own base URL", () => {
		// Comments may mention history; executable code may not touch the CLI's
		// dashboard session file.
		const source = readFileSync(new URL("../src/usage.ts", import.meta.url), "utf8")
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/^\s*\/\/.*$/gm, "");
		expect(source).not.toContain("session.json");
		expect(source).not.toContain("/v1/usage");
		expect(source).toContain("billing/subscriptions/credits");
	});
});
