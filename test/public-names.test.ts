/** The names this package exports for core functions that have another name in the core. */
import { expect, test } from "bun:test";
import * as core from "pi-provider-core";
import { QDIV0_CONFIG_FILE as routerConfigFile } from "../src/auto-router.ts";
import { createNanCompatibleProvider } from "../src/index.ts";
import { loadQdiv0Config, parseQdiv0Config, QDIV0_CONFIG_FILE, type Qdiv0Config } from "../src/qdiv0-config.ts";

test("the package's own names resolve to the core's functions", () => {
	expect(createNanCompatibleProvider).toBe(core.createOpenAICompatibleProvider);
	expect(loadQdiv0Config).toBe(core.loadProfileConfig);
	expect(parseQdiv0Config).toBe(core.parseProfileConfig);
	expect(QDIV0_CONFIG_FILE).toBe(core.PROFILE_CONFIG_FILE);
	expect(routerConfigFile).toBe(core.PROFILE_CONFIG_FILE);
});

test("Qdiv0Config is the core's config type", () => {
	const config: Qdiv0Config = { defaultModel: "off" } satisfies core.ProfileConfig;
	expect(core.parseProfileConfig(JSON.stringify(config))).toEqual(config);
});
