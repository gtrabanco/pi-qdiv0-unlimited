/**
 * The profile's config file (`pi-qdiv0-config.json`) — a thin re-export of
 * pi-provider-core's profile-config module (issue #34; the core renamed the
 * module from qdiv0-config in 1.12.3).
 *
 * The core owns the file resolution (workspace ancestors upward, then pi's
 * agent dir; first found wins), the vocabulary (`defaultModel`, `router`,
 * `platform` sections) and every parsed shape. This package keeps the name
 * as the one import source for the router, the settings command and their
 * tests, so a π release that changes config parsing lands once, upstream.
 * The 1.12.3 export renames (`loadQdiv0Config` → `loadProfileConfig`,
 * `parseQdiv0Config` → `parseProfileConfig`, `Qdiv0Config` → `ProfileConfig`,
 * `QDIV0_CONFIG_FILE` → `PROFILE_CONFIG_FILE`) ride the core's deprecated
 * identity-true aliases until the rename sweep adopts the new names.
 */

import {
	type Qdiv0Config,
	type ResolvedRouterConfig,
	QDIV0_CONFIG_FILE,
	configFileName,
	configSearchPaths,
	loadQdiv0Config,
	parseAdmissionConfig,
	parsePlatformConfig,
	parseQdiv0Config,
	resolveRecommendedDefaultModel,
	resolveRouterConfig,
	DEFAULT_MODEL_AUTO,
	DEFAULT_MODEL_OFF,
	DEFAULT_ROUTER_CONFIG,
	PARANOID_MODE_VALUES,
} from "pi-provider-core";

export type {
	Qdiv0Config,
	ResolvedRouterConfig,
	RouterPolicy,
	ParanoidMode,
	AdmissionMode,
	AdmissionFileConfig,
	PlatformFileConfig,
} from "pi-provider-core";

export {
	DEFAULT_MODEL_AUTO,
	DEFAULT_MODEL_OFF,
	DEFAULT_ROUTER_CONFIG,
	PARANOID_MODE_VALUES,
	QDIV0_CONFIG_FILE,
	configFileName,
	configSearchPaths,
	loadQdiv0Config,
	parseAdmissionConfig,
	parsePlatformConfig,
	parseQdiv0Config,
	resolveRecommendedDefaultModel,
	resolveRouterConfig,
};
