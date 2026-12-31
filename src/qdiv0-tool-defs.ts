/**
 * QDivZero native multimodal tool definitions — four `pi.registerTool()`
 * tools exposing the 2026-12-12 launch surface (https://qdiv0.com/es/blog/nuevos-modelos-ia-pdf-busqueda-web/):
 *
 *   - qdiv0_generate_image  — H3 Image, POST /v1/images/generations
 *   - qdiv0_edit_image      — H3 Image, POST /v1/images/edits (multipart)
 *   - qdiv0_generate_video  — H3 Lite, POST /v1/videos (480p/768p, 4–15 s)
 *   - qdiv0_attach_document — stage a PDF/DOCX/PPTX/XLSX/CSV `file` part
 *                             (file.filename + raw base64 file.file_data) for the next chat
 *                             request (10 files / 50 MiB per request, 4 MiB
 *                             extracted-Markdown cap on the gateway side)
 *
 * Exposure: generate_video is `deferred` (rare, slow, credit-heavy);
 * the image tools are `deferred` too — they cost 20–80 credits per call, so
 * they must never load into the system prompt by default. attach_document is
 * `direct` (cheap, and the model cannot know a file is attachable otherwise).
 *
 * Every result crosses the transcript boundary capped (8 KiB text); errors
 * carry the server's bounded body. Tests pin payload shapes with injected
 * fetch — no network (test/network-guard.ts).
 */

import { isAbsolute } from "node:path";
import type { AgentToolResult, ToolDefinition, ToolLoadout } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import {
	capText,
	fetchImageBytes,
	firstImageFrom,
	readLocalFile,
	qdiv0Bytes,
	qdiv0Json,
	writeOutputBytes,
} from "./qdiv0-tools.ts";
import { activeParanoidMode, paranoidImagePolicy } from "./privacy-mode.ts";

/** The slice of the tool-execution context the privacy gate asks through. */
interface PrivacyAskContext {
	hasUI?: boolean;
	ui?: { confirm?: (title: string, message: string) => Promise<boolean> };
}

interface ToolErrorDetails {
	error: true;
	message: string;
}

type Qdiv0ToolResult = AgentToolResult<ToolErrorDetails | undefined>;

/**
 * The deferred QDivZero tools — not declared while inactive, reachable through
 * `tool_search` (activate) or a codemode script. A direct call to one before
 * it is active would otherwise fail with a bare `Tool <name> not found`; this
 * text (pi 1.11 `ToolDefinition.directCallError`) tells the model where it is.
 */
const DEFERRED_QDIV0_TOOLS = new Set(["qdiv0_generate_image", "qdiv0_edit_image", "qdiv0_generate_video"]);

function qdiv0DirectCallError(toolName: string, loadout: ToolLoadout): string | undefined {
	if (!DEFERRED_QDIV0_TOOLS.has(toolName)) return undefined;
	// A tool activated earlier in the same turn (by tool_search in a
	// sequential batch) is declared but still missing from the request the
	// model is answering; it answers on the next turn without help here.
	if (loadout.declared.some((tool) => tool.name === toolName)) return undefined;
	return (
		`Tool ${toolName} is a deferred QDivZero tool (it spends AI Credits per call): ` +
		`call tool_search to activate it first, or call it from a codemode script as ` +
		`await tools.${toolName}(args)`
	);
}

/** Execute wrapper: cap every text the conversation will see. */
function wrapResult(result: { content: { type: "text"; text: string }[]; isError?: boolean }): Qdiv0ToolResult {
	return {
		details: undefined,
		...result,
		content: result.content.map((part) => ({
			type: "text" as const,
			text: capText(part.text),
		})),
	} as Qdiv0ToolResult;
}

function errorResult(error: unknown): Qdiv0ToolResult {
	const message = error instanceof Error ? error.message : String(error);
	return {
		content: [
			{
				type: "text",
				text: capText(`QDivZero tool failed: ${message.replace(/^QDivZero tool failed: /, "")}`),
			},
		],
		isError: true,
		details: { error: true, message: capText(message) },
	};
}

/**
 * Image/video requests do not carry `x-paranoid` (QDivZero masks only the
 * chat/responses endpoints — confirmed 2026-12-30, issue #43). The policy is
 * a warning with an ask: confirm through `ctx.ui.confirm`, and decline when
 * the answer is no. `QDIV0_PARANOID_IMAGES=allow` skips the ask and sends;
 * `block` skips the ask and refuses. Without a UI to ask, the default `ask`
 * refuses (never sends unmasked by accident).
 */
async function privacyBlockedResult(ctx: PrivacyAskContext | undefined): Promise<Qdiv0ToolResult | undefined> {
	const mode = activeParanoidMode();
	if (!mode) return undefined;
	const policy = paranoidImagePolicy();
	if (policy === "allow") return undefined;
	const blocked = (): Qdiv0ToolResult =>
		errorResult(
			`QDivZero tool blocked: privacy mode (${mode}) is active, but QDivZero does not mask image or video requests — ` +
				"the prompt and source image would be sent unmasked. Turn privacy mode off (/qdiv0-settings paranoid off or unset QDIV0_PARANOID) to use this tool.",
		);
	if (policy === "block") return blocked();
	const confirm = ctx?.hasUI === true && typeof ctx.ui?.confirm === "function" ? ctx.ui.confirm : undefined;
	if (!confirm) return blocked();
	const proceed = await confirm(
		"Privacy mode is on",
		`QDivZero does not mask image or video requests — the prompt and source image would be sent unmasked. Send anyway? ` +
			"(QDIV0_PARANOID_IMAGES=allow skips this question; block refuses without asking.)",
	);
	if (proceed) return undefined;
	return errorResult(
		`QDivZero tool cancelled: privacy mode (${mode}) is active and QDivZero does not mask image or video requests — ` +
			"the prompt and source image would have been sent unmasked.",
	);
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp"]);

function extOf(path: string): string {
	return path.split(".").pop()?.toLowerCase() ?? "";
}

// ── parameter schemas ──────────────────────────────────────────────────────

const GENERATE_IMAGE_PARAMS = Type.Object({
	prompt: Type.String({ description: "What the image should show" }),
	size: Type.Optional(
		Type.String({
			description:
				'W×H in pixels, e.g. "1024x1024". The pricing tiers are up to 1,048,576 / 4,194,304 / 16,777,216 / 20,000,000 px; larger areas cost more credits (20–80 credits/image)',
		}),
	),
	outputName: Type.Optional(Type.String({ description: "Optional base name for the saved image file" })),
});

const EDIT_IMAGE_PARAMS = Type.Object({
	prompt: Type.String({ description: "The edit to apply to the image" }),
	file: Type.String({
		description: "Absolute path to the source image (png/jpg/webp) inside this session's working directory",
	}),
	outputName: Type.Optional(Type.String({ description: "Optional base name for the saved image file" })),
});

const GENERATE_VIDEO_PARAMS = Type.Object({
	prompt: Type.String({ description: "What the clip should show" }),
	resolution: Type.Optional(
		Type.Union([Type.Literal("480p"), Type.Literal("768p")], {
			description: "Clip resolution. Default 480p (11.5 credits/s); 768p costs 18.4 credits/s",
		}),
	),
	seconds: Type.Optional(Type.Number({ description: "Clip duration, 4–15 seconds" })),
	firstFrame: Type.Optional(
		Type.String({
			description: "Optional absolute path to an image whose aspect ratio starts the clip",
		}),
	),
	wait: Type.Optional(
		Type.Boolean({
			description: "Poll an asynchronous job until the URL is ready. Default true",
		}),
	),
});

const ATTACH_DOCUMENT_PARAMS = Type.Object({
	files: Type.Array(Type.String(), {
		minItems: 1,
		description:
			"Absolute paths of the documents (pdf/docx/pptx/xlsx/csv) to attach to the next chat request, inside this session's working directory",
	}),
	note: Type.Optional(
		Type.String({
			description: "Optional instruction shown to the model next to the attachments",
		}),
	),
});

/** The staged attachment queue the chat path consumes (see index.ts). */
export interface StagedAttachment {
	filename: string;
	fileData: string;
	bytes: number;
}

/** Module-level stage, emptied by `takeStagedAttachments()`. */
let staged: StagedAttachment[] = [];

/** Per-request gateway limits (launch post 2026-12-12). */
export const MAX_ATTACHMENTS_PER_REQUEST = 10;
export const MAX_ATTACHMENT_TOTAL_BYTES = 50 * 1024 * 1024;

/** Drain the staged attachments (the chat path calls this once per request). */
export function takeStagedAttachments(): StagedAttachment[] {
	const taken = staged;
	staged = [];
	return taken;
}

/** Attachments currently staged. */
export function stagedAttachmentCount(): number {
	return staged.length;
}

// ── tool definitions ───────────────────────────────────────────────────────

/** All four native multimodal tools, in registration order. */
export function qdiv0MultimodalTools(): ToolDefinition[] {
	return [
		{
			name: "qdiv0_generate_image",
			label: "QDivZero Image Generation",
			description:
				"Generate an image from a text prompt with H3 Image (QDivZero POST /v1/images/generations). Writes the image under QDIV0_OUTPUT_DIR (default ~/qdiv0-output) and returns the saved path and size. Measured 2026-12-12: 22.275 credits at 746k px (the pricing page tiers start at 20.047 for <=1,048,576 px) — call only when the user asks for an image. While privacy mode is active it warns and asks for confirmation (QDIV0_PARANOID_IMAGES=allow skips the ask; block refuses): QDivZero does not mask image/video requests.",
			parameters: GENERATE_IMAGE_PARAMS,
			exposure: "deferred",
			annotations: { destructiveHint: false },
			directCallError: qdiv0DirectCallError,
			execute: async (_toolCallId, params: Static<typeof GENERATE_IMAGE_PARAMS>, signal, _onUpdate, ctx) => {
				const blocked = await privacyBlockedResult(ctx);
				if (blocked) return blocked;
				try {
					const body: Record<string, unknown> = {
						model: "public:h3-image",
						prompt: params.prompt,
					};
					if (params.size) body.size = params.size;
					const payload = await qdiv0Json({
						path: "/images/generations",
						body,
						signal,
					});
					const image = firstImageFrom(payload);
					if (!image)
						return errorResult(`the response carried no image data: ${JSON.stringify(payload).slice(0, 200)}`);
					const bytes = image.remoteUrl ? await fetchImageBytes(image.remoteUrl, signal) : image.bytes;
					const saved = writeOutputBytes(
						params.outputName ? params.outputName.replace(/[^\w.-]+/g, "-") : "qdiv0-image",
						"jpg",
						bytes,
					);
					return wrapResult({
						content: [
							{
								type: "text",
								text: `Image saved: ${saved.path} (${saved.bytes} bytes)`,
							},
						],
					});
				} catch (error) {
					return errorResult(error);
				}
			},
		},
		{
			name: "qdiv0_edit_image",
			label: "QDivZero Image Edit",
			description:
				"Edit an existing image with H3 Image (QDivZero POST /v1/images/edits). The source file must be an absolute path (png/jpg/webp) inside this session's working directory. Writes the edited image under QDIV0_OUTPUT_DIR and returns the saved path. Measured 2026-12-12: 74.746 credits at 746k px (far above the pricing page tier's 24.417) — call only when the user asks for an edit. While privacy mode is active it warns and asks for confirmation (QDIV0_PARANOID_IMAGES=allow skips the ask; block refuses): QDivZero does not mask image/video requests.",
			parameters: EDIT_IMAGE_PARAMS,
			exposure: "deferred",
			annotations: { destructiveHint: false },
			directCallError: qdiv0DirectCallError,
			execute: async (_toolCallId, params: Static<typeof EDIT_IMAGE_PARAMS>, signal, _onUpdate, ctx) => {
				const blocked = await privacyBlockedResult(ctx);
				if (blocked) return blocked;
				try {
					if (!isAbsolute(params.file)) throw new Error("file must be an absolute path");
					const ext = extOf(params.file);
					if (!IMAGE_EXTENSIONS.has(ext))
						throw new Error(`unsupported image extension "${ext}" (png/jpg/jpeg/webp only)`);
					const bytes = readLocalFile(params.file, 50 * 1024 * 1024);
					const form = new FormData();
					form.append("model", "public:h3-image");
					form.append("prompt", params.prompt);
					form.append("image", new Blob([new Uint8Array(bytes)]), params.file.split("/").pop() ?? "image.png");
					const payload = await qdiv0Json({
						path: "/images/edits",
						form,
						signal,
					});
					const image = firstImageFrom(payload);
					if (!image)
						return errorResult(`the response carried no image data: ${JSON.stringify(payload).slice(0, 200)}`);
					const outBytes = image.remoteUrl ? await fetchImageBytes(image.remoteUrl, signal) : image.bytes;
					const saved = writeOutputBytes(
						params.outputName ? params.outputName.replace(/[^\w.-]+/g, "-") : "qdiv0-edit",
						"jpg",
						outBytes,
					);
					return wrapResult({
						content: [
							{
								type: "text",
								text: `Edited image saved: ${saved.path} (${saved.bytes} bytes)`,
							},
						],
					});
				} catch (error) {
					return errorResult(error);
				}
			},
		},
		{
			name: "qdiv0_generate_video",
			label: "QDivZero Video Generation",
			description:
				"Generate a short video clip with H3 Lite (QDivZero POST /v1/videos), 4–15 seconds at 480p or 768p. Downloads the clip under QDIV0_OUTPUT_DIR and returns the saved path. Measured 2026-12-12: a 4 s 480p clip costs 63.889 credits (≈ 15.97/s, above the page's 11.5/s) — call only when the user explicitly asks for a video. While privacy mode is active it warns and asks for confirmation (QDIV0_PARANOID_IMAGES=allow skips the ask; block refuses): QDivZero does not mask image/video requests.",
			parameters: GENERATE_VIDEO_PARAMS,
			exposure: "deferred",
			annotations: { destructiveHint: false },
			directCallError: qdiv0DirectCallError,
			execute: async (_toolCallId, params: Static<typeof GENERATE_VIDEO_PARAMS>, signal, _onUpdate, ctx) => {
				const blocked = await privacyBlockedResult(ctx);
				if (blocked) return blocked;
				try {
					const body: Record<string, unknown> = {
						model: "public:h3-lite",
						prompt: params.prompt,
					};
					if (params.resolution) body.resolution = params.resolution;
					if (params.seconds !== undefined) {
						if (params.seconds < 4 || params.seconds > 15) throw new Error("seconds must be between 4 and 15");
						body.seconds = params.seconds;
					}
					if (params.firstFrame) {
						const frame = readLocalFile(params.firstFrame, 50 * 1024 * 1024);
						body.first_frame = Buffer.from(frame).toString("base64");
					}
					// MEASURED 2026-12-12: the endpoint answers the MP4 bytes directly
					// (content-type: video/mp4) — no JSON envelope, no job id.
					let bytes: Uint8Array;
					try {
						bytes = await qdiv0Bytes({ path: "/videos", body, signal });
					} catch (videoError) {
						return errorResult(videoError);
					}
					if (bytes.byteLength === 0) return errorResult("the video response was empty");
					const saved = writeOutputBytes("qdiv0-video", "mp4", bytes);
					return wrapResult({
						content: [
							{
								type: "text",
								text: `Video saved: ${saved.path} (${saved.bytes} bytes)`,
							},
						],
					});
				} catch (error) {
					return errorResult(error);
				}
			},
		},
		{
			name: "qdiv0_attach_document",
			label: "QDivZero Document Attachment",
			description:
				"Attach one or more documents (pdf, docx, pptx, xlsx, csv) to the next chat request as gateway `file` parts. The gateway extracts text and tables to Markdown (joint 4 MiB cap, counted inside the context window). Per request: up to 10 files and 50 MiB decoded in total. Files must be absolute paths inside this session's working directory. Cheap staging call — no credits until the next chat.",
			parameters: ATTACH_DOCUMENT_PARAMS,
			exposure: "direct",
			annotations: { destructiveHint: false },
			directCallError: qdiv0DirectCallError,
			execute: async (_toolCallId, params: Static<typeof ATTACH_DOCUMENT_PARAMS>, _signal, _onUpdate, _ctx) => {
				try {
					const totalBytes = staged.reduce((sum, item) => sum + item.bytes, 0);
					const room = MAX_ATTACHMENTS_PER_REQUEST - staged.length;
					if (params.files.length > room)
						throw new Error(
							`only ${room} attachment slot(s) left before the ${MAX_ATTACHMENTS_PER_REQUEST}-per-request limit`,
						);
					const stagedNow: string[] = [];
					let running = totalBytes;
					for (const file of params.files) {
						const ext = extOf(file);
						if (!["pdf", "docx", "pptx", "xlsx", "csv"].includes(ext))
							throw new Error(`unsupported document extension "${ext}" (pdf/docx/pptx/xlsx/csv only)`);
						const bytes = readLocalFile(file, MAX_ATTACHMENT_TOTAL_BYTES);
						if (running + bytes.byteLength > MAX_ATTACHMENT_TOTAL_BYTES)
							throw new Error(`attaching "${file}" would exceed the ${MAX_ATTACHMENT_TOTAL_BYTES} per-request total`);
						running += bytes.byteLength;
						staged = [
							...staged,
							{
								filename: file.split("/").pop() ?? "document",
								fileData: Buffer.from(bytes).toString("base64"),
								bytes: bytes.byteLength,
							},
						];
						stagedNow.push(`${file} (${bytes.byteLength} bytes)`);
					}
					return wrapResult({
						content: [
							{
								type: "text",
								text: `Staged ${stagedNow.length} document(s) for the next chat request${params.note ? ` — ${params.note}` : ""}:\n${stagedNow.join("\n")}${params.note ? "" : "\nReply to the user normally; the attachments ride the next model call."}`,
							},
						],
					});
				} catch (error) {
					return errorResult(error);
				}
			},
		},
	];
}
