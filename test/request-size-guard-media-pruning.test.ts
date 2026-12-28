/**
 * ACCEPTANCE TESTS — request-size guard: prune already-answered tool-result media.
 *
 * Measured wedge (2026-12-24, PI WEB sessions 01a2a8d1-8b47-… / 01a2a8b0-8ee0-…):
 * a QA loop read video frames as tool-result images; the frames accumulated on
 * `tool` role messages (3.3 / 2.8 / 1.8 MB of base64), the serialized request
 * reached 8.0 MB, and every turn failed terminally with the size error — but
 * the error never changed the wire bytes, so every "continue" failed again the
 * same way. pi's compaction cannot help: it fires on the token window (it
 * fired at 115,951 tokens of a 1M window here) and keeps the media.
 *
 * The fix: when the payload exceeds the size limit, prune image content parts
 * from `tool` role messages (media the model already received and answered),
 * replace each with a short text marker, rebuild immutably and re-measure. The
 * request ships when pruning fits it; it still fails fast — with the byte
 * count — when pruning cannot save it. User-attached images are direct user
 * content and are never pruned.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AssistantMessage, ProviderStreams } from "@earendil-works/pi-ai";
import { isContextOverflow } from "@earendil-works/pi-ai/utils/overflow";
import { isRetryableAssistantError } from "@earendil-works/pi-ai/utils/retry";

import {
	RequestSizeLimitError,
	WITHOUT_MEDIA_LIMIT_MARKER,
	WITHOUT_USER_MEDIA_LIMIT_MARKER,
	QDIV0_PRUNE_USER_MEDIA_ENV,
	pruneOldestUserMedia,
	pruneToolResultMedia,
	resolvePruneUserMedia,
	withRequestSizeGuard,
} from "../src/request-size-guard.ts";

// ── helpers ──────────────────────────────────────────────────────────────

let scratchDirs: string[] = [];
function scratch(): string {
	const dir = mkdtempSync(join(tmpdir(), "qdiv0-media-prune-"));
	scratchDirs.push(dir);
	return dir;
}
beforeEach(() => {
	scratchDirs = [];
});
afterEach(() => {
	for (const dir of scratchDirs) rmSync(dir, { recursive: true, force: true });
});

/**
 * The pi-ai PREVIEW shape of a read-image tool result (content array on the
 * `tool` message itself). The real serializer never produces this — kept so
 * the tool-message pruning pass stays covered — wire-shape tests use
 * `toolImageResultWire` below.
 */
function toolImageResult(
	images: number,
	text = "Read image file /tmp/qaq/f5.12.png [image/png]",
): Record<string, unknown> {
	const content: Array<Record<string, unknown>> = [{ type: "text", text }];
	for (let i = 0; i < images; i++) {
		content.push({ type: "image_url", image_url: { url: `data:image/png;base64,${"A".repeat(images * 400)}` } });
	}
	return { role: "tool", tool_call_id: "call_1", content };
}

/**
 * The REAL pi-ai wire shape (dist/api/openai-completions.js, toolResult branch
 * — session 01a2a920 proved the preview shape never ships): the tool message's
 * content is a plain STRING and the image bytes ride a SYNTHESIZED `user`
 * message appended after the tool result. Returns the three-message run:
 * assistant tool_call, string tool result, synthesized user carrying
 * `imageCount` images of ~`imageBytes` base64 bytes each.
 */
function toolImageResultWire(imageCount: number, imageBytes: number, fill = "A"): Array<Record<string, unknown>> {
	return [
		{
			role: "assistant",
			content: null,
			tool_calls: [{ id: "call_1", type: "function", function: { name: "read", arguments: "{}" } }],
		},
		{ role: "tool", tool_call_id: "call_1", content: "Read image file /tmp/chk-s1.png [image/png]" },
		{
			role: "user",
			content: [
				{ type: "text", text: "Attached image(s) from tool result:" },
				...Array.from({ length: imageCount }, () => ({
					type: "image_url",
					image_url: { url: `data:image/png;base64,${fill.repeat(imageBytes)}` },
				})),
			],
		},
	];
}

/** The pi-ai synthesized-user lead text — the pruning recognizer pins it. */
const SYNTHESIZED_TOOL_MEDIA_LEAD = "Attached image(s) from tool result:";

/** An image riding USER content — direct user attachment, never pruned. */
function userImageResult(): Record<string, unknown> {
	return {
		role: "user",
		content: [
			{ type: "text", text: "look" },
			{ type: "image_url", image_url: { url: "data:image/png;base64,AAA" } },
		],
	};
}

const bytesOf = (payload: unknown): number => Buffer.byteLength(JSON.stringify(payload) ?? "", "utf8");

/** A scripted api feeding `feed` through onPayload, exactly as pi-ai does. */
function scriptedApi(feed: unknown, send?: (payload: unknown) => void): ProviderStreams {
	return {
		stream: async (_model: never, _context: never, streamOptions: { onPayload?: unknown } | undefined) => {
			const opts = (streamOptions ?? {}) as Record<string, unknown>;
			const onPayload = opts.onPayload as ((p: unknown, m: unknown) => unknown) | undefined;
			const next = await onPayload?.(feed, { id: "m" });
			// pi-ai keeps the original params when the hook returns undefined.
			send?.(next === undefined ? feed : next);
			return { role: "assistant", provider: "qdiv0", api: "openai-completions", model: "m" } as AssistantMessage;
		},
	} as unknown as ProviderStreams;
}

type Captured = { shipped: unknown } | { error: unknown };

async function capturedPayload(
	payload: Record<string, unknown>,
	options: { maxBytes?: number; pruneUserMedia?: boolean } = {},
): Promise<Captured> {
	let shipped: unknown;
	const api = scriptedApi(payload, (p) => {
		shipped = p;
	});
	const wrapped = withRequestSizeGuard(api, {
		maxBytes: options.maxBytes ?? 100_000,
		pruneUserMedia: options.pruneUserMedia,
	});
	let captured: unknown;
	let thrown: unknown;
	try {
		await wrapped.stream(
			{ id: "m" } as never,
			{ messages: [] } as never,
			{
				onPayload: (p: unknown) => {
					captured = p;
				},
			} as never,
		);
	} catch (error) {
		thrown = error;
	}
	if (thrown !== undefined) return { error: thrown as unknown };
	if (captured === undefined) return { error: new Error("onPayload never ran") };
	return { shipped };
}

// ── the pruning contract ─────────────────────────────────────────────────

describe("request-size guard: tool-result media pruning", () => {
	test("an oversize payload whose bulk is tool-result images SHIPS after pruning, with a marker", async () => {
		const big = "B".repeat(65_000);
		const withMedia = {
			model: "m",
			messages: [{ role: "tool", tool_call_id: "call_1", content: [{ type: "text", text: big }] }, toolImageResult(50)],
		};
		expect(bytesOf(withMedia)).toBeGreaterThan(100_000);
		const shipped = await capturedPayload(withMedia, { maxBytes: 100_000 });
		if ("error" in shipped) throw new Error(`expected the pruned request to ship, got: ${String(shipped.error)}`);
		const messages = (shipped.shipped as { messages: Array<Record<string, unknown>> }).messages;
		const tool = messages.filter((m) => m.role === "tool");
		for (const message of tool) {
			const content = message.content as Array<Record<string, unknown>>;
			expect(content.every((part) => part.type === "text")).toBe(true);
		}
		// The image-bearing tool result carries the marker next to its real text.
		const pruned = tool[1] as { content: Array<Record<string, unknown>> };
		expect(pruned.content.some((part) => String(part.text ?? "").includes(WITHOUT_MEDIA_LIMIT_MARKER))).toBe(true);
	});

	describe("request-size guard: the REAL pi-ai wire shape (session 01a2a920)", () => {
		test("the synthesized user message loses its image parts and the request SHIPS", async () => {
			const payload = {
				model: "m",
				messages: [{ role: "user", content: "extrae un frame" }, ...toolImageResultWire(1, 130_000)],
			};
			expect(bytesOf(payload)).toBeGreaterThan(100_000);
			const shipped = await capturedPayload(payload, { maxBytes: 100_000 });
			if ("error" in shipped) throw new Error(`expected ship: ${String(shipped.error)}`);
			const out = (shipped.shipped as { messages: Array<Record<string, unknown>> }).messages;
			// The string-content tool message survives untouched.
			expect((out[2] as { content: string }).content).toBe("Read image file /tmp/chk-s1.png [image/png]");
			// The synthesized user message now carries only text parts.
			const synth = out[3] as { role: string; content: Array<Record<string, unknown>> };
			expect(synth.role).toBe("user");
			expect(synth.content.every((part) => part.type === "text")).toBe(true);
			expect(synth.content.some((part) => String(part.text ?? "").includes(WITHOUT_MEDIA_LIMIT_MARKER))).toBe(true);
			expect(bytesOf(shipped.shipped)).toBeLessThanOrEqual(100_000);
		});

		test("a user message NOT matching the synthesized lead keeps its images (user attachment)", async () => {
			const payload = {
				model: "m",
				messages: [
					{ role: "user", content: "extrae un frame" },
					{
						role: "assistant",
						content: null,
						tool_calls: [{ id: "call_1", type: "function", function: { name: "read", arguments: "{}" } }],
					},
					{ role: "tool", tool_call_id: "call_1", content: "Read image file /tmp/x.png [image/png]" },
					{
						role: "user",
						content: [
							{ type: "text", text: "mira esta captura que te adjunto" },
							{ type: "image_url", image_url: { url: `data:image/png;base64,${"A".repeat(130_000)}` } },
						],
					},
				],
			};
			// Nothing prunable under the strict match (the attachment text differs), so the
			// payload stays over the limit and fails fast — but the FAILING case must still
			// prove the attachment was not the pruned part: assert via the pruner directly.
			const pruned = pruneToolResultMedia(payload);
			const out = (pruned as typeof payload).messages;
			const attachment = out[3] as { content: Array<Record<string, unknown>> };
			expect(attachment.content.some((part) => part.type === "image_url")).toBe(true);
			// And the full guard behavior: terminal error, not a ship.
			const result = await capturedPayload(payload, { maxBytes: 100_000 });
			if (!("error" in result)) throw new Error("a non-matching user attachment cannot save the request");
			expect(result.error).toBeInstanceOf(RequestSizeLimitError);
		});

		test("adjacency guard: the synthesized lead text without a preceding tool message is NOT pruned", () => {
			const payload = {
				model: "m",
				messages: [
					{
						role: "user",
						content: [
							{ type: "text", text: "Attached image(s) from tool result:" },
							{ type: "image_url", image_url: { url: `data:image/png;base64,${"A".repeat(130_000)}` } },
						],
					},
				],
			};
			expect(pruneToolResultMedia(payload)).toBe(payload);
		});

		test("REPLAY of the measured wedge (2 video frames, 6.46 MB): ships after pruning", async () => {
			const second = toolImageResultWire(1, 3_000_000, "B");
			const secondAssistant = second[0] as { tool_calls: Array<{ id: string }> };
			if (secondAssistant?.tool_calls?.[0]) secondAssistant.tool_calls[0].id = "call_2";
			const secondTool = second[1] as { tool_call_id: string } | undefined;
			if (secondTool) secondTool.tool_call_id = "call_2";
			const payload = {
				model: "unlimited:z.ai/glm-5.3-flash",
				messages: [
					{ role: "user", content: "extrae un frame" },
					...toolImageResultWire(1, 3_100_000),
					{ role: "assistant", content: "siguiente frame" },
					...second,
					{ role: "user", content: "se ve muy simple y feo" },
				],
			};
			expect(bytesOf(payload)).toBeGreaterThan(4_500_000);
			const shipped = await capturedPayload(payload, { maxBytes: 4_500_000 });
			if ("error" in shipped) throw new Error(`wedge replay must ship after pruning: ${String(shipped.error)}`);
			const out = (shipped.shipped as { messages: Array<Record<string, unknown>> }).messages;
			const userImages = out.filter((m) => {
				if (m.role !== "user" || !Array.isArray(m.content)) return false;
				return m.content.some((part) => part.type === "image_url");
			});
			expect(userImages.length).toBe(0);
			expect(bytesOf(shipped.shipped)).toBeLessThanOrEqual(4_500_000);
		});
	});

	test("the model's history keeps the tool text and assistant/user turns intact after pruning", async () => {
		const payload = {
			model: "m",
			messages: [
				{ role: "user", content: "go" },
				{
					role: "assistant",
					content: null,
					tool_calls: [{ id: "call_1", type: "function", function: { name: "t", arguments: "{}" } }],
				},
				toolImageResult(50),
				userImageResult(),
			],
		};
		const shipped = await capturedPayload(payload, { maxBytes: 100_000 });
		if ("error" in shipped) throw new Error(`expected ship: ${String(shipped.error)}`);
		const messages = (shipped.shipped as { messages: Array<Record<string, unknown>> }).messages;
		// The tool result lost its image and carries the marker next to its real text.
		const tool = messages[2] as { content: Array<Record<string, unknown>> };
		expect(tool.content.every((part) => part.type === "text")).toBe(true);
		expect(tool.content.some((part) => String(part.text ?? "").includes("Read image file /tmp/qaq/f5.12.png"))).toBe(
			true,
		);
		expect(tool.content.some((part) => String(part.text ?? "").includes(WITHOUT_MEDIA_LIMIT_MARKER))).toBe(true);
		// The USER image survives untouched — only tool-result media is the wedge's bulk.
		const user = messages[3] as { content: Array<Record<string, unknown>> };
		expect(user.content.some((part) => part.type === "image_url")).toBe(true);
	});

	test("a payload whose bulk is text over the limit still fails fast with the counting error", async () => {
		const payload = { model: "m", messages: [{ role: "user", content: "T".repeat(150_000) }] };
		const result = await capturedPayload(payload, { maxBytes: 100_000 });
		if (!("error" in result)) throw new Error("expected a terminal size error for non-prunable bulk");
		const raw = result.error as unknown;
		if (!(raw instanceof RequestSizeLimitError)) throw new Error("the error must be a RequestSizeLimitError");
		const error = raw;
		expect(error.payloadBytes).toBeGreaterThan(100_000);
		// Wording stays terminal: NOT retryable, NOT a false overflow.
		expect(isRetryableAssistantError(error as unknown as never)).toBe(false);
		expect(isContextOverflow(error as unknown as never)).toBe(false);
	});

	test("an under-limit payload passes through byte-identical — no pruning when it fits", async () => {
		const payload = { model: "m", messages: [toolImageResult(5)] };
		const shipped = await capturedPayload(payload, { maxBytes: 100_000 });
		if ("error" in shipped) throw new Error(String(shipped.error));
		expect(shipped.shipped).toEqual(payload);
	});

	test("the marker and the still-over error message never read as a retryable 5xx", async () => {
		const pattern = /(?<![a-z0-9])(?:429|500|502|503|504|520|524|525)(?![a-z0-9])/i;
		expect(pattern.test(WITHOUT_MEDIA_LIMIT_MARKER)).toBe(false);
		const payload = { model: "m", messages: [{ role: "user", content: "T".repeat(150_000) }] };
		const result = await capturedPayload(payload, { maxBytes: 100_000 });
		if ("error" in result) expect(pattern.test(String(result.error))).toBe(false);
	});

	test("pruning is repeated: media piled over several tool turns all go, one request fits", async () => {
		const payload = {
			model: "m",
			messages: [
				{ role: "user", content: "qa the frames" },
				toolImageResult(90),
				{ role: "tool", tool_call_id: "call_2", content: toolImageResult(90).content },
				{ role: "tool", tool_call_id: "call_3", content: toolImageResult(90).content },
			],
		};
		expect(bytesOf(payload)).toBeGreaterThan(100_000);
		const shipped = await capturedPayload(payload, { maxBytes: 100_000 });
		if ("error" in shipped) throw new Error(`expected ship: ${String(shipped.error)}`);
		const messages = (shipped.shipped as { messages: Array<Record<string, unknown>> }).messages;
		const tool = messages.filter((m) => m.role === "tool");
		expect(tool.length).toBe(3);
		for (const message of tool) {
			const content = message.content as Array<Record<string, unknown>>;
			expect(content.every((part) => part.type === "text")).toBe(true);
		}
	});

	test("pruneToolResultMedia handles the pi transcript image shape (bare data blocks) and never mutates the input", () => {
		const payload = {
			model: "m",
			messages: [
				{
					role: "tool",
					tool_call_id: "call_1",
					content: [
						{ type: "text", text: "frame" },
						{ type: "image", data: "A".repeat(80_000), mimeType: "image/png" },
					],
				},
			],
		};
		const pruned = pruneToolResultMedia(payload) as typeof payload;
		const content = (pruned.messages[0] as { content: Array<Record<string, unknown>> }).content;
		expect(content.every((part) => part.type === "text")).toBe(true);
		expect(bytesOf(pruned)).toBeLessThan(2_000);
		// The input payload object is never mutated.
		expect((payload.messages[0] as { content: Array<unknown> }).content.length).toBe(2);
	});
});

describe("request-size guard: opt-in progressive user-media pruning (fix 3)", () => {
	test("by default an oversize payload with only user media fails fast (opt-in is OFF)", async () => {
		const payload = {
			model: "m",
			messages: [
				{ role: "user", content: "look at this" },
				{
					role: "user",
					content: [
						{ type: "text", text: "and this" },
						{ type: "image_url", image_url: { url: `data:image/png;base64,${"A".repeat(130_000)}` } },
					],
				},
			],
		};
		const result = await capturedPayload(payload, { maxBytes: 100_000 });
		if (!("error" in result)) throw new Error("user media must not be pruned without opt-in");
		expect(result.error).toBeInstanceOf(RequestSizeLimitError);
	});

	test("with the explicit option the OLDEST user media is pruned and the newest kept", async () => {
		const oldest = {
			role: "user",
			content: [
				{ type: "text", text: "older image" },
				{ type: "image_url", image_url: { url: `data:image/png;base64,${"A".repeat(70_000)}` } },
			],
		};
		const newest = {
			role: "user",
			content: [
				{ type: "text", text: "newer image" },
				{ type: "image_url", image_url: { url: `data:image/png;base64,${"B".repeat(70_000)}` } },
			],
		};
		const payload = { model: "m", messages: [{ role: "user", content: "go" }, oldest, newest] };
		expect(bytesOf(payload)).toBeGreaterThan(100_000);
		const shipped = await capturedPayload(payload, { maxBytes: 100_000, pruneUserMedia: true });
		if ("error" in shipped) throw new Error(`expected ship with opt-in: ${String(shipped.error)}`);
		const out = (shipped.shipped as { messages: Array<Record<string, unknown>> }).messages;
		const first = out[1] as { content: Array<Record<string, unknown>> };
		const last = out[2] as { content: Array<Record<string, unknown>> };
		expect(first.content.some((part) => String(part.text ?? "").includes(WITHOUT_USER_MEDIA_LIMIT_MARKER))).toBe(true);
		expect(first.content.some((part) => part.type === "image_url")).toBe(false);
		// The NEWEST user media survives.
		expect(last.content.some((part) => part.type === "image_url")).toBe(true);
		expect(bytesOf(shipped.shipped)).toBeLessThanOrEqual(100_000);
	});

	test("pruneOldestUserMedia alone is a pass-through under the limit and never mutates the input", () => {
		const payload = {
			model: "m",
			messages: [
				{
					role: "user",
					content: [
						{ type: "text", text: "tiny" },
						{ type: "image_url", image_url: { url: "data:image/png;base64,AAA" } },
					],
				},
			],
		};
		expect(pruneOldestUserMedia(payload, 100_000)).toBe(payload);
		const withMedia = {
			model: "m",
			messages: [
				{
					role: "user",
					content: [
						{ type: "text", text: "big" },
						{ type: "image_url", image_url: { url: `data:image/png;base64,${"A".repeat(20_000)}` } },
					],
				},
			],
		};
		const pruned = pruneOldestUserMedia(withMedia, 1_000) as typeof withMedia;
		expect(pruned).not.toBe(withMedia);
		expect((withMedia.messages[0] as { content: Array<unknown> }).content.length).toBe(2);
	});

	test("resolvePruneUserMedia: explicit option wins, env turns it on, default is off", () => {
		const previous = process.env[QDIV0_PRUNE_USER_MEDIA_ENV];
		try {
			delete process.env[QDIV0_PRUNE_USER_MEDIA_ENV];
			expect(resolvePruneUserMedia()).toBe(false);
			process.env[QDIV0_PRUNE_USER_MEDIA_ENV] = "1";
			expect(resolvePruneUserMedia()).toBe(true);
			expect(resolvePruneUserMedia({ pruneUserMedia: false })).toBe(false);
			process.env[QDIV0_PRUNE_USER_MEDIA_ENV] = "true";
			expect(resolvePruneUserMedia()).toBe(true);
		} finally {
			if (previous === undefined) delete process.env[QDIV0_PRUNE_USER_MEDIA_ENV];
			else process.env[QDIV0_PRUNE_USER_MEDIA_ENV] = previous;
		}
	});
});

test("a real attachment matching the pi-ai caption must not bypass the size error", async () => {
	const data = "A".repeat(4096);
	const payload = { messages: toolImageResultWire(1, data.length) };
	const context = {
		messages: [
			{ role: "assistant", content: [{ type: "toolCall", id: "call_1", name: "read", arguments: {} }] },
			{
				role: "toolResult",
				toolCallId: "call_1",
				toolName: "read",
				content: [{ type: "text", text: payload.messages[1]!.content }],
			},
			{
				role: "user",
				content: [
					{ type: "text", text: SYNTHESIZED_TOOL_MEDIA_LEAD },
					{ type: "image", mimeType: "image/png", data },
				],
			},
		],
	};
	const api = withRequestSizeGuard(scriptedApi(payload), { maxBytes: 2048, pruneUserMedia: false });
	const send = async () => await api.stream({ id: "m" } as never, context as never, {});
	await expect(send()).rejects.toBeInstanceOf(RequestSizeLimitError);
});
