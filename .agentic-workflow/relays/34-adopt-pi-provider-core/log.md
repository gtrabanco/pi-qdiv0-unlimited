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
- 2026-12-28 — result: `docs/fix/README.md` active-fixes row was mis-parsed by the router
  (`unit-route 34` read status `absent` → route `historical`): the crate's standalone fix
  index parses `| [#N](issue-url) | topic | status |` (3 cells), not the 5-column template
  row. Settled to `| [#34](issues/34) | adopt-pi-provider-core | done · [#35](pull/35) |`
  (the unit doc carries its PR URL, so `roadmap-settle` requires `done · [#PR](url)`).
  `unit-route 34` now: status done · route close-out · next `/audit-pr`.
- 2026-12-28 — gate re-run at 20cbe67: `bun test` 259/0 (17 files), `bun run check` /
  `typecheck` / `fmt:check` clean, `generate-models` timestamp-only diff (reverted),
  README heading parity diff empty. Unit doc `validate` ok, AC section hash unchanged
  (`39defe07…`). P2 evidence row + progress line added.
- 2026-12-28 — checks: `relay obligations` exit 1 (O12 open — review verdict + receipt);
  `relay check` PASS before this leg's packet edit; `review-receipt verify --pr 35` exit 3
  (no receipt yet); `gate-receipt verify` exit 3 (missing — close-out ladder runs in the
  last leg, and this repo carries no `scripts/local-gate.ts`).
- 2026-12-28 — commit 20cbe67 (docs); branch is 3 commits ahead of origin — push owed by
  the close-out ladder leg. Handoff to leg 2: fresh-context coherence review + receipt.
- 2026-12-28 — packet commit b4f180e; branch pushed to origin (pre-push typecheck OK);
  PR #35 head now b4f180e, OPEN, MERGEABLE. `relay check` PASS, `relay budget` PASS
  (656 est / 36 lines). Handoff: leg 2 (coherence review + close-out ladder).

- 2026-12-28 — Leg 2 dispatched on transport: pi-web (auto: bridge present)
