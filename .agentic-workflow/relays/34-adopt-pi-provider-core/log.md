# Log — 34-adopt-pi-provider-core

## Bootstrap

- 2026-12-28 — packet created by the lane conductor (unit-lane --from-issue 34) after the
  plan close commit 0004ddb. Charter → docs/fix/34-adopt-pi-provider-core/SPEC.md (goal +
  finish line only). Baton seeded `Draft — awaiting approval`, `Legs: none → 1`,
  `Phase: P2` (the first unfinished phase; P1 was executed inline 2026-12-28 under the
  owner's session, commit 1006a94, PR #35 open). Seam answer: relay legs — owner
  instruction in the invocation, confirmed by `runner config get relay.seam` → `relays`
  (decided value executes by code, no question printed). Transport resolved by config
  `relay.transport=auto`.
- 2026-12-28 — first `relay check`: FAIL (log carried no `## Leg <id>` entry before leg 1
  dispatched; bootstrap entry only). Repair: this bootstrap-entry-only log is the shape the
  seeding section describes; the checker wants the leg entry present at dispatch time, so
  leg 1's entry is appended when the leg runs and the pre-dispatch FAIL is recorded here.

## Leg 1 (execute · cheap) — P2 close-out

- 2026-12-28 — dispatched via `agentic_workflow_dispatch_relay` from the bootstrap question
  (seam `relays`, owner instruction "use relay legs"). Duty: record the P2 close-out —
  unit-doc status + index settle, obligations flip (O12 stays open until the receipt),
  evidence/progress rows for the plan-close work, baton refresh, handoff to leg 2.

