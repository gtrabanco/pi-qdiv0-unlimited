/**
 * `pi-qdiv0-config.json` — the file-based configuration vocabulary (issue:
 * decision router). Pins the parse/resolve contract: unknown fields and
 * wrong-typed values fall back per-field, the search order is workspace-up
 * then agent dir, and a missing or unparsable file silently yields defaults.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { activateQdiv0ProfileForTest, deactivateQdiv0ProfileForTest } from "./profile-scope.ts";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	DEFAULT_ROUTER_CONFIG,
	QDIV0_CONFIG_FILE,
	configSearchPaths,
	loadQdiv0Config,
	parseQdiv0Config,
	resolveRouterConfig,
} from "../src/qdiv0-config.ts";

beforeAll(activateQdiv0ProfileForTest);
afterAll(deactivateQdiv0ProfileForTest);

describe("parseQdiv0Config", () => {
	test("an empty object parses to an empty config", () => {
		expect(parseQdiv0Config("{}")).toEqual({});
		expect(parseQdiv0Config("not json")).toBeUndefined();
		expect(parseQdiv0Config("[]")).toBeUndefined();
		expect(parseQdiv0Config("42")).toBeUndefined();
	});

	test("every router field is optional and validated", () => {
		const config = parseQdiv0Config(
			JSON.stringify({
				router: {
					policy: "always",
					decider: { provider: "qdiv0", model: "custom-decider" },
					routing: { complex: "kimi-k3.1-pro", standard: "qwen3.6-35b" },
					classifyTimeoutMs: 500,
				},
			}),
		);
		expect(config?.router).toEqual({
			policy: "always",
			decider: { provider: "qdiv0", model: "custom-decider" },
			routing: { complex: "kimi-k3.1-pro", standard: "qwen3.6-35b" },
			classifyTimeoutMs: 500,
		});
	});

	test("unknown policy values and wrong types fall back per-field", () => {
		const config = parseQdiv0Config(
			JSON.stringify({
				router: {
					policy: "sometimes",
					decider: { provider: "openrouter" },
					routing: { complex: 42 },
					classifyTimeoutMs: -5,
					futureField: true,
				},
				unknownTopLevel: 1,
			}),
		);
		// Every field was invalid, so the router block itself is dropped.
		expect(config?.router).toBeUndefined();
	});

	test("unknown fields never reach the resolved value", () => {
		const config = parseQdiv0Config(JSON.stringify({ router: { policy: "never", hacker: "yes" } }));
		expect(config?.router?.policy).toBe("never");
		expect(config?.router).not.toHaveProperty("hacker");
	});
});

describe("resolveRouterConfig", () => {
	test("the defaults are the doc'd ones", () => {
		expect(DEFAULT_ROUTER_CONFIG).toEqual({
			policy: "default",
			deciderProvider: "auto",
			deciderModel: undefined,
			// undefined = resolve the credit-free unlimited ladder at route time
			// (owner order 2026-12-10: the router never spends AI Credits by
			// default; a credit-priced target is opt-in through explicit
			// router.routing config).
			complexModel: undefined,
			standardModel: undefined,
			// Measured 2026-12-10 against the live /v1/systemone: the complexity
			// choice answered in 1.7 s–21 s across the day (bool ~1.5 s). The
			// original 2000 ms default timed out on every real decision; 15000
			// still lost to the observed p95 (21 s), sending real sessions to
			// the silent fallback. 20000 ms covers the measured range; the
			// fallback stays for anything beyond it.
			classifyTimeoutMs: 20_000,
		});
	});

	test("undefined config resolves to the defaults", () => {
		expect(resolveRouterConfig(undefined)).toEqual(DEFAULT_ROUTER_CONFIG);
		expect(resolveRouterConfig({})).toEqual(DEFAULT_ROUTER_CONFIG);
	});

	test("partial config merges over the defaults", () => {
		const resolved = resolveRouterConfig({
			router: { policy: "never", routing: { standard: "qwen3.6-35b" } },
		});
		expect(resolved.policy).toBe("never");
		expect(resolved.standardModel).toBe("qwen3.6-35b");
		// Unset fields keep the ladder resolution (undefined), not a stale default id.
		expect(resolved.complexModel).toBeUndefined();
		expect(resolved.deciderProvider).toBe("auto");
	});
});

describe("configSearchPaths / loadQdiv0Config", () => {
	test("the search walks the workspace up to the root, then the agent dir", () => {
		const paths = configSearchPaths("/tmp/a/b", "/home/x/.pi/agent");
		expect(paths[0]).toBe("/tmp/a/b/pi-qdiv0-config.json");
		expect(paths[1]).toBe("/tmp/a/pi-qdiv0-config.json");
		expect(paths[2]).toBe("/tmp/pi-qdiv0-config.json");
		expect(paths[3]).toBe("/pi-qdiv0-config.json");
		expect(paths.at(-1)).toBe("/home/x/.pi/agent/pi-qdiv0-config.json");
	});

	test("the first existing file wins; missing files yield defaults silently", () => {
		const dir = mkdtempSync(join(tmpdir(), "qdiv0cfg-"));
		const nested = join(dir, "ws");
		mkdirSync(nested, { recursive: true });
		try {
			writeFileSync(join(dir, QDIV0_CONFIG_FILE()), JSON.stringify({ router: { policy: "always" } }));
			const loaded = loadQdiv0Config(nested);
			expect(loaded.path).toBe(join(dir, QDIV0_CONFIG_FILE()));
			expect(loaded.config?.router?.policy).toBe("always");
			expect(loaded.warning).toBeUndefined();

			// The upward walk finds the parent's file even from a non-existent
			// workspace dir (that is the documented resolution order).
			const fromMissing = loadQdiv0Config(join(dir, "nope"));
			expect(fromMissing.path).toBe(join(dir, QDIV0_CONFIG_FILE()));
			expect(fromMissing.config?.router?.policy).toBe("always");
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("an unparsable file falls back to defaults, silently (JSON errors are not read errors)", () => {
		const dir = mkdtempSync(join(tmpdir(), "qdiv0cfgbad-"));
		try {
			writeFileSync(join(dir, QDIV0_CONFIG_FILE()), "{ not json");
			const loaded = loadQdiv0Config(dir);
			expect(loaded.path).toBe(join(dir, QDIV0_CONFIG_FILE()));
			expect(loaded.config).toBeUndefined();
			expect(loaded.warning).toBeUndefined();
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
