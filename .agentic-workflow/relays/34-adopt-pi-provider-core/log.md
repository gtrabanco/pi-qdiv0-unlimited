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

## Leg 2 (coherence review · close-out ladder) — relay complete

- 2026-12-28 — duty: fresh-context review of the settled head (O12) + close-out ladder. Workspace
  precondition fixed first: packet-only commit e9de9c1 pushed so the tree is clean/current vs origin.
- 2026-12-28 — structural checks: AC section blob recomputed at the reviewed head 5c4f26d =
  `39defe07…` (unchanged from triage); `self-supervising-diff` clean on main...5c4f26d (0 findings on
  the diff; 21 stale/empty supervised surfaces are workflow-repo paths, not this tree's bytes);
  PR #35 OPEN, rollup SUCCESS; `ceremony review cite` degraded in this workspace (no
  docs/workflow/GATE_INVENTORY.md) — gate evidence re-run by hand instead. Topology receipt:
  tier missing → mode isolated → five applicable axes (code, security, verify, perf, brand) as
  isolated passes; design/a11y/seo skipped (no web/UI surface).
- 2026-12-28 — finder results: security PASS, perf PASS, verify FAIL (receipts missing + AC2
  wording note + the URL), brand FAIL (3 ES mirror drifts + URL + fence note); the code pass
  degraded inline at the orchestrator's model after three isolated attempts timed out (~25 min,
  recorded in the unit doc's Coherence review section), 16 checklist items: 15 pass / 1 note, no
  extra row. Verify's receipt finding resolved per gate-producer@1's "absent" clause: this repo has
  no handshake gate (`scripts/local-gate.ts` absent), so the gate run is recorded as the G-line
  absence route evidence, never a fabricated receipt (gate-receipt verify exit 3 stays the honest
  state, disclosed in the report).
- 2026-12-28 — persist (commit 9e350c7): unit-doc findings carrier repaired from the crate's own
  template (findings-table@1 header + Log L1) and F1–F4 appended via `ceremony findings append`;
  REVIEW-RAN (R1) + finding mark VF-2 recorded. Verdict cycle 1: REVIEW-FAIL.
- 2026-12-28 — fold (commits d1ea5a5, f81d988): ES "Núcleo del provider" row added, "Refresco de
  capacidades en vivo" row retired, "Ámbito del catálogo" row rewritten to the shipped
  conservative-placeholder behavior, attribution row ported, references list aligned, EN peer-range
  URL fixed (github.com/github.com → github.com). Gate green at the fold head (bun test 259/0,
  check/typecheck/fmt clean, catalog regen no-diff). Rows F1–F4 folded via the CLI; F-lines
  appended; sweep: 0 survivors of the deleted truths.
- 2026-12-28 — cycle-2 delta re-review: fold delta bounded (3 files, +8/−9, no width/size trigger),
  folded rows re-verified at their cited lines, verdict PASS (R2 mark). REVIEW-VERDICT block +
  `## Coherence review` section written into the unit doc (commit 8e0b4f5); AC hash re-checked
  unchanged after the edit.
- 2026-12-28 — close-out ladder: branch pushed (pre-push gates green), PR head = 8e0b4f5,
  `review-receipt emit` exit 0 with `--scope-base main` (affecting-path manifest recorded, so packet
  commits cannot void it), `review-receipt verify --pr 35` exit 0 current; PR body gains the
  verification-record section; O12 flipped verified → obligations 13/13 PASS; baton
  `Review: receipt current at <head> · pr <url>`, State: Complete; `relay check` PASS,
  `relay closeout` PASS (next: /audit-pr). Handoff: none — the relay is complete.
- 2026-12-28 — currency repair at the final head: the first receipt (8e0b4f5) went stale when the
  packet + O12 flip committed after it (docs b7a92a8). The O12 cell flip is an affecting path for the
  scope manifest (only .agentic-workflow/relays/, docs/LOGS.md etc. are exempt there; the
  `docs/fix/<unit>/` root is ceremony-bookkeeping for attribution only). Re-verified the delta by
  hand: planning-obligations.md O12 planned → verified + packet log/status only — check updates, not
  reviewed behavior; AC hash unchanged; no open BLOCKER/CRITICAL (carrier 0). `review-receipt emit`
  re-run at b7a92a8 (exit 0, current), then the keystones re-checked: relay check PASS,
  relay closeout PASS, review-receipt verify exit 0.
