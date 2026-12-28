---
type: fix
scope: large
ac-hash: 39defe078ee82e1554d091752326f973e45b12fa141890649503bb8c0caae06e
---

# Issue #34 — adopt pi-provider-core as the provider core; keep only the qdiv0 catalog

https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/34

**Issue:** #34 · **Branch:** `feat/adopt-pi-provider-core-issue-34` · **PR:** #35 (open, CI green)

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

## User outcome

Users of this package keep the same measured QDivZero catalog, the same commands
(`/qdiv0-usage`, `/qdiv0-debug`, `/qdiv0-settings`), the same decision router and the same
multimodal tools — but every pi-release parity fix now arrives through `pi-provider-core`
releases instead of this repository, and the provider nucleus (defense chain, guards,
sanitizer, admission, sidecars) is maintained in one place upstream. Explicitly requested by
the owner (2026-12-28): "la idea es no escribir el núcleo del provider sino solamente mantener
el catálogo de qdiv0 … el ci de comprobación de versión de pi también quedaría deprecado".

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

## Impact

- `src/index.ts` and every importer of the deleted modules (provider factory, sanitizer,
  guards, admission, sidecars, overflow classifier, attribution, pi-ai loader, debug report,
  legacy config fallback) are rewritten onto the core seams — 32 src modules and 35 test
  files retire with their subjects (justified per-file in decisions.md,
  `path-protection-records@1`).
- `scripts/generate-models.ts` changes: `-hermes`/`-opencode` leave `PROVIDER_REMOVED_MODEL_IDS`
  (D5); the catalog becomes 30 entries. README tables and `docs/generated/units.md` consumers
  must match the regenerated catalog.
- `.github/workflows/check-pi-sdk-versions.yml`, `scripts/check-pi-sdk-versions.mjs` and
  `scripts/prepare-sdk-update-pr.mjs` disappear: the CI surface, the version-check script and
  the README command table that names them all change.
- The npm peer range moves to the pi floor the core requires (pi >= 0.87 native Provider
  overload; AC3).
- Live surfaces (the shipped extension, the catalog regen CI, the credits endpoint reporting)
  are read through the core's provider-factory on the next load; nothing outside this repo
  calls the deleted modules.

## Non-goals

- No catalog value changes beyond what issue #34 settles (the `-hermes`/`-opencode` decision).
- No new features beyond the seam swap; the multimodal tools, the decision router, `/qdiv0-usage`
  and the `qdiv0/auto` registration keep their measured behavior.
- No pi-roam adoption (this package is pi-only; `pi-provider-core/pi-roam` is out of scope).

## Future cost

- Catalog regen now depends on the core's live-row parser: the core reads
  `context_window`/`max_input_tokens` while QDivZero publishes `context_length` (measured
  2026-12-09). Future limit changes reach users through a catalog data PR in this repo —
  binds whoever regenerates the catalog (`scripts/generate-models.ts`).
- Pi-release parity is inherited from `pi-provider-core` releases — this package's maintainer
  must re-verify against the core's new minors instead of pi directly (binds release owner).
- `MANUAL_OVERRIDES` stays the single provenance ledger for every catalog value, now including
  the two LoRA adapter rows (binds whoever edits catalog data).

## Applicable tests

- `bun test` — surviving suites: catalog, model-facts, decision router, usage, tools,
  extension load, repo layout, network guard (portfolio recorded in AC2 evidence).
- `test/generated-catalog.test.ts` — the regenerated 30-entry catalog pins.
- `test/catalog-core-machinery.test.ts` — the new core-seam adapter pins (added with P1).
- Validators inside each task below; the project gate (`bun test`, `bun run check`,
  `bun run typecheck`, `bun run fmt:check`, `bun run generate-models` no-diff) is AC7.

## Known pre-existing issues

- `subscription:qwen/qwen4-35-max-context` and `subscription:z.ai/glm-5.4` are DECLARED rows
  (every live probe answered 503/timeout on 2026-12-22 / 2026-12-17) — does-not-affect: the
  adoption changes no declared value and no probe runs during it.
- `subscription:amazon/ergo-1.0` availability is intermittent (503↔200) —
  does-not-affect: no live probe runs in tests (network guard).
- The core's live-row parser reads `context_window`/`max_input_tokens`, not QDivZero's
  `context_length` — affects: catalog regen provenance only (recorded as Future cost); no
  shipped value changes in this unit (P1 delta pinned in the Progress log).

## Tasks

- P1 — Port `src/index.ts` to the core recipe, delete the inherited modules with their
  corpora, regenerate the catalog with the `_hermes`/`_opencode` relaxation, rewrite READMEs
  EN/ES, retire the pi-SDK CI surface (validator: `bun test && bun run typecheck` exits 0)
  (Implements: S1, S2, S3, S4)
  - Relevant files: src/index.ts, src/qdiv0-catalog.ts, scripts/generate-models.ts,
    scripts/manual-overrides.ts, README.md, README.es.md
- P2 — Review pass over the settled head + receipt, README/heading parity re-check after
  review fixes, unit status and index settle, gate receipt (validator: `bun test` exits 0)
  (Implements: S4, S5)
  - Relevant files: docs/fix/34-adopt-pi-provider-core/SPEC.md, README.md, README.es.md

Requirements the issue states (S-numbers used by tasks; each cites its authority):

- **S1 — Adopt the core as the provider nucleus.**
  > "la idea es no escribir el núcleo del provider sino solamente mantener el catálogo de qdiv0"
- **S2 — Pi novelties arrive via the core, not here.**
  > "la idea no es implementar las novedades de pi directamente nosotros sino vía este paquete"
- **S3 — The pi-SDK version CI is deprecated.**
  > "el ci de comprobación de versión de pi también quedaría deprecado"
- **S4 — Keep the qdiv0-specific surfaces.**
  > "mantener el catálogo de qdiv0" (catalog, `/qdiv0-usage`, measured signals, router/decider product decisions)
- **S5 — Document and settle the relaxation.**
  > "relaxing that exclusion is worth a decision" (issue body, `-hermes`/`-opencode` work item)

### Planning evidence

The M-sized ledger lives in [planning-evidence.md](planning-evidence.md) — one row per
Engineering claim the Objective/Why makes; the plan snapshot binds it. The embedded copy is
intentionally absent (never both, LEDGERS.md §1).

### Obligations

The M-sized ledger lives in [planning-obligations.md](planning-obligations.md) — one row per
normative behaviour, frozen at cut except `status`.

### Triaged steps

> Pasted verbatim from `runner unit-route --triage 34-adopt-pi-provider-core` (2026-12-28). Authoritative step list — the lane never re-derives or reorders it.

```text
TRIAGE — 34-adopt-pi-provider-core (fix)
Steps: plan, implement, tests, evidence, review, docs
Tiers: plan: cheap, implement: cheap, tests: strong, evidence: strong, review: strong, docs: cheap
Skipped: research: trivial scope, design: trivial scope, release: not a feature
Budget: strong
relay: bootstrap-needed — no packet at .agentic-workflow/relays/34-adopt-pi-provider-core
relay-seam: ask (relay.seam; absent = relays) — the question stays open
relay-next: create .agentic-workflow/relays/34-adopt-pi-provider-core/ (charter → docs/fix/34-adopt-pi-provider-core/SPEC.md) · ASK the owner: relay legs, or inline `/execute-phase 34-adopt-pi-provider-core P1` · STOP for the answer · on "relay" set `State: Active` in .agentic-workflow/relays/34-adopt-pi-provider-core/status.md then agentic_workflow_dispatch_relay(packet: ".agentic-workflow/relays/34-adopt-pi-provider-core", leg: "1") as the final action · legs: 3 = 2 phases + 1 coherence review · final duty (coherence-review leg): push the branch, open the PR with `Closes #<issue>` and the unit doc as verification record, post the `/review-change` receipt at the PR head, record `Review: receipt current at <40-hex>[ · pr <url>]`, and run `runner relay check 34-adopt-pi-provider-core` to PASS before writing `State: Complete`
```

Relay seam resolution: `runner config get relay.seam` → `relays` — the decided value, which
executes by code (§The seam's default, RELAY.md); the owner's instruction in the invocation
("use relay legs") is the same answer, recorded in decisions.md and in the packet charter.
Leg plan: leg 1 = P2 close-out (execution already done and verified at the head by P1's
inline run under the owner's 2026-12-28 session; the leg records the close-out receipt
stage), leg 2 = decision spare / needed-corrections, leg 3 = the fresh-context coherence
review that pushes the branch, opens/updates PR #35 with `Closes #34`, posts the
`/review-change` receipt at the PR head and records `Review: receipt current at <40-hex>`.

### Decisions

| # | Decision | Rationale | Date |
|---|----------|-----------|------|
| D1 | Keep the decider (`typesafe-system-one` classifier) + `qdiv0/auto` in this package | The core's published 1.12.1 dist does not export `resolveTypesafeSystemOneApi` nor `registerQdiv0AutoRouter` (they exist as d.ts seams only); the router is measured, QDivZero-specific product logic | 2026-12-28 |
| D2 | Keep the multimodal tools (`qdiv0-tool-defs.ts`, `qdiv0-tools.ts`, attachment staging) in this package | Provider-specific endpoints, credit-priced surfaces; the core ships none of them by contract | 2026-12-28 |
| D3 | Keep `/qdiv0-usage` on the credits endpoint, not the core's `/v1/usage` command | Measured: there is no `/v1/usage` on the QDivZero gateway; credits pool is `/v1/billing/subscriptions/credits` | 2026-12-28 |
| D4 | `src/decision-router.ts`, `src/auto-router.ts`, `src/qdiv0-config.ts` shrink or re-export from the core where identical | The core ships `qdiv0-config.ts` and `decision-router.ts` with the same vocabulary; duplicated policy moves to the core, the provider-specific registry wiring stays | 2026-12-28 |
| D5 | `-hermes`/`-opencode` are catalogued (relax `PROVIDER_REMOVED_MODEL_IDS`) | Owner adoption order makes this package catalog-only; both rows measured 2026-12-22, 0 credits, on the membership page 2026-12-28 | 2026-12-28 |
| D6 | The relay seam answer is **relay legs** | Owner instruction in the lane invocation ("use relay legs"); `runner config get relay.seam` → `relays` agrees — the decided value executes by code, no question printed | 2026-12-28 |
| D7 | P1 stays the record of the inline 2026-12-28 swap (PR #35); legs cover the P2 close-out and the coherence review | The swap is committed (1006a94) and gate-verified at the head; re-running it as a leg would redo verified work. Leg 1 = P2 close-out records (status set, receipt stage), leg 3 = the coherence review the Relay contract requires | 2026-12-28 |

### Future

- (kept deferred) GPU family (`/qdiv0-gpu`, GPU tools): the core ships the engine; QDivZero has no
  GPU endpoints measured — declared-disabled capability only.
- (kept deferred) Feedback report endpoint: no measured `/feedback` path on the gateway.

## Findings

| id | S# / file:line | axis | severity | impact | class | route |
|---|---|---|---|---|---|---|

## Log

- **L1** — 2026-12-28, unit lane opened issue #34 (adopt pi-provider-core as the provider nucleus; keep only the qdiv0 catalog), owner instruction recorded in decisions.md
- **R1** — 2026-12-28, REVIEW-RAN · HEAD 5c4f26d75a2e · cycle 1, state open — verdict REVIEW-FAIL pending fold
- **V1** — 2026-12-28, VF-2 · HEAD 5c4f26d75a2e · reviewer review-change · recheck direct read of the cited text: F1 README.es.md:18 vs README.md:19 (placeholder registration is the shipped rule, src/qdiv0-catalog.ts + PR #35 body §Known delta), F2 README.es.md:32 vs README.md:32, F3 row drift at README.es.md:17/255 vs README.md, F4 README.md:7 doubled host — all four confirmed
- **F1** — 2026-12-28, folded F1 (brand): README.es.md:18 — folded: yes
- **F2** — 2026-12-28, folded F2 (brand): README.es.md:32 — folded: yes
- **F3** — 2026-12-28, folded F3 (brand): README.es.md:17 — folded: yes
- **F4** — 2026-12-28, folded F4 (code): README.md:7 — folded: yes
- **R2** — 2026-12-28, REVIEW-RAN · HEAD f81d988 · delta re-review cycle 2 (f81d988), state PASS — folded rows F1–F4 re-verified at their cited lines, fold delta bounded (3 files, +8/−9, no width/size trigger), sweep 0 survivors, gate green at the fold head (bun test 259/0, check/typecheck/fmt clean)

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
| P2 | agentic-workflow unit-route 34 | 0 | status: done · route: close-out · next: /audit-pr (docs/fix/README.md row settled to the crate-parsed 3-cell shape) | relay leg 1 |

## Progress log

- 2026-12-28 — unit doc created, core 1.12.1 installed, real surface mapped (407 root exports;
  `registerQdiv0AutoRouter`/`resolveTypesafeSystemOneApi` NOT in dist; pi namespace = 20 adapters),
  baseline gate green → next: P1 implement (skeleton swap).
- 2026-12-28 (P1) — skeleton swap done and committed as 1006a94; PR #35 open. Known delta pinned:
  the core's live-row parser reads context_window/max_input_tokens, QDivZero publishes
  context_length (measured 2026-12-09) — limit changes between regenerations reach users via a
  catalog data PR; scope change: out-of-catalog live chat ids register conservatively (core's
  anonymous placeholder) instead of the 2026-12-09 report-only rule. Gates green.
- 2026-12-28 (plan close) — unit doc re-cut to the closed section contract (validate reads it),
  frontmatter `ac-hash` frozen, fix index `docs/fix/README.md` created, planning ledgers cut
  (planning-evidence.md / planning-obligations.md), triage block pasted, relay decision
  recorded (D6/D7); next: relay bootstrap + dispatch leg 1.
- 2026-12-28 05:33 (relay leg 1, P2 close-out) — fix index row settled to the crate-parsed
  3-cell shape (issue cell `[#34](url)` → `unit-route 34`: status done · route close-out); gate
  re-run at head: `bun test` 259/0, check/typecheck/fmt clean, `generate-models` timestamp-only,
  README heading parity holds. Obligations O12 remains open for the fresh-context coherence
  review + PR-head receipt; next: coherence review leg.

## Next

The coherence-review leg (fresh context): re-run each `## Evidence` row at the head, confirm the
AC section hash is unchanged from triage, write the review verdict block into this doc, then
run the close-out ladder — push the branch, post `/review-change`'s receipt at the PR head,
record `Review: receipt current at <40-hex> · pr <url>` on the baton and `runner relay check`
PASS before `State: Complete`.

## References

- Issue: https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/34
- PR: https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/35
- Core: https://github.com/gtrabanco/pi-provider-core (v1.12.1)

## Coherence review

Last performed by the fresh-context leg 2 (relay charter obligation O12) at head `5c4f26d`, fold at `d1ea5a5`/`f81d988`, 2026-12-28:

- Every `## Evidence` row re-run at the reviewed head (AC1 extension-load probe 62 exports; AC2 `bun test` 259/0 in 17 files; AC3 rg no legacy fallback; AC4 command adapters load; AC5 workflow+scripts absent, repo-layout green; AC6 regen timestamp-only + 30 entries incl. both LoRA rows; AC8 heading parity diff empty) — reproducible: yes.
- AC integrity: AC section hash recomputed at the head — `39defe078ee82e1554d091752326f973e45b12fa141890649503bb8c0caae06e`, unchanged from triage.
- Finder axes run: code (inline degrade — three isolated attempts timed out, documented), security, verify, perf, brand (isolated); skipped: design/a11y/seo (no web/UI surface), structural self-supervising-diff clean (0 findings).
- Self-supervising-diff verdict clean at the reviewed head; gate green at the fold head.
- Findings: 4 material (F1–F4, all folded at `f81d988` and re-verified in the cycle-2 delta), 4 report-notes (V1–V4 marks in `## Log`; incl. AC2's `pi-ai-loader` wording carve-out under D1, the no-handshake-gate receipt absence, the stale comment in `value-utils.ts:12`, the stray `!` at PATTERNS.md:262).
- Two isolated auxiliary preconditions degraded in this environment, outside the change: `ceremony review cite` (the unit's gate inventory doc is absent here) and the receipt-emit's PR-head read — both re-run by hand where the contract needs them.

```text
REVIEW-VERDICT: PASS
- Findings: 4 material, 4 report-notes
- Evidence reproduced: yes
- AC integrity: unchanged from triage
```
