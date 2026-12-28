/**
 * The QDivZero generated-entry type (issue #34).
 *
 * The core's `GeneratedModelEntry` is the provider-agnostic contract; this
 * file is the SINGLE source of the QDivZero extension of it — the two fields
 * this catalog measures and the core's shared shape leaves provider-specific:
 *
 * - `type: "classifier"` — the System One deciders (clef rows). Decision
 *   models never ride /chat/completions; pi serves them under the classifier
 *   type and the catalog adapter answers them through `nonChatModelIds`.
 * - `inputLimits` — the measured image limits: `maxPerRequest` on the
 *   classifiers (32 on clef-2, 4 on clef-flash, probe 2026-12-22) and the
 *   policy resize ceiling on image-input chat models (the request-size
 *   protection, fix 2 of the 2026-12-24 wedge session).
 *
 * Consumers:
 * - `scripts/generate-models.ts` types the emitted snapshot with it.
 * - `scripts/models.generated.ts` re-imports it (no circular definition: this
 *   module imports only from the core).
 * - `src/fetch-models.ts` re-exports the pair as this package's catalog types.
 */

import type { GeneratedModelEntry } from "pi-provider-core";

export type { GeneratedModelEntry };

export interface Qdiv0GeneratedEntry extends GeneratedModelEntry {
	type?: "chat" | "classifier";
	inputLimits?: {
		images?: { maxPerRequest?: number; resize?: { maxBytes?: number } };
	};
}
