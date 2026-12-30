# Log — 40-adopt-pi-provider-core-1-12-2

## Bootstrap

- 2026-12-30 — packet created by the lane conductor (unit-lane --from-issue 40).
  Charter → docs/fix/40-adopt-pi-provider-core-1-12-2/SPEC.md (goal + finish line only).
  Baton seeded `Draft — awaiting approval`, `Legs: none → 1`, `Phase: P1`.
  Seam: the router prints `relay-seam: ask` (resolved global `ask`; the shipped default
  reads `relays`) — under `ask` the lane asks the owner and stops for the answer
  (RELAY.md §Bootstrap step 3); the question carries both options and the dispatch is
  never made without it. Transport resolves `auto` → the pi-web bridge passed
  (`doctor --check relay` → ok).

- 2026-12-30 — first `relay check`: FAIL for the same bootstrap shape issue #34's packet recorded
  (log.md carries no `## Leg <id>` entry before leg 1 dispatches; the checker wants one). Repair
  matches the #34 precedent: leg 1's entry is appended when the leg runs; the pre-dispatch FAIL
  and the dispatch-unresolved route (`commands.execute-phase` unconfigured; the operator names the
  model per RELAY.md §Model routing) are recorded here, not repaired by hand-editing the log with
  a fake leg entry.

- 2026-12-30 — owner answered the seam question: **relay legs** (ask e88af606). Baton flipped to
  `Active`; baton commit will ride the leg-1 work. The leg-1 model is named explicitly at dispatch
  (the cheap tier's `commands.execute-phase` route is unconfigured — the operator wins per field,
  RELAY.md §Model routing).
- 2026-12-30 — Leg 1 dispatched on transport: pi-web (auto: bridge present)

## Leg 1 (P1 — pin move + adoption + validator)

- 2026-12-30 — Leg 1 ran on the named model (operated). Chose the slice: the whole
  P1 task (unit doc's P1 bullet) — pin, adoption, validator, READMEs, changeset —
  because one context fits it and the P2 leg needs the records settled first.
- Reproduced the pre-spec's 19-fail class at the pin alone (12 usage + 7 catalog;
  every failure the measured "no provider profile active" throw from
  `providerAttributionHeaderValue()`), then applied the preludes
  (beforeAll/afterAll `activateQdiv0ProfileForTest`, the test/qdiv0-config.test.ts
  convention) to both corpora — 259/0 restored, same count as baseline. Assertions
  byte-identical; the path-protection-records@1 justification is recorded in the
  unit's decisions.md (the gate initially blocked the catalog corpus edit as a
  protected path; the recorded answer is allow-with-justification, logged here per
  the packet gate). The packet's own bash-append was also refused — the guard
  named the legitimate write/edit path; this file was rewritten through it.
- Re-pointed `resolveTypesafeSystemOneApi` to the core's published seam (the
  package's only consumer was src/index.ts; the local `src/pi-ai-loader.ts`
  classifier half retired, −350 LOC — measured the 1.12.2 signature identical).
  The streaming resolver stays under src/ unchanged. `src/index.ts` re-export
  block grew by the shared-decider seam (facts-only, per AC3). README EN/ES pin
  + arch rows; changeset 2026-12-30-fix-ad1038f4. Commits: d3e02df (work),
  03cda30 (Evidence + Progress log in the unit doc).
- Checks at d3e02df: `bun test` 259/0 ×17 files (1.1–2.1 s), check + typecheck ✓
  48 files, fmt:check ✓ 55, `bun lint` 23 warnings / 0 errors (baseline-identical),
  `generate-models` timestamp-only and byte-stable at commit content.
- AC3 exploration: the 1.12.2 root export serves the decider seam
  (`resolveTypesafeSystemOneApi`, `typesafeSystemOneApiFrom`, the lazy-entry
  constants); `registerQdiv0AutoRouter` is still not exported (d.ts-only seam —
  the package-owned router stays, per #34's D1). src/ pi-ai-subpath / bare-meta
  offender sweep: 0. Extension-load probe: provider qdiv0, commands
  qdiv0-usage/-debug/-settings, 4 tools.
- Next: leg 2 = P2 close-out + the coherence review the triage's final duty names
  (push, PR `Closes #40` with the unit doc as verification record,
  /review-change receipt at the PR head, baton `Review:` line,
  `runner relay check` PASS, `State: Complete`). Dispatch note: `relay tiers`
  exit 2 on the pending leg (`$.commands.execute-phase` unconfigured — no model
  reference); the operator names the model at dispatch per §Model routing, the
  repair the leg-1 dispatch already used. `relay check` PASS at fp 69252209
  after the baton cursor moved to `Legs: 1 → 2 · Phase: P1` (the leg-exit shape
  the checker; the pre-check FAIL at `Legs: none → 1` was the same cursor rule,
  not packet damage).

## Leg 2 (P2 close-out + fused review) — relay complete

- 2026-12-30 — Leg 2 ran on the named model (operated; `deepseek-v4.1-flash-1214`,
  distinct from the pre-spec implementer `glm-5.3-flash`). Chose the slice: the
  whole P2 close-out plus the coherence review the triage's final duty names —
  push, PR #41, review, receipt, baton/close-out.
- Pushed the branch at 21b21dc and opened PR #41 with `Closes #40` + the unit doc
  as verification record.
- Fused coherence review (compressed lane) at HEAD 21b21dc: axes code, security,
  verify, perf, brand run sequentially inline (resolve-passes spawn:inline floor;
  design/a11y/seo skipped — no web/UI surface); `ceremony review cite` degraded
  (no docs/workflow/GATE_INVENTORY.md in this repo, same as #34);
  `self-supervising-diff` clean on the branch diff (stale workflow-repo surfaces
  named, not this tree's bytes); AC section hash unchanged.
- Cycle 1 verdict REVIEW-FAIL with 6 material findings (F1–F6), recorded in the
  unit doc Log: F1 README EN/ES claimed the deleted src/pi-ai-loader.ts survives
  + EN fetch-models row unmirrored; F2 `## Evidence`/`## Progress log` appended
  to the compressed doc made `unit-doc validate`/`verify` refuse (half-migrated
  sections); F3 SPEC Impact/Progress log omitted the loader retirement and
  falsely kept the streaming resolver; F4 decisions.md duplicated a truncated
  Q2; F5 test/extension-load.test.ts:23 comment named the deleted loader as
  the fix; F6 changeset claimed "src/ untouched" while the branch re-points and
  retires source. Report-notes (not folded): generated-timestamp churn at
  d3e02df; gate-citation inventory absent. The compressed carrier has no
  `## Findings` table, so findings live as Log lines (no findings ledger write
  path exists for compressed docs).
- Fold commit 51fccd2 (7 files, +20/−26): READMEs corrected (loader bullets and
  EN extra clause removed; heading parity holds), SPEC Evidence/Progress moved
  under `## Log` as `###` sections (validate + verify ok; AC hash unchanged),
  Impact/Progress text corrected (loader retirement; no "streaming resolver
  stays") and AC4 figures refreshed, decisions.md deduped, stale test comment
  fixed, changeset wording aligned, fix-index row settled `done · [#41]`.
- Cycle 2 delta re-review at 51fccd2: fold delta bounded (7 files, +20/−26, no
  width/size trigger), F1–F6 re-verified at cited locations, gate green at the
  fold head (`bun test` 259/0, check/typecheck/fmt clean, lint 0 errors, catalog
  regen timestamp-only, README parity), AC hash unchanged — verdict PASS
  (`REVIEW-VERDICT: PASS`, 6 material / 2 report-notes). Record + verdict commit
  e6a910d.
- Close-out ladder: branch pushed at e6a910d (PR #41 head); `review-receipt emit
  --pr 41 --head e6a910d… --scope-base main` exit 0 — receipt current at
  e6a910d483d1bc85a05978d8e0e402f63f35c364 (scope manifest recorded); baton
  `Review: receipt current at e6a910d… · pr …/pull/41`, State: Complete;
  `relay obligations` PASS (2 rows: 1 verified, 1 n/a), `relay check` PASS,
  `review-receipt verify --pr 41` exit 0 current, `relay closeout` PASS. PR #41
  OPEN, awaiting the human merge. Handoff: none — the relay is complete.
