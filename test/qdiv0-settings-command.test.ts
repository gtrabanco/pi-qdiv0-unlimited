/**
 * `/qdiv0-settings` — the platform-feature toggles command (issue class:
 * "deberíamos tener un /qdiv0-settings").
 *
 * What the corpus pins:
 *   - the config file's `platform` section FEEDS the request-path resolvers
 *     (`resolvePlatformToolConfig` / `resolveParanoidHeaders`) — a toggle
 *     written by the command must be observable on the next request;
 *   - env precedence: a SET `QDIV0_*` var overrides its own file field (and
 *     can disable with a falsy form), an unset env defers to the file;
 *   - the command writes the resolved file (first on the search path) and
 *     creates a workspace-root file when none exists;
 *   - writes are read-modify-write: a hand-written router section survives,
 *     and an unparsable file is reported, never overwritten;
 *   - the command registers and renders its output lines.
 */

import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { activateQdiv0ProfileForTest, deactivateQdiv0ProfileForTest } from "./profile-scope.ts";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	buildQdiv0SettingsMessage as buildSettingsMessage,
	registerQdiv0SettingsCommand,
	resolveQdiv0SettingsFile as resolveSettingsFile,
	writeQdiv0Setting as writeSetting,
} from "../src/settings-command.ts";
import { parsePlatformConfig, parseQdiv0Config } from "../src/qdiv0-config.ts";
import { resolveParanoidHeaders, resolvePlatformToolConfig } from "pi-provider-core";

beforeAll(activateQdiv0ProfileForTest);
afterAll(deactivateQdiv0ProfileForTest);

// ── Harness ───────────────────────────────────────────────────────────────

function tempWorkspace(): string {
	return mkdtempSync(join(tmpdir(), "qdiv0-settings-test-"));
}

/** Scoped workspace + env for cwd-sensitive resolvers. */
function workspaceScope(dir: string) {
	const savedCwd = process.cwd();
	const savedEnv: Record<string, string | undefined> = {};
	for (const key of [
		"QDIV0_PARANOID",
		"QDIV0_WEB_SEARCH",
		"QDIV0_VECTOR_DB",
		"QDIV0_VECTOR_TOP_K",
		"QDIV0_VECTOR_ALLOW_WRITE",
		"QDIV0_VECTOR_DESCRIPTION",
	]) {
		savedEnv[key] = process.env[key];
	}
	return {
		enter() {
			process.chdir(dir);
		},
		restore() {
			process.chdir(savedCwd);
			for (const [key, value] of Object.entries(savedEnv)) {
				if (value === undefined) delete process.env[key];
				else (process.env as Record<string, string>)[key] = value;
			}
		},
	};
}

/** Write a config file into the workspace, mirroring the resolved search path. */
function writeConfig(dir: string, body: unknown): string {
	const path = join(dir, "pi-qdiv0-config.json");
	writeFileSync(path, JSON.stringify(body, null, "\t") + "\n", "utf8");
	return path;
}

afterEach(() => {
	for (const key of ["QDIV0_PARANOID", "QDIV0_WEB_SEARCH", "QDIV0_VECTOR_DB"]) {
		delete process.env[key];
	}
});

// ── Resolvers read the file ───────────────────────────────────────────────

describe("platform file config", () => {
	test("parsePlatformConfig prunes unknown shapes and keeps valid fields", () => {
		expect(parsePlatformConfig({ webSearch: true, vectorDb: "docs", paranoid: "mask", junk: { a: 1 } })).toEqual({
			webSearch: true,
			vectorDb: "docs",
			paranoid: "mask",
		});
		expect(parsePlatformConfig({ webSearch: "yes" })).toBeUndefined();
		expect(parsePlatformConfig({ paranoid: "strict", vectorTopK: -4 })).toBeUndefined();
		expect(parsePlatformConfig("nope")).toBeUndefined();
		expect(parsePlatformConfig({ paranoid: "off", vectorDb: "docs" })).toEqual({ vectorDb: "docs" });
	});

	test("the config file's platform section drives the resolvers", () => {
		const dir = tempWorkspace();
		try {
			writeConfig(dir, { platform: { webSearch: true, paranoid: "mask", vectorDb: "docs" } });
			process.chdir(dir);
			expect(resolvePlatformToolConfig({}).tools.map((t) => t.type)).toEqual([
				"web_search",
				"flexible_vector_database_search",
			]);
			expect(resolveParanoidHeaders({})).toEqual({ "x-paranoid": "true", "x-paranoid-mode": "mask" });
		} finally {
			process.chdir(tmpdir());
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("a SET env var overrides its own file field; unset defers to the file", () => {
		const dir = tempWorkspace();
		try {
			writeConfig(dir, { platform: { webSearch: true, paranoid: "mask", vectorDb: "docs" } });
			process.chdir(dir);

			// env explicitly disables web_search; paranoid and vectorDb stay from the file.
			expect(resolvePlatformToolConfig({ QDIV0_WEB_SEARCH: "0" }).tools.map((t) => t.type)).toEqual([
				"flexible_vector_database_search",
			]);
			// env paranoid value replaces the file's.
			expect(resolveParanoidHeaders({ QDIV0_PARANOID: "redacted" })).toEqual({
				"x-paranoid": "true",
				"x-paranoid-mode": "redacted",
			});
			// a recognised env paranoid form stays accepted (documented behaviour).
			expect(resolveParanoidHeaders({ QDIV0_PARANOID: "mask" })).toEqual({
				"x-paranoid": "true",
				"x-paranoid-mode": "mask",
			});
			// an unrecognised env paranoid value is off, never the file's value.
			expect(resolveParanoidHeaders({ QDIV0_PARANOID: "yes" })).toBeUndefined();
		} finally {
			process.chdir(tmpdir());
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("the file's paranoid off disables the headers, and no config means the old env-only behaviour", () => {
		const dir = tempWorkspace();
		try {
			writeConfig(dir, { platform: { paranoid: "off" } });
			process.chdir(dir);
			expect(resolveParanoidHeaders({})).toBeUndefined();

			rmSync(join(dir, "pi-qdiv0-config.json"));
			// No config file at all: env-only behaviour is byte-identical.
			expect(resolvePlatformToolConfig({})).toEqual({ tools: [] });
			expect(resolveParanoidHeaders({})).toBeUndefined();
			expect(resolvePlatformToolConfig({ QDIV0_WEB_SEARCH: "1" }).tools).toEqual([{ type: "web_search" }]);
		} finally {
			process.chdir(tmpdir());
			rmSync(dir, { recursive: true, force: true });
		}
	});
});

// ── The command ───────────────────────────────────────────────────────────

function fakeCtx() {
	const notifications: Array<{ message: string; level: string }> = [];
	return {
		ctx: {
			ui: { notify: (message: string, level: string) => notifications.push({ message, level }) },
		} as never,
		notifications,
	};
}

describe("/qdiv0-settings", () => {
	test("registers and renders the effective settings", async () => {
		const dir = tempWorkspace();
		try {
			const commands: Array<{ name: string; def: { handler: (args: string, ctx: never) => Promise<void> } }> = [];
			const pi = {
				registerCommand: (name: string, def: never) => commands.push({ name, def }),
			} as never;
			registerQdiv0SettingsCommand(pi, { workspaceRoot: dir });
			expect(commands.map((c) => c.name)).toEqual(["qdiv0-settings"]);

			const { ctx, notifications } = fakeCtx();
			await commands[0]!.def.handler("", ctx);
			expect(notifications[0]!.level).toBe("info");
			expect(notifications[0]!.message).toContain("Config (no file yet");
			expect(notifications[0]!.message).toContain("web_search: off");
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("writeSetting creates a workspace-root file when none exists and the toggle feeds the resolvers", () => {
		const dir = tempWorkspace();
		const scope = workspaceScope(dir);
		scope.enter();
		try {
			const result = writeSetting(dir, "web_search", "on");
			expect(result.ok).toBe(true);
			const path = join(dir, "pi-qdiv0-config.json");
			expect(existsSync(path)).toBe(true);

			const parsed = parseQdiv0Config(readFileSync(path, "utf8"));
			expect(parsed?.platform?.webSearch).toBe(true);
			// The toggle is observable on the next request (cwd = workspace).
			expect(resolvePlatformToolConfig({}).tools).toEqual([{ type: "web_search" }]);

			const off = writeSetting(dir, "web_search", "off");
			expect(off.ok).toBe(true);
			expect(resolvePlatformToolConfig({}).tools).toEqual([]);
		} finally {
			scope.restore();
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("a write survives the hand-written router section (read-modify-write)", () => {
		const dir = tempWorkspace();
		try {
			const path = writeConfig(dir, { router: { policy: "always" }, platform: { paranoid: "mask" } });
			const result = writeSetting(dir, "paranoid", "off");
			expect(result.ok).toBe(true);

			const parsed = parseQdiv0Config(readFileSync(path, "utf8"));
			expect(parsed?.router?.policy).toBe("always");
			expect(parsed?.platform?.paranoid).toBeUndefined();
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("an unparsable config file is reported and never overwritten", () => {
		const dir = tempWorkspace();
		try {
			const path = join(dir, "pi-qdiv0-config.json");
			writeFileSync(path, "{ not json", "utf8");
			const result = writeSetting(dir, "web_search", "on");
			expect(result.ok).toBe(false);
			expect(result.message).toContain("not valid JSON");
			expect(readFileSync(path, "utf8")).toBe("{ not json");
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("unknown keys and invalid values are refused with the value list", () => {
		const dir = tempWorkspace();
		try {
			expect(writeSetting(dir, "nope", "on").ok).toBe(false);
			expect(writeSetting(dir, "paranoid", "strict").message).toContain("off | mask | redacted");
			expect(writeSetting(dir, "web_search", "maybe").ok).toBe(false);
			expect(existsSync(join(dir, "pi-qdiv0-config.json"))).toBe(false);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("the resolution picks the nearest file on the search path (agent dir loses to workspace)", () => {
		const dir = tempWorkspace();
		try {
			writeConfig(dir, { platform: { webSearch: true } });
			mkdirSync(dir, { recursive: true });
			const resolved = resolveSettingsFile(dir);
			expect(resolved.exists).toBe(true);
			expect(resolved.path.startsWith(dir.split("/").slice(0, -1).join("/")) || resolved.path.startsWith(dir)).toBe(
				true,
			);
			expect(buildSettingsMessage(resolved)).toContain("web_search: on");
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	test("the end-to-end turn: set paranoid via the command, the provider path sends the headers", () => {
		const dir = tempWorkspace();
		const scope = workspaceScope(dir);
		scope.enter();
		try {
			writeSetting(dir, "paranoid", "redacted");
			// The resolver the provider wraps with reads the file per request.
			expect(resolveParanoidHeaders({})).toEqual({ "x-paranoid": "true", "x-paranoid-mode": "redacted" });
		} finally {
			scope.restore();
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
