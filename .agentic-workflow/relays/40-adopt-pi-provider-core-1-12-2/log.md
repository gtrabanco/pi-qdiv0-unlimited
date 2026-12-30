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
