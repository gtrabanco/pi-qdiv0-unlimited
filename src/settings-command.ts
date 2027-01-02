/**
 * `/qdiv0-settings` — a thin alias over pi-provider-core's settings-menu
 * implementation (issue #34).
 *
 * The core owns the parametric menu framework, the config-file store and the
 * option vocabulary (`web_search`, `vector_db`, `paranoid`, `vector_top_k`,
 * `vector_allow_write`, `admission`); the platform resolvers ride the same
 * config through the core's `withProfilePlatformFeatures`. The names stay
 * exported here so the command's tests keep one import source.
 */

import {
	type SettingsCommandOptions,
	type SettingsWriteResult,
	buildSettingsMessage,
	registerSettingsCommand,
	resolveSettingsFile,
	settingsCommandName,
	settingsLine,
	writeSetting,
} from "pi-provider-core";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export type { SettingsCommandOptions, SettingsWriteResult as Qdiv0SettingsWriteResult };
export { settingsLine };

/**
 * The line `/qdiv0-settings help` prints and the command name the profile
 * derives (`qdiv0-settings`). Lazily resolved: a module-level read would
 * touch the active profile before `activateProfile()` ran.
 */
export function settingsUsageLine(): string {
	return settingsLine();
}

export function settingsCommandNameForProfile(): string {
	return settingsCommandName();
}

/** Kept as a lazy accessor under the historical constant-style name. */
export function SETTINGS_USAGE_LINE(): string {
	return settingsLine();
}

export function SETTINGS_COMMAND_NAME(): string {
	return settingsCommandName();
}

export function resolveQdiv0SettingsFile(workspaceRoot: string, agentDir: string | undefined = undefined) {
	return resolveSettingsFile(workspaceRoot, agentDir);
}

export function writeQdiv0Setting(
	workspaceRoot: string,
	key: string,
	value: string,
	agentDir: string | undefined = undefined,
): SettingsWriteResult {
	return writeSetting(workspaceRoot, key, value, agentDir);
}

export function buildQdiv0SettingsMessage(resolved: ReturnType<typeof resolveSettingsFile>): string {
	return buildSettingsMessage(resolved);
}

/** Register `/qdiv0-settings` on pi hosts with `registerCommand` (no-op elsewhere). */
export function registerQdiv0SettingsCommand(pi: ExtensionAPI, options: SettingsCommandOptions = {}): void {
	registerSettingsCommand(pi, options);
}
