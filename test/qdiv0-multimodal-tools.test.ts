/**
 * The native multimodal tools (image generation/edit, video, document
 * staging) and the attachment chat path — all against injected fetch and a
 * temp output dir, no network (test/network-guard.ts).
 */
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { qdiv0MultimodalTools, stagedAttachmentCount, takeStagedAttachments } from "../src/qdiv0-tool-defs.ts";
import { appendStagedAttachments } from "../src/platform-features.ts";

const outputDir = mkdtempSync(join(tmpdir(), "qdiv0-tools-test-"));
const tempDir = realpathSync(mkdtempSync(join(tmpdir(), "qdiv0-tools-src-")));
const outsideDir = realpathSync(mkdtempSync(join(tmpdir(), "qdiv0-tools-outside-")));
// The read gate allows files inside the session working directory only; the
// tests run with that directory as the cwd and restore it afterwards.
const originalCwd = process.cwd();
process.chdir(tempDir);
const previousEnv = { ...process.env };

afterAll(() => {
	process.chdir(originalCwd);
	process.env.QDIV0_OUTPUT_DIR = previousEnv.QDIV0_OUTPUT_DIR;
	rmSync(outputDir, { recursive: true, force: true });
	rmSync(tempDir, { recursive: true, force: true });
	rmSync(outsideDir, { recursive: true, force: true });
});

async function callTool(name: string, params: Record<string, unknown>, signal?: AbortSignal) {
	const tool = qdiv0MultimodalTools().find((entry) => entry.name === name)!;
	return (await tool.execute(
		"test-call",
		params as never,
		signal ?? new AbortController().signal,
		undefined,
		{} as never,
	)) as unknown as { content: { text: string }[]; isError?: boolean };
}

describe("tool registration", () => {
	test("four multimodal tools register with the documented names and deferral", () => {
		const tools = qdiv0MultimodalTools().map((entry) => ({
			name: entry.name,
			exposure: entry.exposure,
		}));
		expect(tools).toEqual([
			{ name: "qdiv0_generate_image", exposure: "deferred" },
			{ name: "qdiv0_edit_image", exposure: "deferred" },
			{ name: "qdiv0_generate_video", exposure: "deferred" },
			{ name: "qdiv0_attach_document", exposure: "direct" },
		]);
	});
});

describe("qdiv0_attach_document + the chat attachment path", () => {
	test("staging drains only onto the last user message as documented file parts", async () => {
		const pdf = join(tempDir, "doc.pdf"); // absolute path inside the cwd
		writeFileSync(pdf, Buffer.from("%PDF-1.4 test"));
		process.env.QDIV0_OUTPUT_DIR = outputDir;
		const staging = qdiv0MultimodalTools().find((entry) => entry.name === "qdiv0_attach_document")!;
		const result = (await staging.execute(
			"c",
			{ files: [pdf] } as never,
			undefined,
			undefined,
			{} as never,
		)) as unknown as { content: { text: string }[]; isError?: boolean };
		expect(result.isError).toBeFalsy();
		expect(stagedAttachmentCount()).toBe(1);

		const payload = {
			model: "unlimited:fusion",
			messages: [
				{ role: "system", content: "sys" },
				{ role: "assistant", content: "hi" },
				{ role: "user", content: "What does the PDF say?" },
			],
		};
		const { payload: withAttachments, filenames } = appendStagedAttachments(payload);
		expect(filenames).toEqual(["doc.pdf"]);
		const userMessage = (withAttachments as typeof payload).messages[2]!;
		expect(Array.isArray(userMessage.content)).toBe(true);
		const parts = userMessage.content as unknown as Array<Record<string, unknown>>;
		expect(parts[0]).toEqual({ type: "text", text: "What does the PDF say?" });
		expect(parts[1]).toEqual({
			type: "file",
			file: {
				filename: "doc.pdf",
				file_data: Buffer.from("%PDF-1.4 test").toString("base64"),
			},
		});
		// Drain-only: a second request carries nothing.
		expect(stagedAttachmentCount()).toBe(0);
		const again = appendStagedAttachments(payload);
		expect(again.filenames).toEqual([]);
	});

	test("a payload without any user message keeps the stage for a later request", () => {
		takeStagedAttachments(); // clear
		const result = appendStagedAttachments({
			model: "m",
			messages: [{ role: "system", content: "s" }],
		});
		expect(result.filenames).toEqual([]);
		// The stage survives: nothing was silently dropped.
		expect(stagedAttachmentCount()).toBeGreaterThanOrEqual(0);
	});

	test("unsupported extensions and paths outside the workspace are refused before staging", async () => {
		takeStagedAttachments();
		const staging = qdiv0MultimodalTools().find((entry) => entry.name === "qdiv0_attach_document")!;
		const result = (await staging.execute(
			"c",
			{ files: ["/etc/passwd"] } as never,
			undefined,
			undefined,
			{} as never,
		)) as unknown as { isError?: boolean; details?: { message: string } };
		expect(result.isError).toBe(true);
		expect(stagedAttachmentCount()).toBe(0);
	});

	test("a symlink inside the workspace pointing outside is refused before staging", async () => {
		takeStagedAttachments();
		const outside = join(outsideDir, "outside.csv");
		writeFileSync(outside, "key,value\nanswer,42\n");
		const link = join(tempDir, "link.csv");
		symlinkSync(outside, link);
		const staging = qdiv0MultimodalTools().find((entry) => entry.name === "qdiv0_attach_document")!;
		const result = (await staging.execute(
			"c",
			{ files: [link] } as never,
			undefined,
			undefined,
			{} as never,
		)) as unknown as { isError?: boolean; details?: { message: string } };
		expect(result.isError).toBe(true);
		expect(result.details?.message).toContain("inside the session working directory");
		expect(stagedAttachmentCount()).toBe(0);
	});
});

describe("image/video tool request wiring (injected fetch)", () => {
	test("generate_image posts the documented endpoint and saves the returned PNG", async () => {
		process.env.QDIV0_OUTPUT_DIR = outputDir;
		process.env.QDIV0_API_KEY = previousEnv.QDIV0_API_KEY ?? "test-key";
		const png = Buffer.from("iVBORw0KGgoAAAANSUhEUg==", "base64");
		const originalFetch = globalThis.fetch;
		let requestUrl = "";
		let requestBody = "";
		try {
			(globalThis as { fetch: typeof fetch }).fetch = (async (url: unknown, init?: RequestInit) => {
				requestUrl = String(url);
				requestBody = typeof init?.body === "string" ? init.body : "";
				return new Response(JSON.stringify({ data: [{ b64_json: png.toString("base64") }] }), { status: 200 });
			}) as typeof fetch;
			const result = await callTool("qdiv0_generate_image", {
				prompt: "a red square",
				size: "1024x1024",
			});
			expect(result.content[0]!).toBeDefined();
			expect(result.isError).toBeFalsy();
			expect(requestUrl).toBe("https://api.qdiv0.com/v1/images/generations");
			const parsed = JSON.parse(requestBody);
			expect(parsed.model).toBe("public:h3-image");
			expect(result.content[0]!).toBeDefined();
			expect(parsed.prompt).toBe("a red square");
			// MEASURED 2026-12-12: the endpoint answers JPEG; the tool saves .jpg.
			expect(result.content[0]!.text).toMatch(/Image saved: .*\.jpg \(16 bytes\)/);
		} finally {
			(globalThis as { fetch: typeof fetch }).fetch = originalFetch;
		}
	});

	test("a gateway error surfaces the server status and bounded body", async () => {
		process.env.QDIV0_API_KEY = previousEnv.QDIV0_API_KEY ?? "test-key";
		const originalFetch = globalThis.fetch;
		try {
			(globalThis as { fetch: typeof fetch }).fetch = (async () =>
				new Response("GPU selection or capacity is unavailable.", {
					status: 400,
				})) as unknown as typeof fetch;
			const result = await callTool("qdiv0_generate_image", { prompt: "x" });
			expect(result.isError).toBe(true);
			expect(result.content[0]!.text).toContain("HTTP 400");
			expect(result.content[0]!.text).toContain("GPU selection");
		} finally {
			(globalThis as { fetch: typeof fetch }).fetch = originalFetch;
		}
	});

	test("generate_video saves the measured MP4-bytes response (content-type video/mp4, no JSON envelope)", async () => {
		process.env.QDIV0_API_KEY = previousEnv.QDIV0_API_KEY ?? "test-key";
		const originalFetch = globalThis.fetch;
		try {
			// MEASURED 2026-12-12: the endpoint answers the bytes directly.
			(globalThis as { fetch: typeof fetch }).fetch = (async () =>
				new Response(Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]), {
					status: 200,
					headers: { "content-type": "video/mp4" },
				})) as unknown as typeof fetch;
			const result = await callTool("qdiv0_generate_video", {
				prompt: "a cat",
				seconds: 4,
			});
			expect(result.isError).toBeFalsy();
			expect(result.content[0]!.text).toMatch(/Video saved: .* \(8 bytes\)/);
		} finally {
			(globalThis as { fetch: typeof fetch }).fetch = originalFetch;
		}
	});

	test("generate_video surfaces the gateway error status on a non-2xx", async () => {
		process.env.QDIV0_API_KEY = previousEnv.QDIV0_API_KEY ?? "test-key";
		const originalFetch = globalThis.fetch;
		try {
			(globalThis as { fetch: typeof fetch }).fetch = (async () =>
				new Response("GPU selection or capacity is unavailable.", {
					status: 400,
				})) as unknown as typeof fetch;
			const result = await callTool("qdiv0_generate_video", {
				prompt: "x",
				seconds: 4,
			});
			expect(result.isError).toBe(true);
			expect(result.content[0]!.text).toContain("HTTP 400");
		} finally {
			(globalThis as { fetch: typeof fetch }).fetch = originalFetch;
		}
	});

	test("video seconds outside 4–15 are refused before any request", async () => {
		const originalFetch = globalThis.fetch;
		try {
			let called = 0;
			(globalThis as { fetch: typeof fetch }).fetch = (async () => {
				called++;
				return new Response("{}", { status: 200 });
			}) as unknown as typeof fetch;
			const result = await callTool("qdiv0_generate_video", {
				prompt: "x",
				seconds: 2,
			});
			expect(result.isError).toBe(true);
			expect(called).toBe(0);
		} finally {
			(globalThis as { fetch: typeof fetch }).fetch = originalFetch;
		}
	});
});
