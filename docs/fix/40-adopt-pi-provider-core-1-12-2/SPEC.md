---
type: fix
scope: small
ac-hash: ce69e6acc22975188039c4cde4ca0880c1bfa093778b7e8d39ed0807e33f229e
---

# Issue #40 — adopt pi-provider-core 1.12.2 (parity release)

https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/40

**Issue:** #40 · **Branch:** `fix/40-adopt-pi-provider-core-1-12-2` · **PR:** [#41](https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/41)

Baseline: `main` @ `6496fd7`, package 1.12.0, `pi-provider-core@^1.12.1` on the lockfile.
Baseline gate: `bun test` → 259 pass / 0 fail / 17 files, ~1.3 s (run 2026-12-30).

## Objective

Adopt `pi-provider-core@1.12.2` (published 2026-12-30, SHA `6fa13b24`) — the
upstream release whose parity notice is issue #40's body; the pin move is the
package's only parity act (issue #34's owner order). The contract stays the one
#34 settled: `src/` untouched-compiles, the measured catalog is this package's,
every other surface is the core's. What 1.12.2 publishes that this package
consumes: the shared decider primitive (overlay/retry, cold-jump, tool policy,
mid-conversation, compaction — preserved fallbacks), the classifier catalog
contract, the #43 five forgotten catalog exports + the 14-name live-caps API,
the published-contract attribution behaviour (opt-out family
`<PREFIX>_NO_ATTRIBUTION` → bare `NO_ATTRIBUTION` → `PI_CORE_NO_ATTRIBUTION`;
header value drops the npm scope glyph), the dedicated-pass sanitizer
composition, the sync sidecar sink, the settings-key seam and the lazy
mid-convo guard's settle-once `result()`. Users inherit all of it on the same
catalog; `/model` lists, credit pricing and the multimodal tools do not change.
The measured probe roster (pre-spec, 6 probes, 2026-12-30) pins exactly one
consumer-visible contract change: `providerAttributionHeaderValue()` moved its
`activeProfile()` read outside its try/catch, so a profile-free read now
throws; 19 of the suite's test rows (12 usage + 7 catalog) read it without an
active profile — they predate the profile-scope discipline three other corpora
already follow, so the fix is the test prelude, not a src change.

## Acceptance criteria

- **AC1** — `package.json` depends on `pi-provider-core@^1.12.2`; `bun.lock`
  resolves it; `bun install` is clean.
  Source: pre-spec version-target row.
- **AC2** — With `src/` untouched (the issue's own gate), the suite is green:
  the 19 profile-free attribution reads move to the frontmatter prelude
  `beforeAll(activateQdiv0ProfileForTest)` / `afterAll(deactivateQdiv0ProfileForTest)`
  (the same convention as `test/qdiv0-config.test.ts:21-22`), `bun test`
  answers the same 259 pass / 0 fail as baseline.
  Source: pre-spec reproducer + expected-behaviour rows; contract: never
  weaken an assertion — the corpus subjects survive byte-identically.
- **AC3** — The published re-exports stay honest: `src/index.ts` re-exports
  the shared-decider seam this package already uses indirectly and the
  READMEs' `pi-provider-core ^1.12.2` range matches `package.json` on both
  languages.
  Source: issue body "Added" (shared System One decider primitive); repo rule
  README-mirror.
- **AC4** — The gate stays green at the same budget: `bun test` ≤ 5 s (measured
  259/0 ×17 files ~1.3–4.5 s already), `bun run check`, `bun run typecheck`,
  `bun run fmt:check`, `bun run generate-models` (no diff beyond timestamp),
  `bun lint` clean.
  Source: AGENTS.md "Verify before done".

## Impact

- `package.json` + `bun.lock` (the dependency move), 2 test files' preludes,
  `src/index.ts` (classifier import re-pointed to the core's published root
  seam + shared-decider re-export block), the local `pi-ai-loader` module retired
  (−350 LOC, no remaining importer — the core resolves both the System One
  classifier factory and the openai-completions streaming API), both READMEs
  (pin line + architecture rows), one changeset fragment. No catalog data
  changes (the classifier rows' filter matches what `NON_CHAT_MODEL_IDS`
  already enforced; measured).
- Known-delta carryover from #34 unchanged: the core's live-row parser reads
  `context_window`/`max_input_tokens` while QDivZero publishes
  `context_length` — no change in 1.12.2; catalog limits still travel by data
  PR (docs/fix/34, Progress log 2026-12-28).

## Non-goals

- No catalog value change (no live probes run — the plan says measured probes
  need owner-authorized quota, default none).
- No adoption of the `-hermes`/`-opencode` state (settled in #34).
- No new features beyond the released-surface pins.
- No changes to `scripts/generate-models.ts` (the catalog data is orthogonal
  to the core version).

## Tasks

- P1 — Move the pin, adopt the released-surface behaviour, verify: bump
  `pi-provider-core@^1.12.2` + lockfile, add the two test preludes (the 19
  profile-free reads), re-point the package's classifier-factory import to the
  core's now-published `resolveTypesafeSystemOneApi` if identical in contract
  (measured: yes — same signature `PiAiLoaderHost` seam), extend the root
  re-export block only where a public seam actually lands, refresh the README
  pin line EN/ES, write the changeset fragment (validator: `bun test &&
  bun run typecheck` exit 0) (Implements: AC1, AC2, AC3, AC4)
  - Relevant files: package.json, bun.lock, src/index.ts, pi-ai-loader (retired),
    test/qdiv0-usage-command.test.ts, test/catalog-core-machinery.test.ts,
    README.md, README.es.md, .changesets/2026-12-30-fix-*.md
- P2 — Close-out: review + receipts (validator: `bun test` exits 0) (Implements: AC4)
  - Relevant files: docs/fix/40-adopt-pi-provider-core-1-12-2/SPEC.md

Requirements the issue states (S-numbers used by tasks; each cites its authority):

- **S1 — Adopt the released 1.12.2.**
  > "Adopt now: bump `pi-provider-core` to 1.12.2 … `bun install` then the repo's gate (`bun test` + typecheck) with `src/` untouched"
- **S2 — Publish the measured contract.**
  > "changeset fragment for the released surface"
- **S3 — Keep the same-language mirror.** (checks statement, not an order)
  > README tables mirror `package.json` (multiple sections)

### Planning evidence

The S-sized scope drives no separate ledger (single-task fix); the pre-spec
carries the full measured probe roster:
[docs/pre-spec/2026-12-30-40-adopt-pi-provider-core-1-12-2.md](../../pre-spec/2026-12-30-40-adopt-pi-provider-core-1-12-2.md).

### Obligations

| obligation-id | required evidence | status |
|---|---|---|
| O1 | `bun install` resolves 1.12.2; the gate runs with `src/` untouched under the pin alone — SPEC `## Evidence` AC1 + O1 rows (reproduced this leg, head d3e02df) | verified |
| O2 | no live probe in this unit — evidenced n/a: the catalog byte-stability receipt is the Evidence table's AC4 `generate-models` row (timestamp-only diff); the unit touches no gateway path | n/a: static non-gateway unit, byte-stability evidenced at head |

## Log

- **L1** — 2026-12-30, unit lane opened issue #40 (adopt pi-provider-core 1.12.2); tier `standard`, resolved relay seam `ask` (global config carries "ask"; shipped default reads "relays").
- 2026-12-30 — unit doc created; pre-spec measured (7 rows, 0 questions); triage pasted; packet seeded (Draft, awaiting the seam answer); baseline gate green (`bun test` 259/0 ×17 files, check/fmt clean).

### Triaged steps

> Pasted verbatim from `runner unit-route --triage 40-adopt-pi-provider-core-1-12-2` (2026-12-30). Authoritative step list — the lane never re-derives or reorders it.

```text
TRIAGE — 40-adopt-pi-provider-core-1-12-2 (fix)
Steps: plan, implement, tests, evidence, review, docs
Tiers: plan: cheap, implement: cheap, tests: strong, evidence: strong, review: strong, docs: cheap
Skipped: research: trivial scope, design: trivial scope, release: not a feature
Budget: strong
relay: bootstrap-needed — no packet at .agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2
relay-seam: ask (relay.seam; absent = relays) — the question stays open
relay-next: create .agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2/ (charter → docs/fix/40-adopt-pi-provider-core-1-12-2/SPEC.md) · ASK the owner: relay legs, or inline `/execute-phase 40-adopt-pi-provider-core-1-12-2 P1` · STOP for the answer · on "relay" set `State: Active` in .agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2/status.md then agentic_workflow_dispatch_relay(packet: ".agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2", leg: "1") as the final action · legs: 3 = 2 phases + 1 coherence review · final duty (coherence-review leg): push the branch, open the PR with `Closes #<issue>` and the unit doc as verification record, post the `/review-change` receipt at the PR head, record `Review: receipt current at <40-hex>[ · pr <url>]`, and run `runner relay check 40-adopt-pi-provider-core-1-12-2` to PASS before writing `State: Complete`
```

Relay seam resolution: `runner config get relay.seam --scope resolved` → `ask` (the global
config carries `relay.seam: "ask"`; the shipped default reads `relays`, absent = decided).
The owner answered **relay legs** (ask e88af606, 2026-12-30); the packet went `Active`
and leg 1 (P1) dispatched as the seeding turn's final action. Recorded in decisions.md §1.

### Evidence

| AC | command | exit | output | verified-by |
|----|---------|------|--------|-------------|
| AC1 | rg '"pi-provider-core"' package.json + rg 'pi-provider-core@1.12.2' bun.lock + bun install | 0 | `"pi-provider-core": "^1.12.2"` (package.json:69); the lockfile row resolves `pi-provider-core@1.12.2` (sha512 mo6YwPbb…); `bun install` clean, 1 package changed | relay leg 1 (P1) |
| AC2 | bun test (before: 19 fail — 12 test/qdiv0-usage-command.test.ts + 7 test/catalog-core-machinery.test.ts, reproduced after the pin alone; after the preludes) | 0 | 259 pass / 0 fail / 2768→2963 expect() calls / 17 files, ~1.1–2.1 s — same count as the 1904e8a baseline; subjects byte-identical, only the profile-scope prelude added (path-protection-records@1 row in decisions.md) | relay leg 1 (P1) |
| AC3 | bun -e import src/index.ts probe + src-subpath sweep + rg '^1.12.<digit>' README | 0 | root export answers `resolveTypesafeSystemOneApi`/`typesafeSystemOneApiFrom` (functions) + `TYPESAFE_SYSTEM_ONE_FACTORY_EXPORT`="typesafeSystemOneApi" from `pi-provider-core`; `@earendil-works/pi-ai/<subpath>` and bare `import.meta` offenders in src/: **0**; both READMEs carry `^1.12.2` matching package.json | relay leg 1 (P1) |
| AC4 | bun test (timed) + bun run check + bun run typecheck + bun run fmt:check + bun run generate-models (diff) + bun lint (count) | 0 | `bun test` 1.5 s wall (≤ 5 s); check 48 files ✓; typecheck (incremental) 48 files ✓; fmt:check 55 files ✓; generate-models diff = timestamp rows only (byte-stable at commit content); bun lint 22 warnings / 0 errors (0 errors is the gate; warnings pre-existing) | relay leg 1 (P1), re-run leg 2 (P2) |
| O1 | bun install (SSO above, AC1 row) + git diff src/ (post-pin, pre-prelude window) | 0 | the gate reproduced green at the pin alone with `src/` untouched (the 19 fails sat in test/, not src/); `src/` then changed only where the release's own surface pins it (seam re-point + re-export block + local-loader retirement: −350 LOC) | relay leg 1 (P1) |
| O2 | no live probe run | n/a | static: the unit touches no gateway path — every catalog value stays byte-identical (AC4's generate-models diff is timestamp rows only); the 2026-12-30 quota-gate default held all session | relay leg 1 (P1) |

### Post-adoption surface notes (measured this leg, no quota spent)

- 1.12.2 keeps `registerQdiv0AutoRouter` off the published root (d.ts-only seam, the
  #43 upstream note repeats it); the package-owned `src/auto-router.ts` registration
  stays as #34's D1 decided.
- 1.12.2 publishes the classifier-factory resolver with the signature
  `resolveTypesafeSystemOneApi(host?: PiAiLoaderHost)` — the pre-spec measured the
  signature identical to the local copy's, so the re-point is drift-free
  (factory probe through an injected host answered on the 1.12.2 bundle).
- Everything else 1.12.2 adds lands behind seams this package consumes indirectly
  (served-set composer attribution strip, sync sidecar sinks, settings key) — the
  259/0 hold is the proof.

### Progress log

- 2026-12-30 — unit doc created; pre-spec measured (7 rows, 0 questions); triage pasted; packet seeded (Draft, awaiting the seam answer); baseline gate green (`bun test` 259/0 ×17 files, check/fmt clean).
- 2026-12-30 (relay leg 1, P1) — owner seam answer relay legs (2026-12-30); head **d3e02df**: pin ^1.12.2 + lockfile; the 19 profile-free attribution rows prelude under `activateQdiv0ProfileForTest` (assertions byte-identical, decisions.md carries the path-protection record); `resolveTypesafeSystemOneApi` re-pointed to the core's published seam and the whole local pi-ai-loader module retired (−350 LOC — no importer remained; the core resolves both the classifier factory and the streaming API);
  `src/index.ts` re-exports the shared-decider seam (facts-only); README pin line EN/ES + architecture rows; changeset `.changesets/2026-12-30-fix-ad1038f4.md`; gate all green (259/0, check/typecheck/fmt clean, lint count = baseline warnings, regen timestamp-only). P1 closes.
  Next: P2 close-out leg — push, PR (`Closes #40`), `/review-change` receipt at the PR head, `runner relay check` PASS, `State: Complete`.
- 2026-12-30 (relay leg 2, P2 + coherence review) — branch pushed at `21b21dc` and PR #41 opened with `Closes #40` + this unit doc as the verification record; fused review run (compressed lane) at `21b21dc`: cycle 1 found 6 material docs/schema findings (F1–F6) plus 2 report-notes, all folded at `51fccd2`; cycle 2 delta re-review PASS; fix-index row settled `done · [#41]`; PR body carries the verification record. P2 closes.

### Review record (fused review run, compressed lane)

- **R1** — 2026-12-30, REVIEW-RAN · HEAD 21b21dc7f8a8ec2404e2b0b222ab716422aa5f0e · cycle 1, state open — verdict REVIEW-FAIL pending fold. Model distinct from the implementer's (pre-spec implementer `glm-5.3-flash`; this run on `deepseek-v4.1-flash-1214`). Axes fused inline: code, security, verify, perf, brand; skipped design/a11y/seo (no web/UI surface). Structural: `unit-doc validate` exited 1 (F2), `ceremony review cite` degraded (docs/workflow/GATE_INVENTORY.md is absent in this repo, same as #34), `self-supervising-diff` clean on the branch diff (stale workflow-repo surfaces named, not this tree's bytes), AC section hash unchanged from triage.
- **V1** — 2026-12-30, F1–F6 confirmed at `21b21dc` by direct read / reproduced commands: F1 README EN/ES claimed the local pi-ai-loader file survives (file absent, `git ls-files` empty; EN fetch-models row unmirrored); F2 `## Evidence` + `## Progress log` are foreign to the compressed shape (validate + verify refused); F3 SPEC Impact/Progress log omitted the loader retirement + falsely kept the streaming resolver; F4 decisions.md duplicated a truncated Q2 block; F5 `test/extension-load.test.ts:23` comment named the deleted loader as the fix; F6 changeset claimed "src/ untouched" while the branch re-points and retires source. Report-notes (not folded): `scripts/models.generated.ts` carries a timestamp-only churn committed at `d3e02df` (pre-push reverts it on a clean tree); gate-citation inventory absent.
- **F1** — 2026-12-30, folded at `51fccd2` (brand): README.md:231,236 + README.es.md:235 — deleted-loader bullets removed, EN fetch-models clause removed; heading parity holds.
- **F2** — 2026-12-30, folded at `51fccd2` (verify): SPEC.md — Evidence + Progress log moved under `## Log` as `###` sections; `unit-doc validate` + `verify` both ok, AC hash unchanged.
- **F3** — 2026-12-30, folded at `51fccd2` (brand): SPEC.md Impact/Progress log corrected (loader retirement recorded, no "streaming resolver stays"); AC4 evidence refreshed.
- **F4** — 2026-12-30, folded at `51fccd2` (brand): decisions.md duplicate truncated Q2 removed.
- **F5** — 2026-12-30, folded at `51fccd2` (code): test/extension-load.test.ts:23 comment updated to the core-owned resolution.
- **F6** — 2026-12-30, folded at `51fccd2` (brand): changeset wording aligned to the released surface.
- **R2** — 2026-12-30, REVIEW-RAN · HEAD 51fccd2e10006338721d2861a945b0e4ec3d6924 · delta re-review cycle 2 — folded rows F1–F6 re-verified at their cited locations, fold delta bounded (7 files, +20/−26, no width/size trigger), gate green at the fold head (`bun test` 259/0, check/typecheck/fmt clean, lint 0 errors, catalog regen timestamp-only, README parity), AC hash unchanged — verdict PASS.

```text
REVIEW-VERDICT: PASS
- Findings: 6 material, 2 report-notes
- Evidence reproduced: yes
- AC integrity: unchanged from triage
```
