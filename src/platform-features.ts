/**
 * QDivZero request-path additions on top of pi-provider-core's platform
 * features.
 *
 * Platform tools (web search / retrieval), paranoid headers and the core's
 * attachment drain are the core's (`withProfilePlatformFeatures` from
 * pi-provider-core). This module owns only the one measured surface the core
 * publishes no producer for: the staged-attachment queue drained by
 * `qdiv0_attach_document` onto the LAST user message as gateway `file` parts
 * (`file.filename` + raw base64 `file.file_data`), with drain-empties-on-
 * first-request semantics.
 */

import type { ProviderStreams } from "@earendil-works/pi-ai";
import { isObject } from "./value-utils.ts";
import { stagedAttachmentCount, takeStagedAttachments } from "./qdiv0-tool-defs.ts";

/**
 * Append the attachments staged by `qdiv0_attach_document` to the LAST user
 * message as gateway `file` parts. The stage drains into the first request
 * that carries them or that has no user message to attach to (a later request
 * then re-attaches — the stage never leaks into a request the user did not
 * ask for). Returns the payload unchanged when nothing is staged.
 */
export function appendStagedAttachments(payload: unknown): { payload: unknown; filenames: string[] } {
	if (stagedAttachmentCount() === 0 || !isObject(payload)) return { payload, filenames: [] };
	const messages = payload.messages;
	if (!Array.isArray(messages)) return { payload, filenames: [] };

	let lastUser = -1;
	for (let index = messages.length - 1; index >= 0; index -= 1) {
		const message = messages[index];
		if (isObject(message) && message.role === "user") {
			lastUser = index;
			break;
		}
	}
	if (lastUser < 0) return { payload, filenames: [] };

	const attachments = takeStagedAttachments();
	const current = messages[lastUser] as Record<string, unknown>;
	const content = Array.isArray(current.content)
		? current.content
		: typeof current.content === "string" && current.content.length > 0
			? [{ type: "text", text: current.content }]
			: [];
	const parts = attachments.map((attachment) => ({
		type: "file",
		file: {
			filename: attachment.filename,
			file_data: attachment.fileData,
		},
	}));
	const base =
		content.length > 0 ? content : [{ type: "text", text: "Read the attached document(s) and answer about them." }];
	const next = [...messages];
	next[lastUser] = { ...current, content: [...base, ...parts] };
	return { payload: { ...payload, messages: next }, filenames: attachments.map((a) => a.filename) };
}

/**
 * Wrap a provider api so every request carries the staged attachments. The
 * wrapper stays passive when the stage is empty: no `onPayload` is installed,
 * so platform tools/headers keep riding the core's `withProfilePlatformFeatures`
 * without interference.
 */
export function withQdiv0StagedAttachments(api: ProviderStreams): ProviderStreams {
	const withAttachments = <TOptions extends object | undefined>(options: TOptions): TOptions => {
		if (stagedAttachmentCount() === 0) return options;
		const next = { ...(options ?? {}) } as Record<string, unknown>;
		const userOnPayload = next.onPayload as ((payload: unknown, model: unknown) => unknown) | undefined;
		next.onPayload = async (payload: unknown, model: unknown) => {
			const userResult = typeof userOnPayload === "function" ? await userOnPayload(payload, model) : undefined;
			return appendStagedAttachments(userResult ?? payload).payload;
		};
		return next as TOptions;
	};

	return {
		...api,
		stream: (model, context, options) => api.stream(model, context, withAttachments(options)),
		streamSimple: (model, context, options) => api.streamSimple(model, context, withAttachments(options)),
	};
}
