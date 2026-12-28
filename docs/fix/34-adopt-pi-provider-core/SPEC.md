# Issue #34 — adopt pi-provider-core as the provider core; keep only the qdiv0 catalog

https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/34

Baseline: `main` @ `f700643` (branch `feat/adopt-pi-provider-core-issue-34`), package 1.11.4, `pi-provider-core@1.12.1` already added to dependencies. Baseline gate: `bun test` → 882 pass / 0 fail / 73 files, 4.70 s (run 2026-12-28).

## Objective

Stop owning the provider nucleus. This package becomes a **catalog + identity layer** over
[`pi-provider-core`](https://github.com/gtrabanco/pi-provider-core): profile activation, the
generated QDivZero catalog installed through the core's catalog seams, and the QDivZero-specific
surfaces the core deliberately does not carry. Every pi-release parity fix is inherited from the
core from now on; the CI pi-SDK version check becomes deprecated.

## Why

- One focus of bugs: the sanitizer, guards, overflow classifier, admission, attempts/rays sidecars,
  and debug/settings command framework are already maintained and versioned in the core
  (v1.12.1, 2026-12-24). This package re-implements them (~11,900 LOC in `src/`, minus catalog data).
- The core treats QDivZero as a first-class env family (`QDIV0_BASE_URL`, `QDIV0_API_KEY`,
  `PI_CORE_*` aliases), ships `src/core/qdiv0-config.ts` (the exact `pi-qdiv0-config.json` loader
  this package's `src/qdiv0-config.ts` mirrors) and accepts measured gateway signals on the profile.
- Upstream absorbs pi releases once; this package's pi-version parity CI is retired with the adoption.

## Non-goals

- No catalog value changes beyond what issue #34 settles (the `-hermes`/`-opencode` decision).
- No new features beyond the seam swap; the multimodal tools, the decision router, `/qdiv0-usage`
  and the `qdiv0/auto` registration keep their measured behavior.
- No pi-roam adoption (this package is pi-only; `pi-provider-core/pi-roam` is out of scope).

## Acceptance criteria

- **AC1** — `src/index.ts` activates the core profile (`id: "qdiv0"`), installs the generated
  catalog through `setCatalogAccess` and registers the provider through
  `createNanCompatibleProvider`; the defense chain lives in the core, not here.
  Source: issue #34 work items, recipe section.
- **AC2** — The inherited modules are deleted from `src/` (provider-factory, sanitizer, guards,
  admission, attempts/rays/anomaly sinks, jsonl-sink, zip, overflow classifier, idle watchdog,
  cold-jump-retry, stream-idle-guard, request-size-guard, context-ceiling-guard, mid-convo,
  attribution, pi-ai-loader, pi-web-host, qdiv0-config, decision-router core halves) or reduced to
  thin re-exports where the public surface must keep its name. Tests that pinned inherited
  internals are retired with them; every surviving test keeps its subject (catalog, model-facts,
  router, usage, tools).
  Source: issue #34 work items; repo rule "never change a test to pass it" — retired corpora are
  recorded in decisions.md with per-file justification.
- **AC3** — The legacy (name, config) registration fallback is retired: the package requires a pi
  with the native Provider overload (pi >= 0.87 line, the same floor pi-provider-core publishes).
  Source: issue #34 discussion — the fallback existed for pre-1.4 pi-ai, which the core cannot serve.
- **AC4** — `/qdiv0-debug`, `/qdiv0-settings` come from `pi-provider-core/pi`
  (`registerDebugCommand`, `registerSettingsCommand`); `/qdiv0-usage` keeps this package's
  credits-pool implementation (the core's usage command talks to `/v1/usage`, a path the QDivZero
  plan does not publish). Source: README of pi-provider-core, §usage; this repo's AGENTS.md catalog note.
- **AC5** — `.github/workflows/check-pi-sdk-versions.yml` and its script are removed (deprecated by
  the adoption); the repo-layout test's command table is updated.
  Source: issue #34 — "el ci de comprobación de versión de pi también quedaría deprecado".
- **AC6** — The `-hermes`/`-opencode` owner decision is settled: either the exclusion is relaxed
  (both rows are measurement-complete in MANUAL_OVERRIDES, 2026-12-22, 0 credits, listed on the
  membership page 2026-12-28) or re-affirmed with the catalog unchanged. Default: relax, since the
  package is now a catalog-only artifact and both rows cost nothing and are measured.
  Source: membership page HTML (issue body), MANUAL_OVERRIDES lines 265–310.
- **AC7** — The gate stays green: `bun test`, `bun run check`, `bun run typecheck`,
  `bun run fmt:check`, `bun run generate-models` (no diff). The 5s test budget holds.
- **AC8** — READMEs (EN/ES) describe the new architecture (thin catalog over pi-provider-core);
  heading parity holds; changeset fragment written.

## Decisions (pre-implementation)

| # | Decision | Rationale | Date |
|---|----------|-----------|------|
| D1 | Keep the decider (`typesafe-system-one` classifier) + `qdiv0/auto` in this package | The core's published 1.12.1 dist does not export `resolveTypesafeSystemOneApi` nor `registerQdiv0AutoRouter` (they exist as d.ts seams only); the router is measured, QDivZero-specific product logic | 2026-12-28 |
| D2 | Keep the multimodal tools (`qdiv0-tool-defs.ts`, `qdiv0-tools.ts`, attachment staging) in this package | Provider-specific endpoints, credit-priced surfaces; the core ships none of them by contract | 2026-12-28 |
| D3 | Keep `/qdiv0-usage` on the credits endpoint, not the core's `/v1/usage` command | Measured: there is no `/v1/usage` on the QDivZero gateway; credits pool is `/v1/billing/subscriptions/credits` | 2026-12-28 |
| D4 | `src/decision-router.ts`, `src/auto-router.ts`, `src/qdiv0-config.ts` shrink or re-export from the core where identical | The core ships `qdiv0-config.ts` and `decision-router.ts` with the same vocabulary; duplicated policy moves to the core, the provider-specific registry wiring stays | 2026-12-28 |
| D5 | `-hermes`/`-opencode` are catalogued (relax `PROVIDER_REMOVED_MODEL_IDS`) | Owner adoption order makes this package catalog-only; both rows measured 2026-12-22, 0 credits, on the membership page 2026-12-28 | 2026-12-28 |

## Future

- (kept deferred) GPU family (`/qdiv0-gpu`, GPU tools): the core ships the engine; QDivZero has no
  GPU endpoints measured — declared-disabled capability only.
- (kept deferred) Feedback report endpoint: no measured `/feedback` path on the gateway.

## Evidence

| AC | command | exit | output | verified-by |
|----|---------|------|--------|-------------|
| AC1 | bun -e ext(fakePi) | 0 | provider qdiv0, 27 chat models, classifiers attached; commands qdiv0-usage/-debug/-settings; 4 tools; virtual auto (non-PI-WEB), none on PI-WEB=1 | execute-phase |
| AC2 | bun test | 0 | 259 pass / 0 fail / 17 files, 2.4 s (35 test files + 32 src modules retired with their subjects; recorded in test/path-protection-records@1) | execute-phase |
| AC3 | rg "registerProviderCompat\|apiKey:" src/index.ts | 0/1 | no legacy fallback; registerProvider throws on validateDefinition errors | execute-phase |
| AC4 | bun -e registerSettingsCommand probe | 0 | core answers qdiv0-settings; /qdiv0-usage stays package-owned (credits endpoint) | execute-phase |
| AC5 | ls .github/workflows | 0 | check-pi-sdk-versions.yml removed; scripts/check-pi-sdk-versions.mjs + prepare-sdk-update-pr.mjs deleted; package.json script removed | execute-phase |
| AC6 | bun run generate-models && bun test test/generated-catalog.test.ts | 0 | 30 entries incl. qwen4-35b-hermes/opencode (measured 2026-12-22) | execute-phase |
| AC7 | bun run check / typecheck / fmt:check | 0 | all clean, 49/56/56 files | execute-phase |
| AC8 | rg -o "^#{2,4} " README.md vs README.es.md (diff) | 0 | heading parity holds; changeset .changesets/2026-12-28-breaking-13267dde.md created | execute-phase |
| PR | gh pr view 35 | 0 | https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/35 | execute-phase |

## Progress

- 2026-12-28 — unit doc created, core 1.12.1 installed, real surface mapped (407 root exports;
  `registerQdiv0AutoRouter`/`resolveTypesafeSystemOneApi` NOT in dist; pi namespace = 20 adapters),
  baseline gate green → next: P1 implement (skeleton swap).
- 2026-12-28 (P1) — skeleton swap done and committed as 1006a94; PR #35 open. Known delta pinned:
  the core's live-row parser reads context_window/max_input_tokens, QDivZero publishes
  context_length (measured 2026-12-09) — limit changes between regenerations reach users via a
  catalog data PR; scope change: out-of-catalog live chat ids register conservatively (core's
  anonymous placeholder) instead of the 2026-12-09 report-only rule. Gates green.
