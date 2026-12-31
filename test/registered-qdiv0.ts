/**
 * Shared harness for issue #39: boots the real extension entrypoint against a
 * fake pi API and hands back the provider, tools, commands and virtual model
 * exactly as registered. Tests exercise the registered surfaces rather than
 * calling helpers directly, so a wrapper that is never installed fails them.
 */
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import qdiv0ProviderExtension from "../src/index.ts";

export interface CapturedRequest {
	url: string;
	method: string;
	headers: Record<string, string>;
	body: any;
}

export interface CapturingFetch {
	fetch: typeof fetch;
	requests: CapturedRequest[];
}

export function createTempDir(prefix: string): string {
	return realpathSync(mkdtempSync(join(tmpdir(), prefix)));
}

export function removeTempDir(dir: string): void {
	try {
		rmSync(dir, { recursive: true, force: true });
	} catch {
		// Best-effort cleanup; a leftover temp dir never fails a test.
	}
}

export function writeQdiv0Config(dir: string, config: unknown): void {
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, "pi-qdiv0-config.json"), `${JSON.stringify(config, null, "\t")}\n`, "utf8");
}

export function chatSseResponse(model = "unlimited:fusion", content = "ok"): Response {
	const base = { id: "chatcmpl-test", object: "chat.completion.chunk", created: 1, model };
	const events = [
		{
			...base,
			choices: [{ index: 0, delta: { role: "assistant", content }, finish_reason: null }],
		},
		{
			...base,
			choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
			usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 },
		},
	];
	return new Response(`${events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("")}data: [DONE]\n\n`, {
		status: 200,
		headers: { "content-type": "text/event-stream" },
	});
}

/** Captures every outgoing request; the default answer is a plain chat SSE. */
export function capturingFetch(
	responder: (request: CapturedRequest) => Response | Promise<Response> = () => chatSseResponse(),
): CapturingFetch {
	const requests: CapturedRequest[] = [];
	const fetchImpl = (async (input: any, init?: any): Promise<Response> => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
		const headers: Record<string, string> = {};
		new Headers(init?.headers).forEach((value, key) => {
			headers[key.toLowerCase()] = value;
		});
		let body: unknown;
		const raw = init?.body;
		if (typeof raw === "string") {
			try {
				body = JSON.parse(raw);
			} catch {
				body = raw;
			}
		} else if (raw instanceof Uint8Array) {
			const text = new TextDecoder().decode(raw);
			try {
				body = JSON.parse(text);
			} catch {
				body = text;
			}
		}
		const request: CapturedRequest = { url, method: init?.method ?? "GET", headers, body };
		requests.push(request);
		return responder(request);
	}) as typeof fetch;
	return { fetch: fetchImpl, requests };
}

export async function consumeProviderStream(
	provider: any,
	model: any,
	fetchImpl: typeof fetch,
	messages: Array<Record<string, unknown>> = [{ role: "user", content: "hello" }],
): Promise<any[]> {
	const events: any[] = [];
	const stream = provider.stream(model, { messages } as never, { apiKey: "dummy", fetch: fetchImpl } as never);
	for await (const event of stream as AsyncIterable<any>) events.push(event);
	return events;
}

export interface RegisteredQdiv0 {
	provider: any;
	commands: Map<string, any>;
	tools: Map<string, any>;
	virtualModels: Map<string, any>;
	cwd: string;
	agentDir: string;
	restore(): void;
}

const ISOLATED_ENV_KEYS = [
	"QDIV0_API_KEY",
	"QDIV0_PARANOID",
	"QDIV0_WEB_SEARCH",
	"QDIV0_VECTOR_DB",
	"QDIV0_NO_ATTRIBUTION",
	"NO_ATTRIBUTION",
	"PI_CORE_NO_ATTRIBUTION",
	"PI_CODING_AGENT_DIR",
	"QDIV0_ADMISSION_MODE",
	"QDIV0_PARANOID_IMAGES",
	"PI_WEB_SESSION",
] as const;

export function saveQdiv0Env(): Record<string, string | undefined> {
	const saved: Record<string, string | undefined> = {};
	for (const key of ISOLATED_ENV_KEYS) saved[key] = process.env[key];
	return saved;
}

export function restoreQdiv0Env(saved: Record<string, string | undefined>): void {
	for (const key of ISOLATED_ENV_KEYS) {
		const value = saved[key];
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
}

export interface BootOptions {
	cwd?: string;
	agentDir?: string;
}

export async function bootRegisteredQdiv0(options: BootOptions = {}): Promise<RegisteredQdiv0> {
	const savedCwd = process.cwd();
	const savedEnv = saveQdiv0Env();
	const cwd = options.cwd ?? createTempDir("qdiv0-registry-ws-");
	const agentDir = options.agentDir ?? createTempDir("qdiv0-registry-agent-");
	mkdirSync(cwd, { recursive: true });
	mkdirSync(agentDir, { recursive: true });
	for (const key of [
		"QDIV0_PARANOID",
		"QDIV0_WEB_SEARCH",
		"QDIV0_VECTOR_DB",
		"QDIV0_NO_ATTRIBUTION",
		"PI_WEB_SESSION",
	]) {
		delete process.env[key];
	}
	process.env.QDIV0_API_KEY = "dummy";
	process.env.PI_CODING_AGENT_DIR = agentDir;
	process.chdir(cwd);

	const providers = new Map<string, any>();
	const commands = new Map<string, any>();
	const tools = new Map<string, any>();
	const virtualModels = new Map<string, any>();
	const fakePi = {
		registerProvider: (provider: any) => providers.set(provider.id, provider),
		registerVirtualModel: (model: any) => virtualModels.set(`${model.provider}/${model.id}`, model),
		unregisterVirtualModel: (provider: string, id: string) => virtualModels.delete(`${provider}/${id}`),
		registerTool: (tool: any) => tools.set(tool.name, tool),
		registerCommand: (name: string, spec: any) => commands.set(name, spec),
		on: () => () => {},
		sendUserMessage: () => {},
		getSettings: () => ({}),
	};
	await qdiv0ProviderExtension(fakePi as unknown as ExtensionAPI);
	const provider = providers.get("qdiv0");
	if (!provider) throw new Error("extension did not register the qdiv0 provider");
	return {
		provider,
		commands,
		tools,
		virtualModels,
		cwd,
		agentDir,
		restore() {
			process.chdir(savedCwd);
			restoreQdiv0Env(savedEnv);
		},
	};
}
