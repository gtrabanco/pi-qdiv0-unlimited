/**
 * Profile activation for the pi-provider-core seams under test (issue #34).
 *
 * The core's modules read env, sidecar names and the config file name through
 * the ACTIVE profile — a read without one throws by design. The extension
 * entrypoint activates `QDIV0_PROFILE` once at load; a test file that touches
 * a core seam activates and deactivates around itself with these helpers.
 */

import { activateProfile, deactivateProfile } from "pi-provider-core";
import { QDIV0_PROFILE } from "../src/qdiv0-catalog.ts";

let holders = 0;

export function activateQdiv0ProfileForTest(): void {
	holders += 1;
	if (holders === 1) activateProfile(QDIV0_PROFILE);
}

export function deactivateQdiv0ProfileForTest(): void {
	holders = Math.max(0, holders - 1);
	if (holders === 0) deactivateProfile();
}
