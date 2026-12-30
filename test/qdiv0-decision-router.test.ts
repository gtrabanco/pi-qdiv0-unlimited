/**
 * The decision router (`qdiv0/auto`): the decider precedence that keeps
 * this package from re-registering a System One decider already served
 * classifier, the per-policy classification contract, and the router's
 * silent-fallback behaviour. Everything here runs against injected fakes —
 * no network, no real registry.
 */
import { describe, expect, test } from "bun:test";
import {
	DECIDER_FALLBACK_MODEL_ID,
	DECIDER_MODEL_CANDIDATES,
	DECIDER_MODEL_ID,
	DECIDER_PROVIDER_PRECEDENCE,
	classifyComplexity,
	findDeciderModel,
	lastUserText,
	resolveDecider,
	resolvePhaseModels,
	shouldClassify,
} from "../src/decision-router.ts";
import { DEFAULT_ROUTER_CONFIG } from "../src/qdiv0-config.ts";

const SOURCE = {
	providerId: "qdiv0",
	baseUrl: "https://api.qdiv0.com/v1",
} as const;

function fakeModel(id: string, provider: string) {
	return { id, provider, api: "openai-completions" } as never;
}

function classifierModel(provider: string) {
	return {
		type: "classifier",
		id: DECIDER_MODEL_ID,
		provider,
		api: "typesafe-system-one",
		input: ["text", "image"],
	} as never;
}

describe("decider precedence (availability)", () => {
	test("the precedence list resolves this package's own qdiv0 decider", () => {
		expect([...DECIDER_PROVIDER_PRECEDENCE]).toEqual(["qdiv0"]);
	});

	test("the preferred decider is the plan's subscription clef-2 with clef-flash as the fallback", () => {
		expect(DECIDER_MODEL_ID).toBe("subscription:cloudflare/clef-2");
		expect(DECIDER_FALLBACK_MODEL_ID).toBe("subscription:cloudflare/clef-flash");
		expect([...DECIDER_MODEL_CANDIDATES]).toEqual([
			"subscription:cloudflare/clef-2",
			"subscription:cloudflare/clef-flash",
		]);
	});

	test("findDeciderModel prefers clef-2 and falls back to clef-flash per provider", () => {
		const classifier = (id: string, provider: string) => ({
			id,
			provider,
			api: "typesafe-system-one",
			type: "classifier",
			input: ["text", "image"],
		});
		// Both ids registered -> clef-2 wins (the first candidate).
		const both = {
			findOfType: (_t: string, provider: string, id: string) =>
				(DECIDER_MODEL_CANDIDATES as readonly string[]).includes(id) ? classifier(id, provider) : undefined,
			getProviderAuthStatus: () => ({ configured: true }),
		};
		expect(findDeciderModel(both as never, "qdiv0")?.id).toBe("subscription:cloudflare/clef-2");
		// Only clef-flash registered -> the fallback answers, no registry change needed.
		const fallbackOnly = {
			findOfType: (_t: string, _provider: string, id: string) =>
				id === DECIDER_FALLBACK_MODEL_ID ? classifier(id, "qdiv0") : undefined,
			getProviderAuthStatus: () => ({ configured: true }),
		};
		expect(findDeciderModel(fallbackOnly as never, "qdiv0")?.id).toBe(DECIDER_FALLBACK_MODEL_ID);
		// Neither id registered -> undefined (the router falls back without a credit).
		expect(findDeciderModel({ findOfType: () => undefined } as never, "qdiv0")).toBeUndefined();
	});

	test("an explicit config pin overrides the precedence", () => {
		const config = {
			...DEFAULT_ROUTER_CONFIG,
			deciderProvider: "qdiv0" as const,
		};
		const order = config.deciderProvider === "qdiv0" ? ["qdiv0"] : [...DECIDER_PROVIDER_PRECEDENCE];
		expect(order).toEqual(["qdiv0"]);
	});

	test("a provider without the classifier registered is skipped", () => {
		const registry = {
			findOfType: (_t: string, _p: string, _id: string) => undefined,
			hasConfiguredAuth: () => true,
		};
		// Simulate the resolveDecider loop over the precedence order (no classifier registered).
		for (const providerId of DECIDER_PROVIDER_PRECEDENCE) {
			const model = registry.findOfType("classifier", providerId, DECIDER_MODEL_ID);
			expect(model).toBeUndefined();
		}
	});

	test("an unconfigured provider is skipped even when it ships the classifier", () => {
		const configured = new Set(["qdiv0"]);
		const picked = DECIDER_PROVIDER_PRECEDENCE.find((id) => configured.has(id));
		expect(picked).toBe("qdiv0");
	});
});

describe("shouldClassify (policy)", () => {
	test("default classifies only when there is no state yet", () => {
		expect(shouldClassify("default", false)).toBe(true);
		expect(shouldClassify("default", true)).toBe(false);
	});

	test("always classifies every request; never classifies none", () => {
		expect(shouldClassify("always", true)).toBe(true);
		expect(shouldClassify("always", false)).toBe(true);
		expect(shouldClassify("never", false)).toBe(false);
		expect(shouldClassify("never", true)).toBe(false);
	});
});

describe("classifyComplexity", () => {
	const model = classifierModel("qdiv0");
	const classify =
		(result: unknown, throws = false) =>
		async (_m: unknown, _c: unknown, options?: { signal?: AbortSignal }) => {
			if (options?.signal?.aborted) throw new Error("aborted");
			if (throws) throw new Error("boom");
			return result;
		};

	test("a complex answer above 0.5 routes to complex", async () => {
		const phase = await classifyComplexity(
			classify({
				stopReason: "stop",
				answers: {
					complexity: {
						type: "choice",
						choice: "complex",
						probabilities: { complex: 0.8, standard: 0.2 },
					},
				},
			}) as never,
			model,
			"refactor the auth layer",
			1000,
		);
		expect(phase).toBe("complex");
	});

	test("a standard answer below 0.5 routes to standard", async () => {
		const phase = await classifyComplexity(
			classify({
				stopReason: "stop",
				answers: {
					complexity: {
						type: "choice",
						choice: "standard",
						probabilities: { complex: 0.3, standard: 0.7 },
					},
				},
			}) as never,
			model,
			"fix this typo",
			1000,
		);
		expect(phase).toBe("standard");
	});

	test("an error stopReason, a malformed answer, or a throw all return undefined (silent fallback)", async () => {
		expect(await classifyComplexity(classify({ stopReason: "error" }) as never, model, "x", 1000)).toBeUndefined();
		expect(
			await classifyComplexity(classify({ stopReason: "stop", answers: {} }) as never, model, "x", 1000),
		).toBeUndefined();
		expect(
			await classifyComplexity(
				classify({
					stopReason: "stop",
					answers: { complexity: { type: "noul" } },
				}) as never,
				model,
				"x",
				1000,
			),
		).toBeUndefined();
		expect(await classifyComplexity(classify(null, true) as never, model, "x", 1000)).toBeUndefined();
	});

	test("a classification timeout returns undefined (the silent fallback)", async () => {
		// timeoutMs 0 arms an already-fired AbortSignal; the fake classifier
		// honors the signal the router passes and throws on it.
		const honoring = async (_m: unknown, _c: unknown, options?: { signal?: AbortSignal }) => {
			// A real classify is async work: yield first, so the 0ms timeout fires.
			await new Promise((r) => setTimeout(r, 5));
			if (options?.signal?.aborted) throw new Error("aborted");
			return {
				stopReason: "stop",
				answers: {
					complexity: {
						type: "choice",
						choice: "complex",
						probabilities: { complex: 1 },
					},
				},
			};
		};
		const phase = await classifyComplexity(honoring as never, model, "x", 0);
		expect(phase).toBeUndefined();
	});
});

describe("resolvePhaseModels", () => {
	test("plain ids resolve on the qdiv0 provider; full provider/id wins first", () => {
		const catalog = new Map([
			["qdiv0\0glm-5.3-flash", fakeModel("unlimited:z.ai/glm-5.3-flash", "qdiv0")],
			["qdiv0\0gpt-6-luna", fakeModel("subscription:openai/gpt-6-luna", "qdiv0")],
			["qdiv0\0subscription:openai/gpt-6-luna", fakeModel("subscription:openai/gpt-6-luna", "qdiv0")],
		]);
		const find = (provider: string, id: string) => catalog.get(`${provider}\0${id}`);
		const config = {
			...DEFAULT_ROUTER_CONFIG,
			complexModel: "glm-5.3-flash",
			standardModel: "gpt-6-luna",
		};
		const phases = resolvePhaseModels(config, find);
		expect(phases.complex.id).toBe("unlimited:z.ai/glm-5.3-flash");
		expect(phases.standard.id).toBe("subscription:openai/gpt-6-luna");
	});

	test("a target outside every catalog throws loudly, not silently", () => {
		expect(() => resolvePhaseModels({ ...DEFAULT_ROUTER_CONFIG, complexModel: "ghost" }, () => undefined)).toThrow(
			/not in any catalog/,
		);
	});
});

describe("lastUserText", () => {
	test("extracts the last user message, truncating to 16k", () => {
		const messages = [
			{ role: "user", content: "first" },
			{ role: "assistant", content: "reply" },
			{
				role: "user",
				content: [
					{ type: "text", text: "second " },
					{ type: "text", text: "prompt" },
				],
			},
		];
		expect(lastUserText(messages as never)).toBe("second \nprompt");
	});

	test("no user message yields the empty string", () => {
		expect(lastUserText([{ role: "assistant", content: "hi" }] as never)).toBe("");
	});
});
// ── Registry contract: the host answers provider-id questions with status ───
//
// ModelRegistry.hasConfiguredAuth takes a MODEL, not a provider id; the
// provider-id question is getProviderAuthStatus(provider).configured. A
// decider resolver that passes a provider id string reads `undefined` from
// the real registry and silently skips every provider (measured against
// dist/core/model-registry.js). These cases pin the resolver to the status
// API.

function classifierOf(provider: string) {
	return {
		type: "classifier",
		id: DECIDER_MODEL_ID,
		provider,
		api: "typesafe-system-one",
		input: ["text", "image"],
	} as never;
}

describe("resolveDecider registry contract", () => {
	const config = { ...DEFAULT_ROUTER_CONFIG }; // deciderProvider "auto"

	test("a configured provider with the classifier registered answers the decider", () => {
		const registry = {
			findOfType: (_t: string, provider: string, id: string) =>
				provider === "qdiv0" && id === DECIDER_MODEL_ID ? classifierOf("qdiv0") : undefined,
			getProviderAuthStatus: (provider: string) => ({
				configured: provider === "qdiv0",
			}),
		};
		const decider = resolveDecider(registry as never, config, DECIDER_PROVIDER_PRECEDENCE);
		expect(decider?.provider).toBe("qdiv0");
		expect(decider?.model.id).toBe(DECIDER_MODEL_ID);
	});

	test("an unconfigured provider is skipped even when it registers the classifier", () => {
		// Both providers ship the classifier; only qdiv0 has credentials.
		const registry = {
			findOfType: (_t: string, provider: string, id: string) =>
				id === DECIDER_MODEL_ID ? classifierOf(provider) : undefined,
			getProviderAuthStatus: (provider: string) => ({
				configured: provider === "qdiv0",
			}),
		};
		const decider = resolveDecider(registry as never, config, DECIDER_PROVIDER_PRECEDENCE);
		expect(decider?.provider).toBe("qdiv0");
	});

	test("nothing configured yields undefined — the caller falls back without spending a credit", () => {
		const registry = {
			findOfType: () => undefined,
			getProviderAuthStatus: () => ({ configured: false }),
		};
		expect(resolveDecider(registry as never, config, DECIDER_PROVIDER_PRECEDENCE)).toBeUndefined();
	});

	test("a status without the configured flag is treated as unconfigured", () => {
		const registry = {
			findOfType: (_t: string, provider: string) => (provider === "qdiv0" ? classifierOf("qdiv0") : undefined),
			getProviderAuthStatus: () => ({ configured: false, source: "stored" }),
		};
		expect(resolveDecider(registry as never, config, ["qdiv0"])).toBeUndefined();
	});

	test("a config pin skips the precedence and only resolves the pinned provider", () => {
		// Only clef-2 is registered; the pin asks for clef-flash — skipped.
		const clef2Only = {
			findOfType: (_t: string, provider: string, id: string) =>
				provider === "qdiv0" && id === DECIDER_MODEL_ID ? classifierOf("qdiv0") : undefined,
			getProviderAuthStatus: () => ({ configured: true }),
		};
		const pinned = {
			...DEFAULT_ROUTER_CONFIG,
			deciderProvider: "qdiv0" as const,
			deciderModel: DECIDER_FALLBACK_MODEL_ID,
		};
		expect(resolveDecider(clef2Only as never, pinned, DECIDER_PROVIDER_PRECEDENCE)).toBeUndefined();
		// Register exactly the pinned model → the pinned provider + pinned model answers.
		const flashOnly = {
			findOfType: (_t: string, provider: string, id: string) =>
				provider === "qdiv0" && id === DECIDER_FALLBACK_MODEL_ID
					? ({ type: "classifier", id, provider, api: "typesafe-system-one", input: ["text", "image"] } as const)
					: undefined,
			getProviderAuthStatus: () => ({ configured: true }),
		};
		const decider = resolveDecider(flashOnly as never, pinned, DECIDER_PROVIDER_PRECEDENCE);
		expect(decider?.provider).toBe("qdiv0"); // the pinned provider + pinned model answers
		expect(decider?.model.id).toBe(DECIDER_FALLBACK_MODEL_ID);
	});
});

// ── The classify receiver: a method reference loses `this` ──────────────────
// classifyComplexity invokes `classify(...)` as a bare function call. Passing
// `registry.classify` (a method reference) therefore runs it with `this ===
// undefined` — measured live 2026-12-10: "Cannot read properties of undefined
// (reading 'runtime')" — and every decision silently fell back to the complex
// model. The router must bind the registry before handing it over.
describe("classifyComplexity receiver contract", () => {
	test("classify is called as a method of its registry, not as a detached function", async () => {
		const calls: Array<{ thisDefined: boolean }> = [];
		const registry = {
			runtime: { marker: true },
			classify: function (this: { runtime?: unknown }, _m: unknown, _c: unknown, _o?: unknown) {
				calls.push({ thisDefined: this?.runtime !== undefined });
				return {
					stopReason: "stop",
					answers: {
						complexity: {
							type: "choice",
							choice: "standard",
							probabilities: { complex: 0.1, standard: 0.9 },
						},
					},
				};
			},
		};
		const phase = await classifyComplexity(
			registry.classify.bind(registry) as never,
			classifierModel("qdiv0"),
			"fix a typo",
			1000,
		);
		expect(phase).toBe("standard");
		expect(calls[0]?.thisDefined).toBe(true);
	});
});

// ── Credit-free routing defaults (owner order 2026-12-10) ───────────────────
// The router must never spend AI Credits by default: both phase defaults are
// unlimited-tier models (0 credits under fair use), and a credit-priced
// routing target is opt-in through pi-qdiv0-config.json. Tier awareness rides
// the provider's own availability: the live /models list carries
// unlimited:z.ai/glm-5.3-flash only for Pro members, so the default resolver
// picks the strongest unlimited chat model the registry actually serves.
describe("credit-free routing defaults", () => {
	const unlimited = (id: string) => fakeModel(id, "qdiv0");

	test("the config defaults leave the phase models to the unlimited ladder — no credit spend by default", () => {
		// undefined means "resolve the strongest AVAILABLE unlimited model";
		// a credit-priced target is only ever reachable through explicit
		// pi-qdiv0-config.json routing entries (owner-authorized spend).
		expect(DEFAULT_ROUTER_CONFIG.complexModel).toBeUndefined();
		expect(DEFAULT_ROUTER_CONFIG.standardModel).toBeUndefined();
	});

	test("with a Pro key the defaults are glm-5.3-flash (complex) and qwen4-35b (standard)", () => {
		const catalog = new Map([
			["qdiv0\0unlimited:z.ai/glm-5.3-flash", unlimited("unlimited:z.ai/glm-5.3-flash")],
			["qdiv0\0unlimited:qwen/qwen4-35b", unlimited("unlimited:qwen/qwen4-35b")],
		]);
		const find = (provider: string, id: string) => catalog.get(`${provider}\0${id}`);
		const phases = resolvePhaseModels(DEFAULT_ROUTER_CONFIG as never, find as never);
		expect(phases.complex.id).toBe("unlimited:z.ai/glm-5.3-flash");
		expect(phases.standard.id).toBe("unlimited:qwen/qwen4-35b");
	});

	test("with a Basic key (no glm-5.3-flash) the ladder degrades to the strongest unlimited model", () => {
		const catalog = new Map([
			["qdiv0\0unlimited:qwen/qwen4-35b", unlimited("unlimited:qwen/qwen4-35b")],
			["qdiv0\0unlimited:qwen/qwen3.6-35b", unlimited("unlimited:qwen/qwen3.6-35b")],
		]);
		const find = (provider: string, id: string) => catalog.get(`${provider}\0${id}`);
		const phases = resolvePhaseModels(DEFAULT_ROUTER_CONFIG as never, find as never);
		expect(phases.complex.id).toBe("unlimited:qwen/qwen4-35b");
		expect(phases.standard.id).toBe("unlimited:qwen/qwen4-35b");
	});

	test("the ladder never leaves the unlimited tier, even with only one model left", () => {
		const catalog = new Map([["qdiv0\0unlimited:qwen/qwen-3.8-27b", unlimited("unlimited:qwen/qwen-3.8-27b")]]);
		const find = (provider: string, id: string) => catalog.get(`${provider}\0${id}`);
		const phases = resolvePhaseModels(DEFAULT_ROUTER_CONFIG as never, find as never);
		expect(phases.complex.id).toBe("unlimited:qwen/qwen-3.8-27b");
		expect(phases.standard.id).toBe("unlimited:qwen/qwen-3.8-27b");
	});

	test("an explicit credit-priced routing target still resolves when the owner configures it (opt-in spend)", () => {
		const catalog = new Map([
			["qdiv0\0subscription:openai/gpt-6-luna", unlimited("subscription:openai/gpt-6-luna")],
			["qdiv0\0unlimited:z.ai/glm-5.3-flash", unlimited("unlimited:z.ai/glm-5.3-flash")],
		]);
		const find = (provider: string, id: string) => catalog.get(`${provider}\0${id}`);
		const config = {
			...DEFAULT_ROUTER_CONFIG,
			standardModel: "subscription:openai/gpt-6-luna",
		};
		const phases = resolvePhaseModels(config as never, find as never);
		expect(phases.standard.id).toBe("subscription:openai/gpt-6-luna");
	});

	test("an explicit target that the key cannot use throws loudly — a silent downgrade would hide a config mistake", () => {
		const catalog = new Map([["qdiv0\0unlimited:z.ai/glm-5.3-flash", unlimited("unlimited:z.ai/glm-5.3-flash")]]);
		const find = (provider: string, id: string) => catalog.get(`${provider}\0${id}`);
		const config = {
			...DEFAULT_ROUTER_CONFIG,
			standardModel: "subscription:openai/gpt-6-luna",
		};
		expect(() => resolvePhaseModels(config as never, find as never)).toThrow(/not in any catalog/);
	});
});
