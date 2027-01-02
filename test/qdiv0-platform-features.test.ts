/**
 * Platform features (QDivZero port): env gates, payload appending and the
 * provider wrapper. Everything here is OFF by default — a test with no env
 * must observe a passthrough, because injecting a tool the account cannot
 * serve would spend a request on a guaranteed 400.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { activateQdiv0ProfileForTest, deactivateQdiv0ProfileForTest } from "./profile-scope.ts";
import {
	appendPlatformTools,
	resolveParanoidHeaders,
	resolvePlatformToolConfig,
	withProfilePlatformFeatures,
} from "pi-provider-core";

beforeAll(activateQdiv0ProfileForTest);
afterAll(deactivateQdiv0ProfileForTest);

describe("platform tool config", () => {
	test("the default environment appends nothing", () => {
		expect(resolvePlatformToolConfig({})).toEqual({ tools: [] });
	});

	test("QDIV0_WEB_SEARCH appends the web_search tool on any truthy form", () => {
		for (const value of ["1", "true", "yes", "on"]) {
			expect(resolvePlatformToolConfig({ QDIV0_WEB_SEARCH: value }).tools).toEqual([{ type: "web_search" }]);
		}
		expect(resolvePlatformToolConfig({ QDIV0_WEB_SEARCH: "0" }).tools).toEqual([]);
		expect(resolvePlatformToolConfig({ QDIV0_WEB_SEARCH: "" }).tools).toEqual([]);
	});

	test("QDIV0_VECTOR_DB builds the retrieval tool with its optional fields", () => {
		const bare = resolvePlatformToolConfig({
			QDIV0_VECTOR_DB: "  docs  ",
		}).tools;
		expect(bare).toEqual([{ type: "flexible_vector_database_search", vector_database: "docs" }]);

		const full = resolvePlatformToolConfig({
			QDIV0_VECTOR_DB: "docs",
			QDIV0_VECTOR_TOP_K: "7",
			QDIV0_VECTOR_ALLOW_WRITE: "1",
			QDIV0_VECTOR_DESCRIPTION: "search the docs",
		}).tools;
		expect(full).toEqual([
			{
				type: "flexible_vector_database_search",
				vector_database: "docs",
				top_k: 7,
				allow_write: true,
				description: "search the docs",
			},
		]);
	});

	test("a non-positive top_k is dropped, not forwarded", () => {
		const tools = resolvePlatformToolConfig({
			QDIV0_VECTOR_DB: "docs",
			QDIV0_VECTOR_TOP_K: "-3",
		}).tools;
		expect(tools[0]).not.toHaveProperty("top_k");
	});

	test("web search and retrieval compose in a fixed order", () => {
		const tools = resolvePlatformToolConfig({
			QDIV0_WEB_SEARCH: "1",
			QDIV0_VECTOR_DB: "docs",
		}).tools;
		expect(tools.map((tool) => tool.type)).toEqual(["web_search", "flexible_vector_database_search"]);
	});
});

describe("paranoid headers", () => {
	test("off by default and for unrecognised values", () => {
		expect(resolveParanoidHeaders({})).toBeUndefined();
		expect(resolveParanoidHeaders({ QDIV0_PARANOID: "yes" })).toBeUndefined();
		expect(resolveParanoidHeaders({ QDIV0_PARANOID: "" })).toBeUndefined();
	});

	test("mask and redacted produce the console's exact headers", () => {
		expect(resolveParanoidHeaders({ QDIV0_PARANOID: "mask" })).toEqual({
			"x-paranoid": "true",
			"x-paranoid-mode": "mask",
		});
		expect(resolveParanoidHeaders({ QDIV0_PARANOID: " REDACTED " })).toEqual({
			"x-paranoid": "true",
			"x-paranoid-mode": "redacted",
		});
	});
});

describe("appendPlatformTools", () => {
	test("empty config and non-object payloads pass through untouched", () => {
		const payload = { model: "m" };
		expect(appendPlatformTools(payload, { tools: [] })).toBe(payload);
		expect(appendPlatformTools("not an object", { tools: [{ type: "web_search" }] })).toBe("not an object");
	});

	test("appends to a payload without a tools array", () => {
		const out = appendPlatformTools({ model: "m" }, { tools: [{ type: "web_search" }] }) as Record<string, unknown>;
		expect(out.tools).toEqual([{ type: "web_search" }]);
	});

	test("de-duplicates by type, keeping retrieval tools distinct per database", () => {
		const payload = {
			tools: [{ type: "web_search" }, { type: "flexible_vector_database_search", vector_database: "docs" }],
		};
		const config = {
			tools: [
				{ type: "web_search" },
				{ type: "flexible_vector_database_search", vector_database: "docs" },
				{ type: "flexible_vector_database_search", vector_database: "other" },
			] as const,
		};
		const out = appendPlatformTools(payload, {
			tools: [...config.tools],
		}) as Record<string, unknown>;
		expect(out.tools).toHaveLength(3);
		expect((out.tools as Array<Record<string, unknown>>)[2]).toMatchObject({
			vector_database: "other",
		});
	});

	test("nothing missing means the identical payload object is returned", () => {
		const payload = { tools: [{ type: "web_search" }] };
		expect(appendPlatformTools(payload, { tools: [{ type: "web_search" }] })).toBe(payload);
	});
});

describe("withProfilePlatformFeatures", () => {
	test("the default environment is a passthrough: no headers, no onPayload", async () => {
		const seen: Array<Record<string, unknown>> = [];
		const api = {
			stream: async (_model: unknown, _context: unknown, options?: Record<string, unknown>) => {
				seen.push({ ...(options ?? {}) });
			},
			streamSimple: async () => undefined,
		};
		const wrapped = withProfilePlatformFeatures(api as never);
		await wrapped.stream({} as never, {} as never, { temperature: 0.5 });
		expect(seen[0]?.temperature).toBe(0.5);
		expect(seen[0]).not.toHaveProperty("headers");
		expect(seen[0]).not.toHaveProperty("onPayload");
	});

	test("env toggles ride headers and an onPayload chain", async () => {
		const saved = { ...process.env };
		try {
			process.env.QDIV0_PARANOID = "mask";
			process.env.QDIV0_WEB_SEARCH = "1";
			let captured: Record<string, unknown> | undefined;
			const api = {
				stream: async (_model: unknown, _context: unknown, options?: Record<string, unknown>) => {
					captured = { ...(options ?? {}) };
					await (options?.onPayload as (p: unknown) => unknown)({ tools: [] });
				},
				streamSimple: async () => undefined,
			};
			const wrapped = withProfilePlatformFeatures(api as never);
			await wrapped.stream({} as never, {} as never, {
				headers: { "x-user": "u" },
			});
			expect(captured?.headers).toEqual({
				"x-user": "u",
				"x-paranoid": "true",
				"x-paranoid-mode": "mask",
			});

			const payload = (await (captured?.onPayload as (p: unknown) => unknown)({})) as Record<string, unknown>;
			expect(payload.tools).toEqual([{ type: "web_search" }]);
		} finally {
			for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
			Object.assign(process.env, saved);
		}
	});
});
