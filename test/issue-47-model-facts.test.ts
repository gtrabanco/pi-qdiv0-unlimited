/**
 * Issue #47 — the exported, typed, provenance-carrying model-facts catalog.
 *
 * These tests are the acceptance corpus for the public export: they assert the
 * shipped surface (export path, key set, immutability), that the carried cells
 * are the generated catalog's own values, the documented matrix for the eight
 * new facts (each traced to `https://qdiv0.com/en/docs/unlimited/` or a dated
 * measurement already recorded in the repo), and that no cell can be added
 * without a provenance id.
 */

import { describe, expect, test } from "bun:test";
import { QDIV0_GENERATED_MODELS } from "../scripts/models.generated.ts";
import { MANUAL_OVERRIDES } from "../scripts/manual-overrides.ts";
import { MODEL_FACTS } from "../scripts/model-facts.ts";
import {
	QDIV0_ENDPOINT_FACTS,
	QDIV0_FACT_SOURCES,
	QDIV0_MODEL_FACTS,
	QDIV0_MODEL_FACTS_META,
} from "../src/model-facts.ts";
import { buildModelFacts, FACT_CELLS, overrideFieldKeys, type Qdiv0ModelFacts } from "../src/model-facts-core.ts";
import { NON_CHAT_MODEL_IDS } from "../src/fetch-models.ts";
import * as packageEntry from "../src/index.ts";

/** The exact key set of one entry. Anything added here is new public surface. */
const ENTRY_KEYS = [
	"billingClass",
	"cacheMode",
	"coldCeilingTokens",
	"compat",
	"contextWindow",
	"cost",
	"id",
	"input",
	"maxTokens",
	"maxTokensSemantics",
	"name",
	"notes",
	"parallelToolCalls",
	"provenance",
	"reasoning",
	"reasoningEffortValues",
	"structuredOutput",
	"thinkingBudget",
	"thinkingLevelMap",
	"toolCalling",
].sort();

/** Model ids the catalog ships, and only those, are facts. */
const CATALOG_IDS = QDIV0_GENERATED_MODELS.map((entry) => entry.id).sort();

interface ExpectedFacts {
	toolCalling: Qdiv0ModelFacts["toolCalling"];
	maxTokensSemantics: Qdiv0ModelFacts["maxTokensSemantics"];
	thinkingBudget: Qdiv0ModelFacts["thinkingBudget"];
	cacheMode: Qdiv0ModelFacts["cacheMode"];
	billingClass: Qdiv0ModelFacts["billingClass"];
	structuredOutput: Qdiv0ModelFacts["structuredOutput"];
}

/**
 * The documented matrix. Provenance lives in the module source table; each row
 * here is the value a consumer reads.
 *
 * - toolCalling: docs capabilities wording — "Tool calling (XML format)" on
 *   qwen3.8-flash, qwen3.6 and gemma4, "Tool calling (function calling)" on the
 *   other ten (`https://qdiv0.com/docs/models`, checked 2026-11-23).
 * - maxTokensSemantics: docs say the output budget "is used exactly as you send
 *   it on every model … Reasoning tokens are spent from that same budget";
 *   qwen3.8-max is the documented "max_tokens only bounds the visible answer"
 *   model. qwen3.8-flash is rows-bounded too, measured 2026-11-18 (issue #36:
 *   max_tokens=64 → completion_tokens=64), which beats the stale docs sentence.
 * - thinkingBudget: honoured (hard 1–32768 cap) on qwen3.6/gemma4/qwen3.8-flash,
 *   explicitly not honoured on qwen3.8-max, outside the contract elsewhere.
 * - cacheMode: a per-model cache rate is published in the QDivZero model guide for
 *   every model except qwen3.6 and gemma4, and no opt-in parameter exists.
 * - billingClass: the docs' "credits · larger model" row.
 * - structuredOutput: documented json_object/json_schema per model; silence is
 *   `unmeasured`.
 */
const EXPECTED: Readonly<Record<string, ExpectedFacts>> = {
	"unlimited:qwen/qwen-3.8-27b": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		structuredOutput: "unmeasured",
	},
	"unlimited:qwen/qwen3.6-35b": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		structuredOutput: "unmeasured",
	},
	"unlimited:qwen/qwen4-35b": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		structuredOutput: "unmeasured",
	},
	"unlimited:fusion": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		structuredOutput: "unmeasured",
	},
	"unlimited:z.ai/glm-5.3-flash": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "unmeasured",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		structuredOutput: "unmeasured",
	},
	// Inkling 2 Small: 2026-12-22 battery measured max_tokens bounding the
	// total (max_tokens 64 + effort high → finish_reason length, ct 64).
	"subscription:thinkingmachines/inkling-2-small": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		structuredOutput: "unmeasured",
	},
	// The 2026-12-17 DeepSeek snapshot measured max_tokens bounding the total
	// (max_tokens 64 + effort high → finish_reason length, ct 64).
	"subscription:deepseek/deepseek-v4.1-flash-1214": {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "credit-standard",
		structuredOutput: "unmeasured",
	},
	// The plan's credit-priced rows: same measured tool protocol, billing from
	// the standard credit pool (the credits endpoint's per-Mtok rates).
	...Object.fromEntries(
		[
			"subscription:amazon/ergo-1.0",
			"subscription:deepseek/deepseek-v4-flash-0731",
			"subscription:deepseek/deepseek-v4.1-flash",
			"subscription:deepseek/deepseek-v4.1-flash-1017",
			"subscription:moonshotai/kimi-k3",
			"subscription:moonshotai/kimi-k3.1-pro",
			"subscription:openai/gpt-6-astra",
			"subscription:openai/gpt-6-luna",
			"subscription:openai/gpt-6.1-sol",
			"subscription:openai/gpt-6.1-terra",
			"subscription:openai/gpt-6.2-astra",
			"subscription:openai/gpt-6.2-sol",
			"subscription:openai/gpt-6.3-astra",
			"subscription:qwen/qwen4-35-max-context",
			"subscription:z.ai/glm-5.3",
			"subscription:z.ai/glm-5.3-flash",
			"subscription:z.ai/glm-5.4",
		].map((id) => [
			id,
			{
				toolCalling: "openai-tools",
				maxTokensSemantics: "unmeasured",
				thinkingBudget: "unmeasured",
				cacheMode: "unmeasured",
				billingClass: "credit-standard",
				structuredOutput: "unmeasured",
			} as ExpectedFacts,
		]),
	),
};

const factsById = QDIV0_MODEL_FACTS as Readonly<Record<string, Qdiv0ModelFacts>>;
const catalogById = new Map(QDIV0_GENERATED_MODELS.map((entry) => [entry.id, entry]));

/** Run a mutation attempt, tolerating both strict-mode throws and silent no-ops. */
function attempt(mutation: () => void): void {
	try {
		mutation();
	} catch {
		// Strict mode throws TypeError on a frozen target; that is the expected path.
	}
}

describe("public export (S19, S20)", () => {
	test("the package entry point exposes the catalog, its meta and the endpoint facts", () => {
		const entry = packageEntry as unknown as Record<string, unknown>;
		expect(entry.QDIV0_MODEL_FACTS).toBe(QDIV0_MODEL_FACTS);
		expect(entry.QDIV0_MODEL_FACTS_META).toBe(QDIV0_MODEL_FACTS_META);
		expect(entry.QDIV0_ENDPOINT_FACTS).toBe(QDIV0_ENDPOINT_FACTS);
	});

	test("one entry per catalog chat model, keyed by id, no non-chat id", () => {
		expect(Object.keys(QDIV0_MODEL_FACTS).sort()).toEqual(CATALOG_IDS);
		// The plan catalog: 8 unlimited ids (5 base + the three LoRA adapters
		// measured 2026-12-17/12-22; issue #34 relaxed the -hermes/-opencode
		// exclusions — the package is catalog-only and both edges were
		// measured), the 21 subscription ids
		// (19 chat rows after the 2026-12-22 refresh — adding
		// inkling-2-small and qwen4-35-max-context — + the
		// subscription:cloudflare/clef-2 classifier row), the System One
		// deciders the decision router resolves (classifier rows, never in
		// /model), and public:clef-2 (the preferred decider, 2026-12-12 launch
		// also a classifier row) for 30 entries. The plan's
		// embedding/whisper/image/audio rows are not chat models and stay out.
		expect(CATALOG_IDS).toHaveLength(30);
		for (const id of CATALOG_IDS) {
			// The chat-facts set covers every catalogued row INCLUDING the
			// classifier deciders (their facts record the System One shape);
			// `nonChatModelIds` classifies the classifier rows out of the CHAT
			// surface, which is a different axis — the classifier facts carry
			// the billingClass/toolCalling facts a consumer needs.
			expect(factsById[id]!.id).toBe(id);
		}
	});

	test("the entry key set is pinned: facts only, no policy and no pi Model plumbing", () => {
		for (const id of CATALOG_IDS) {
			expect(Object.keys(factsById[id]!).sort(), `${id} key set`).toEqual(ENTRY_KEYS);
			for (const forbidden of ["api", "baseUrl", "provider", "type", "rateLimit", "concurrency", "price"]) {
				expect(Object.hasOwn(factsById[id]!, forbidden), `${id} must not carry ${forbidden}`).toBe(false);
			}
		}
	});

	test("the catalog is serializable exactly as read (no undefined cells)", () => {
		for (const id of CATALOG_IDS) {
			expect(JSON.parse(JSON.stringify(factsById[id]!))).toEqual(factsById[id]);
		}
	});
});

describe("carried cells mirror the generated catalog (S7, S8, S9)", () => {
	for (const id of CATALOG_IDS) {
		test(`${id} carries the catalog's own capability values`, () => {
			const entry = catalogById.get(id)!;
			const facts = factsById[id]!;
			expect(facts.contextWindow).toBe(entry.contextWindow);
			expect(facts.maxTokens).toBe(entry.maxTokens);
			expect(facts.cost).toEqual(entry.cost);
			expect(facts.input).toEqual(entry.input);
			expect(facts.reasoning).toBe(entry.reasoning);
			expect(facts.reasoningEffortValues).toEqual(entry.reasoningEffortValues ?? []);
			expect(facts.thinkingLevelMap).toEqual(entry.thinkingLevelMap ?? {});
			expect(facts.compat).toEqual(entry.compat!);
			expect(facts.name).toBe(entry.name);
		});
	}
});

describe("documented capability matrix (S10-S17, S21)", () => {
	for (const [id, expected] of Object.entries(EXPECTED)) {
		test(`${id} matches the documented facts`, () => {
			const facts = factsById[id]!;
			expect(facts.toolCalling, `${id} toolCalling`).toBe(expected.toolCalling);
			expect(facts.maxTokensSemantics, `${id} maxTokensSemantics`).toBe(expected.maxTokensSemantics);
			expect(facts.thinkingBudget, `${id} thinkingBudget`).toBe(expected.thinkingBudget);
			expect(facts.cacheMode, `${id} cacheMode`).toBe(expected.cacheMode);
			expect(facts.billingClass, `${id} billingClass`).toBe(expected.billingClass);
			expect(facts.structuredOutput, `${id} structuredOutput`).toBe(expected.structuredOutput);
		});
	}

	test("every chat model ships a documented tool protocol (no unmeasured cell)", () => {
		for (const id of CATALOG_IDS) {
			if (factsById[id]!.toolCalling === "unmeasured") {
				// A classifier never sends a tools array: the three classifier
				// rows (clef-flash, both clef-2 tier keys) carry no claim.
				expect(id, `${id} unmeasured toolCalling must be a classifier`).toMatch(/clef/);
				continue;
			}
			expect(["openai-tools", "xml"]).toContain(factsById[id]!.toolCalling);
		}
	});

	test("parallelToolCalls stays unmeasured everywhere: nothing was measured", () => {
		for (const id of CATALOG_IDS) {
			expect(factsById[id]!.parallelToolCalls, `${id} parallelToolCalls`).toBe("unmeasured");
		}
	});

	test("billingClass splits the plan: quota-only on unlimited ids, credit-standard on the plan's credit-priced rows", () => {
		for (const id of CATALOG_IDS) {
			const expected = id.startsWith("unlimited:") ? "quota-only" : "credit-standard";
			expect(factsById[id]!.billingClass, `${id} billingClass`).toBe(expected);
		}
		expect(CATALOG_IDS.filter((id) => factsById[id]!.billingClass === "credit-larger")).toEqual([]);
	});
});

describe("over-context signal (endpoint facts, S22)", () => {
	test("no model claims a per-model cold ceiling", () => {
		for (const id of CATALOG_IDS) {
			expect(factsById[id]!.coldCeilingTokens, `${id} coldCeilingTokens`).toBe("unmeasured");
		}
	});

	test("the measured endpoint-wide signal ships separately with its date and scope", () => {
		expect(QDIV0_ENDPOINT_FACTS.overContextSignal).toBe("GPU selection or capacity is unavailable.");
		expect(QDIV0_ENDPOINT_FACTS.overContextMeasuredAt).toBe("2026-12-09");
		expect(QDIV0_ENDPOINT_FACTS.overContextScope).toMatch(/NOT a per-model capability/i);
		expect(QDIV0_ENDPOINT_FACTS.overContextSources).toContain("2026-12-09");
		expect(QDIV0_ENDPOINT_FACTS.rateLimitHeaders).toContain("x-ratelimit-remaining");
		expect(Object.isFrozen(QDIV0_ENDPOINT_FACTS)).toBe(true);
	});
});

describe("provenance per cell (S5)", () => {
	test("every cell carries a source id from the closed set, and only cells do", () => {
		for (const id of CATALOG_IDS) {
			const provenance = factsById[id]!.provenance;
			expect(Object.keys(provenance).sort(), `${id} provenance keys`).toEqual([...FACT_CELLS].sort());
			for (const cell of FACT_CELLS) {
				expect(Object.hasOwn(QDIV0_FACT_SOURCES, provenance[cell]), `${id}.${cell} source id`).toBe(true);
			}
		}
	});

	test("every source id resolves to a citation a consumer can check", () => {
		// Direct sources name their URL or a dated measurement; the override id
		// resolves through the entry's own notes, which is where the generated
		// catalog keeps that provenance string; "none" must say it is no source
		// at all.
		const notePointers = new Set(["override"]);
		for (const [id, citation] of Object.entries(QDIV0_FACT_SOURCES)) {
			if (notePointers.has(id)) {
				expect(citation, `${id} citation points into the entry notes`).toContain("notes");
			} else if (id === "none") {
				expect(citation, "none citation").toMatch(/^no source:/);
			} else {
				expect(citation, `${id} citation`).toMatch(/https?:\/\/|\d{4}-\d{2}-\d{2}/);
			}
		}
	});

	test('an unmeasured new-fact cell is sourced as "none", never as a document', () => {
		for (const id of CATALOG_IDS) {
			const facts = factsById[id]!;
			for (const cell of FACT_CELLS) {
				const value = facts[cell];
				if (value !== "unmeasured" || cell === "coldCeilingTokens") continue;
				expect(facts.provenance[cell], `${id}.${cell}`).toBe("none");
			}
		}
	});

	test("the documented matrix cites the docs and the measurement, not a guess", () => {
		expect(factsById["unlimited:qwen/qwen4-35b"]!.provenance.toolCalling).toBe("measured-1209");
		expect(factsById["unlimited:qwen/qwen4-35b"]!.provenance.maxTokensSemantics).toBe("measured-1209");
		expect(factsById["unlimited:fusion"]!.provenance.maxTokensSemantics).toBe("none");
		expect(factsById["unlimited:fusion"]!.provenance.cacheMode).toBe("none");
		for (const id of CATALOG_IDS) {
			expect(factsById[id]!.provenance.billingClass, `${id} billing source`).toBe("catalog-cost");
			expect(factsById[id]!.provenance.coldCeilingTokens, `${id} cold ceiling source`).toBe("none");
		}
	});

	test("carried cells point at their real origin (override and the shared constants)", () => {
		// Every catalog model pins its context window and modalities in
		// MANUAL_OVERRIDES (measured 2026-12-09).
		expect(factsById["unlimited:z.ai/glm-5.3-flash"]!.provenance.contextWindow).toBe("override");
		expect(factsById["unlimited:z.ai/glm-5.3-flash"]!.provenance.input).toBe("override");
		expect(factsById["unlimited:fusion"]!.provenance.contextWindow).toBe("override");
		// compat is the shared QDIV0_COMPAT constant; no model overrides it.
		expect(factsById["unlimited:fusion"]!.provenance.compat).toBe("compat");
		// cost is the pinned-zero shared decision (unlimited tier bills no credits).
		expect(factsById["unlimited:fusion"]!.provenance.cost).toBe("catalog-cost");
	});

	test("the meta exposes the citation table a consumer needs to resolve a cell", () => {
		expect(QDIV0_MODEL_FACTS_META.sources).toBe(QDIV0_FACT_SOURCES);
		expect(QDIV0_MODEL_FACTS_META.source).toBe("scripts/manual-overrides.ts");
		expect(QDIV0_MODEL_FACTS_META.modelCount).toBe(CATALOG_IDS.length);
		expect(QDIV0_MODEL_FACTS_META.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
	});

	test("the citation table itself is frozen, so one consumer cannot rewrite what the next resolves", () => {
		expect(Object.isFrozen(QDIV0_FACT_SOURCES)).toBe(true);
		expect(Object.isFrozen(QDIV0_MODEL_FACTS_META.sources)).toBe(true);
	});
});

describe("one frozen record (S20)", () => {
	test("the record, every entry and every nested cell are frozen", () => {
		expect(Object.isFrozen(QDIV0_MODEL_FACTS)).toBe(true);
		expect(Object.isFrozen(QDIV0_MODEL_FACTS_META)).toBe(true);
		for (const id of CATALOG_IDS) {
			const facts = factsById[id]!;
			expect(Object.isFrozen(facts), `${id} entry`).toBe(true);
			for (const nested of [
				facts.cost,
				facts.compat,
				facts.input,
				facts.reasoningEffortValues,
				facts.thinkingLevelMap,
				facts.provenance,
				facts.notes,
			]) {
				expect(Object.isFrozen(nested), `${id} nested cell`).toBe(true);
			}
		}
	});

	test("a consumer mutation cannot change what the next consumer reads", () => {
		const target = factsById["unlimited:fusion"]!;
		const before = JSON.stringify(target);
		attempt(() => {
			(target as { maxTokens: number }).maxTokens = 1;
		});
		attempt(() => {
			(target.cost as { input: number }).input = 999;
		});
		attempt(() => {
			(target.provenance as Record<string, string>).toolCalling = "openai-tools";
		});
		attempt(() => {
			(QDIV0_MODEL_FACTS as Record<string, unknown>).ghost = {};
		});
		expect(JSON.stringify(factsById["unlimited:fusion"])).toBe(before);
		expect(Object.hasOwn(QDIV0_MODEL_FACTS, "ghost")).toBe(false);
	});
});

describe("build-time guards: no cell without provenance (S5)", () => {
	const fixtureEntry = {
		id: "fixture-model",
		name: "Fixture Model",
		reasoning: true,
		input: ["text"],
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		contextWindow: 1_000,
		maxTokens: 100,
		reasoningEffortValues: ["none"],
		thinkingLevelMap: { off: "none" },
		compat: { supportsDeveloperRole: false },
		notes: ["fixture note"],
	} as const;
	const validDeclaration = {
		toolCalling: "openai-tools",
		maxTokensSemantics: "bounds-total",
		thinkingBudget: "unmeasured",
		coldCeilingTokens: "unmeasured",
		cacheMode: "unmeasured",
		billingClass: "quota-only",
		parallelToolCalls: "unmeasured",
		structuredOutput: "unmeasured",
		sources: {
			toolCalling: "measured-1209",
			maxTokensSemantics: "measured-1209",
			thinkingBudget: "none",
			coldCeilingTokens: "none",
			cacheMode: "none",
			billingClass: "catalog-cost",
			parallelToolCalls: "none",
			structuredOutput: "none",
		},
	} as const;
	const meta = {
		source: QDIV0_MODEL_FACTS_META.source,
		fetchedAt: QDIV0_MODEL_FACTS_META.fetchedAt,
		modelCount: 1,
	};

	test("a fully declared model builds and derives its carried sources", () => {
		const built = buildModelFacts([fixtureEntry as never], { "fixture-model": validDeclaration as never }, {}, meta);
		expect(Object.keys(built)).toEqual(["fixture-model"]);
		expect(built["fixture-model"]!.contextWindow).toBe(1_000);
		expect(built["fixture-model"]!.notes).toEqual(["fixture note"]);
	});

	test("a catalog id without a declaration fails the build", () => {
		expect(() => buildModelFacts([fixtureEntry as never], {}, {}, meta)).toThrow(/fixture-model/);
	});

	test("a declaration without a catalog id fails the build", () => {
		expect(() =>
			buildModelFacts(
				[fixtureEntry as never],
				{
					"fixture-model": validDeclaration as never,
					ghost: validDeclaration as never,
				},
				{},
				meta,
			),
		).toThrow(/ghost/);
	});

	test("a value outside its documented union fails the build", () => {
		expect(() =>
			buildModelFacts(
				[fixtureEntry as never],
				{
					"fixture-model": {
						...validDeclaration,
						toolCalling: "grpc",
					} as never,
				},
				{},
				meta,
			),
		).toThrow(/toolCalling/);
	});

	test("a declared fact without a source fails the build", () => {
		const sources = { ...validDeclaration.sources } as Record<string, string>;
		delete sources.thinkingBudget;
		expect(() =>
			buildModelFacts(
				[fixtureEntry as never],
				{ "fixture-model": { ...validDeclaration, sources } as never },
				{},
				meta,
			),
		).toThrow(/thinkingBudget/);
	});

	test("a source id outside the closed set fails the build", () => {
		expect(() =>
			buildModelFacts(
				[fixtureEntry as never],
				{
					"fixture-model": {
						...validDeclaration,
						sources: { ...validDeclaration.sources, cacheMode: "vibes" },
					} as never,
				},
				{},
				meta,
			),
		).toThrow(/cacheMode/);
	});
});

describe("the manual facts layer and the shipped catalog agree (S6)", () => {
	test("every catalog id is declared, and nothing else is", () => {
		expect(Object.keys(MODEL_FACTS).sort()).toEqual(CATALOG_IDS);
	});

	test("rebuilding from the shipped catalog is deterministic and needs no fetch", () => {
		const rebuilt = buildModelFacts(
			QDIV0_GENERATED_MODELS,
			MODEL_FACTS,
			overrideFieldKeys(MANUAL_OVERRIDES),
			QDIV0_MODEL_FACTS_META,
		);
		expect(rebuilt).toEqual(QDIV0_MODEL_FACTS);
	});

	test("the catalog does not change what the provider registers", () => {
		// Facts are a read-only projection; the registration path still derives
		// its models from the generated catalog alone (issue #19 overlay intact).
		const { baselineModels } = packageEntry as unknown as {
			baselineModels?: unknown;
		};
		expect(baselineModels).toBeUndefined();
		for (const id of CATALOG_IDS) {
			expect(factsById[id]!.id).toBe(catalogById.get(id)!.id);
		}
	});
});
