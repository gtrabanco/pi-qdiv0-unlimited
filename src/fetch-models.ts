/**
 * Runtime model catalog for QDivZero — the public catalog re-export of
 * pi-provider-core plus the generated snapshot install (issue #34).
 *
 * This package owns the DATA (scripts/models.generated.ts, measured in
 * scripts/manual-overrides.ts); the core owns the MACHINERY: the committed
 * snapshot × live `/models` merge, the read-time overlay (issues #19/#65),
 * the measured pins and the catalog seams. The snapshot is installed through
 * setCatalogAccess in src/qdiv0-catalog.ts at extension load; every function
 * below answers from that seam.
 *
 * Catalog scope (decided 2026-12-09, unchanged): only ids the generated
 * catalog declares are registered as chat models. A live chat id outside the
 * catalog is reported (`unknown`) and a non-chat id (`nonChat`) is excluded —
 * the row's own capabilities classify it. pi's models.json composes above the
 * provider for anyone who wants a tier with hand-declared capabilities.
 */

// pi-provider-core resolves through the pi extension loader's bare-root alias at runtime.
import {
	type CatalogSource,
	type GeneratedModelEntry,
	type OverlayEntry,
	DEFAULT_MODELS_TIMEOUT_MS,
	applyOverlay,
	baselineModels,
	buildOverlayMap,
	generatedCatalogMeta,
	generatedModels,
	isDedicatedModelId,
	overlayGeneratedCapabilities,
	resolveCatalog,
	toModel,
} from "pi-provider-core";
import type { Model } from "@earendil-works/pi-ai";

export type { CatalogSource, GeneratedModelEntry, Model, OverlayEntry };
export {
	DEFAULT_MODELS_TIMEOUT_MS,
	applyOverlay,
	baselineModels,
	buildOverlayMap,
	generatedCatalogMeta,
	generatedModels,
	isDedicatedModelId,
	overlayGeneratedCapabilities,
	resolveCatalog,
	toModel,
};
export { GENERATED_CATALOG_META, QDIV0_GENERATED_MODELS } from "../scripts/models.generated.ts";
export { baselineClassifierModels, installQdiv0Catalog, NON_CHAT_MODEL_IDS, QDIV0_PROFILE } from "./qdiv0-catalog.ts";
