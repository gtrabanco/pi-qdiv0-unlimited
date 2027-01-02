/**
 * QDivZero catalog access on pi-provider-core's seams (issue #34).
 *
 * This package is a catalog + identity layer: the generated snapshot
 * (`scripts/models.generated.ts`, measured facts in `scripts/manual-overrides.ts`)
 * is installed through the core's `setCatalogAccess` / `setCatalogMeta` at
 * extension load, and every core read (`baselineModels`, `resolveCatalog`,
 * the overlay, the debug report) answers from that seam. The core ships none
 * of this data by contract — it never imports a generated snapshot.
 *
 * The adapter answers the required `CatalogAdapter` questions with the honest
 * trivial implementations for this gateway:
 *
 * - `isDedicatedModelId` — the core's own prefix rule (`dedicated/<uuid>`); the
 *   QDivZero catalog declares no dedicated GPU endpoint.
 * - `responsesTwinBaseId` — no `-responses` twins are catalogued: every entry
 *   rides `openai-completions` (measured 2026-12-09).
 * - `chatCompletionsToolPolicyFor` — `keep` for every catalogued chat id. The
 *   measured limits live in the snapshot's compat/thinkingLevelMap; the
 *   special pins (`toolsNeverOnChat`, `toolsRequireEffortNone`, `twinBaseId`)
 *   are absent from every QDivZero row, so `keep` is the measured answer, not
 *   a default guess.
 * - `nonChatModelIds` — the generated classifier rows (the System One
 *   deciders): decision models never ride /chat/completions.
 */

import { readFileSync } from "node:fs";
import {
	type CatalogAccess,
	type CatalogSource,
	type CoreProfile,
	setCatalogAccess,
	setCatalogMeta,
} from "pi-provider-core";
import type { ClassifierModel } from "@earendil-works/pi-ai";
import type { Qdiv0GeneratedEntry } from "../src/catalog-entry.ts";
import { GENERATED_CATALOG_META, QDIV0_GENERATED_MODELS } from "../scripts/models.generated.ts";

export type { Qdiv0GeneratedEntry };

/**
 * The package's own manifest version — the 1.12.3 `packageVersion` seam: the
 * X-Pi-Provider header, the debug report's `versions.provider` and the
 * `--report` drafts name THIS package (`pi-qdiv0-unlimited@<version>`), not
 * the core. Read once at load from the manifest beside `src/`; an unreadable
 * manifest degrades to `undefined` and the core falls back to its own version
 * — attribution never breaks a load or a request (the core's contract).
 */
const PACKAGE_VERSION: string | undefined = (() => {
	try {
		const manifest: unknown = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf-8"));
		const version = (manifest as { version?: unknown }).version;
		return typeof version === "string" ? version : undefined;
	} catch {
		return undefined;
	}
})();

/**
 * The CoreProfile for this provider — the core's single parameter surface,
 * installed once by `activateProfile` at extension load. Every env family
 * (`QDIV0_*`, with `PI_CORE_*` aliases), sidecar name, settings file and log
 * tag resolves through it; `packageVersion` (the 1.12.3 seam) reports this
 * package's own manifest version in the attribution header. `signals.genericBadRequest`
 * is a measurement, not a default: the gateway's over-capacity 400 body
 * (probe 2026-12-09, 3/3 at ~280k tokens). The cold-jump signal is the core's
 * own constant.
 */
export const QDIV0_PROFILE: CoreProfile = {
	id: "qdiv0",
	name: "QDivZero",
	envPrefix: "QDIV0",
	sidecarPrefix: "qdiv0",
	logTag: "[pi-qdiv0-unlimited]",
	settingsFile: "pi-qdiv0-config.json",
	defaultBaseUrl: "https://api.qdiv0.com/v1",
	packageName: "pi-qdiv0-unlimited",
	packageVersion: PACKAGE_VERSION,
	signals: {
		genericBadRequest: "GPU selection or capacity is unavailable.",
	},
};

/**
 * Generated rows classified non-chat: the System One deciders. NOTE: the
 * catalog generator imports this map to refuse an image/video/audio override
 * in a chat position, so the classifier rows must NOT be listed here — they
 * are catalog entries of a different API (latin: `type: "classifier"`), not
 * excluded rows. The runtime chat/chat surface asks this same map and the
 * core's wrapper already keeps classifier rows out of every chat read via
 * their type. Empty-ish today: fill with `<id>: <reason>` if the gateway
 * grows a non-chat endpoint the snapshot must refuse.
 */
export const NON_CHAT_MODEL_IDS: Readonly<Record<string, string>> = Object.freeze(
	Object.fromEntries(
		QDIV0_GENERATED_MODELS.filter((entry) => entry.type === "classifier").map((entry) => [
			entry.id,
			"decision model (System One classifier, POST /systemone — excluded from every CHAT surface; the entry stays in the catalog as the classifier type)",
		]),
	),
);

/**
 * Install the catalog counterpart of the GeneratedModelEntry contract — the
 * generated MODEL ACCESS entry (model row 22) plus the three CatalogAdapter answers.
 * Called once at extension load BEFORE any core read.
 */
export function installQdiv0Catalog(): void {
	const access: CatalogAccess = {
		generatedModels: QDIV0_GENERATED_MODELS,
		nonChatModelIds: () => NON_CHAT_MODEL_IDS,
		isDedicatedModelId: (id) => id.startsWith("dedicated/"),
		responsesTwinBaseId: () => undefined,
		chatCompletionsToolPolicyFor: () => "keep",
	};
	setCatalogAccess(access);
	setCatalogMeta({
		source: GENERATED_CATALOG_META.source,
		fetchedAt: GENERATED_CATALOG_META.fetchedAt,
		modelCount: GENERATED_CATALOG_META.modelCount,
	});
}

/** The provider-binding source for every catalog conversion in this package. */
export const QDIV0_CATALOG_SOURCE: CatalogSource = {
	providerId: QDIV0_PROFILE.id,
	baseUrl: QDIV0_PROFILE.defaultBaseUrl,
};

/**
 * The generated CLASSIFIER catalog as pi-ai ClassifierModels (the System One
 * decider rows). A classifier entry answers typed questions over
 * POST {baseUrl}/systemone — never chat/completions — so it carries the
 * `typesafe-system-one` api and the classifier type, excluded from every
 * chat surface. The compat is Clef's measured image form: data URLs
 * (`imageInput: "images"`), opt-in header off (the router sends none).
 */
export function baselineClassifierModels(
	source: CatalogSource = QDIV0_CATALOG_SOURCE,
): ClassifierModel<"typesafe-system-one">[] {
	return QDIV0_GENERATED_MODELS.filter((entry) => entry.type === "classifier").map((entry) => {
		const model: ClassifierModel<"typesafe-system-one"> = {
			id: entry.id,
			name: entry.name,
			api: "typesafe-system-one",
			type: "classifier",
			provider: source.providerId,
			baseUrl: source.baseUrl,
			input: [...entry.input],
			cost: { ...entry.cost },
			contextWindow: entry.contextWindow,
			...(entry.inputLimits ? { inputLimits: structuredClone(entry.inputLimits) } : {}),
			compat: {
				imageInput: "images",
				sendImageOptInHeader: false,
			},
		};
		return model;
	});
}
