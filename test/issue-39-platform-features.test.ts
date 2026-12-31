/**
 * Issue #39 R1-R3: platform features must work through the registered
 * provider, not only through the helper that builds the wrapper.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { writeQdiv0Setting } from "../src/settings-command.ts";
import {
	bootRegisteredQdiv0,
	capturingFetch,
	consumeProviderStream,
	createTempDir,
	removeTempDir,
	saveQdiv0Env,
	restoreQdiv0Env,
	writeQdiv0Config,
	type RegisteredQdiv0,
} from "./registered-qdiv0.ts";

let registered: RegisteredQdiv0;
let baseCwd: string;
let baseAgentDir: string;
let savedEnv: Record<string, string | undefined>;

beforeAll(async () => {
	baseCwd = createTempDir("qdiv0-issue39-base-");
	baseAgentDir = createTempDir("qdiv0-issue39-agent-");
	registered = await bootRegisteredQdiv0({ cwd: baseCwd, agentDir: baseAgentDir });
	savedEnv = saveQdiv0Env();
});

afterAll(() => {
	registered.restore();
	restoreQdiv0Env(savedEnv);
	removeTempDir(baseCwd);
	removeTempDir(baseAgentDir);
});

beforeEach(() => {
	for (const key of ["QDIV0_PARANOID", "QDIV0_WEB_SEARCH", "QDIV0_VECTOR_DB", "QDIV0_NO_ATTRIBUTION"]) {
		delete process.env[key];
	}
});

function workspace(): string {
	const dir = createTempDir("qdiv0-issue39-ws-");
	process.chdir(dir);
	return dir;
}

function fusionModel(): any {
	const model = registered.provider.getModels().find((entry: any) => entry.id === "unlimited:fusion");
	if (!model) throw new Error("unlimited:fusion missing from the registered provider");
	return model;
}

describe("R1 paranoid headers through the registered provider", () => {
	test("QDIV0_PARANOID=mask sends x-paranoid and x-paranoid-mode", async () => {
		workspace();
		process.env.QDIV0_PARANOID = "mask";
		const mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(mock.requests).toHaveLength(1);
		expect(mock.requests[0]?.headers["x-paranoid"]).toBe("true");
		expect(mock.requests[0]?.headers["x-paranoid-mode"]).toBe("mask");
	});

	test("the value saved by /qdiv0-settings sends the same headers", async () => {
		const dir = workspace();
		const wrote = writeQdiv0Setting(dir, "paranoid", "mask");
		expect(wrote.ok).toBe(true);
		const mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(mock.requests).toHaveLength(1);
		expect(mock.requests[0]?.headers["x-paranoid"]).toBe("true");
		expect(mock.requests[0]?.headers["x-paranoid-mode"]).toBe("mask");
	});

	test("off (default, env off and settings off) sends neither header", async () => {
		const dir = workspace();
		writeQdiv0Config(dir, { platform: { paranoid: "off" } });
		let mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(mock.requests[0]?.headers["x-paranoid"]).toBeUndefined();
		expect(mock.requests[0]?.headers["x-paranoid-mode"]).toBeUndefined();

		process.env.QDIV0_PARANOID = "off";
		mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(mock.requests[0]?.headers["x-paranoid"]).toBeUndefined();
		expect(mock.requests[0]?.headers["x-paranoid-mode"]).toBeUndefined();
	});
});

function hasWebSearchTool(body: any): boolean {
	return Array.isArray(body?.tools) && body.tools.some((tool: any) => tool?.type === "web_search");
}

describe("R2 web search tool through the registered provider", () => {
	test("QDIV0_WEB_SEARCH=on puts web_search in the request body", async () => {
		workspace();
		process.env.QDIV0_WEB_SEARCH = "on";
		const mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(hasWebSearchTool(mock.requests[0]?.body)).toBe(true);
	});

	test("the value saved by /qdiv0-settings puts web_search in the request body", async () => {
		const dir = workspace();
		const wrote = writeQdiv0Setting(dir, "web_search", "on");
		expect(wrote.ok).toBe(true);
		const mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(hasWebSearchTool(mock.requests[0]?.body)).toBe(true);
	});

	test("off (default, env off and settings off) sends no web_search tool", async () => {
		const dir = workspace();
		writeQdiv0Config(dir, { platform: { webSearch: false } });
		let mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(hasWebSearchTool(mock.requests[0]?.body)).toBe(false);

		process.env.QDIV0_WEB_SEARCH = "0";
		mock = capturingFetch();
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch);
		expect(hasWebSearchTool(mock.requests[0]?.body)).toBe(false);
	});
});

function fileParts(body: any): Array<Record<string, unknown>> {
	const parts: Array<Record<string, unknown>> = [];
	for (const message of body?.messages ?? []) {
		if (!Array.isArray(message?.content)) continue;
		for (const part of message.content) {
			if (part?.type === "file") parts.push(part);
		}
	}
	return parts;
}

describe("R3 document attachment through the registered provider", () => {
	test("the next chat request carries the file part once; the following one does not", async () => {
		const dir = workspace();
		const path = join(dir, "notes.csv");
		writeFileSync(path, "key,value\nanswer,42\n", "utf8");
		const attach = registered.tools.get("qdiv0_attach_document");
		expect(attach).toBeDefined();
		const result = await attach.execute("call-attach", { files: [path] }, new AbortController().signal, undefined, {});
		expect(result.isError).toBeFalsy();

		const mock = capturingFetch();
		const messages = [{ role: "user", content: "Summarize the attached document." }];
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch, messages);
		await consumeProviderStream(registered.provider, fusionModel(), mock.fetch, messages);

		expect(mock.requests).toHaveLength(2);
		const first = fileParts(mock.requests[0]?.body);
		expect(first).toHaveLength(1);
		expect(first[0]).toEqual({
			type: "file",
			file: {
				filename: "notes.csv",
				file_data: Buffer.from("key,value\nanswer,42\n", "utf8").toString("base64"),
			},
		});
		expect(fileParts(mock.requests[1]?.body)).toHaveLength(0);
	});
});
