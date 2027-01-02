/**
 * The profile's config file (`pi-qdiv0-config.json`) — a thin re-export of
 * pi-provider-core's profile-config module (issue #34).
 *
 * The core owns the file resolution (workspace ancestors upward, then pi's
 * agent dir; first found wins), the vocabulary (`defaultModel`, `router`,
 * `platform` sections) and every parsed shape. This package keeps the name
 * as the one import source for the router, the settings command and their
 * tests, so a π release that changes config parsing lands once, upstream.
 * `loadQdiv0Config`, `parseQdiv0Config`, `Qdiv0Config` and `QDIV0_CONFIG_FILE`
 * are this package's names for the core's `loadProfileConfig`,
 * `parseProfileConfig`, `ProfileConfig` and `PROFILE_CONFIG_FILE`.
 */

import {
	type ProfileConfig,
	type ResolvedRouterConfig,
	PROFILE_CONFIG_FILE,
	configFileName,
	configSearchPaths,
	loadProfileConfig,
	parseAdmissionConfig,
	parsePlatformConfig,
	parseProfileConfig,
	resolveRecommendedDefaultModel,
	resolveRouterConfig,
	DEFAULT_MODEL_AUTO,
	DEFAULT_MODEL_OFF,
	DEFAULT_ROUTER_CONFIG,
	PARANOID_MODE_VALUES,
} from "pi-provider-core";

export type {
	ProfileConfig as Qdiv0Config,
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
	PROFILE_CONFIG_FILE as QDIV0_CONFIG_FILE,
	configFileName,
	configSearchPaths,
	loadProfileConfig as loadQdiv0Config,
	parseAdmissionConfig,
	parsePlatformConfig,
	parseProfileConfig as parseQdiv0Config,
	resolveRecommendedDefaultModel,
	resolveRouterConfig,
};
