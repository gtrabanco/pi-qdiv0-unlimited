/**
 * QDivZero platform features on the core's request path (issue #34).
 *
 * The environment resolvers and the tool/header injection are the core's
 * (`resolvePlatformToolConfig`, `resolveParanoidHeaders`,
 * `appendPlatformTools`). This package owns the one measured surface the
 * core does not carry: the staged-attachment drain for
 * `qdiv0_attach_document` — the core's own attachment queue has no exported
 * producer in 1.12.1, so the stage the tool fills is drained here onto the
 * LAST user message (the same "file parts on the last user turn" contract,
 * with the drain-empties-on-first-request semantics the doc pins).
 */

import type { ProviderStreams } from "@earendil-works/pi-ai";
import { appendPlatformTools, resolveParanoidHeaders, resolvePlatformToolConfig } from "pi-provider-core";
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
		filename: attachment.filename,
		file_data: `data:application/octet-stream;base64,${attachment.fileData}`,
	}));
	const base =
		content.length > 0 ? content : [{ type: "text", text: "Read the attached document(s) and answer about them." }];
	const next = [...messages];
	next[lastUser] = { ...current, content: [...base, ...parts] };
	return { payload: { ...payload, messages: next }, filenames: attachments.map((a) => a.filename) };
}

/**
 * Wrap a provider api so every request carries (in order, innermost first)
 * the staged attachments, then the platform tools, then the paranoid headers.
 * The wrapper stays passive when every gate is off: no `onPayload`, no
 * headers — a request-paying injection is never installed implicitly.
 */
export function withQdiv0PlatformFeatures(api: ProviderStreams): ProviderStreams {
	const withFeatures = <TOptions extends object | undefined>(options: TOptions): TOptions => {
		const headers = resolveParanoidHeaders();
		const config = resolvePlatformToolConfig();
		const next = { ...(options ?? {}) } as Record<string, unknown>;
		if (headers)
			next.headers = { ...(isObject(options) && isObject(options.headers) ? options.headers : {}), ...headers };

		const needsPayload = config.tools.length > 0 || stagedAttachmentCount() > 0;
		if (next.onPayload || needsPayload) {
			const userOnPayload = next.onPayload as ((payload: unknown, model: unknown) => unknown) | undefined;
			next.onPayload = async (payload: unknown, model: unknown) => {
				const userResult = typeof userOnPayload === "function" ? await userOnPayload(payload, model) : undefined;
				let working = userResult ?? payload;
				const staged = appendStagedAttachments(working);
				working = staged.payload;
				if (config.tools.length > 0) working = appendPlatformTools(working, config);
				return working;
			};
		}
		return next as TOptions;
	};

	return {
		...api,
		stream: (model, context, options) => api.stream(model, context, withFeatures(options)),
		streamSimple: (model, context, options) => api.streamSimple(model, context, withFeatures(options)),
	};
}
