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
