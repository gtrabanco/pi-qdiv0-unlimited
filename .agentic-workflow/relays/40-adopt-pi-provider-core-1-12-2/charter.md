# Charter — 40-adopt-pi-provider-core-1-12-2

## Goal

Adopt `pi-provider-core@1.12.2` (the parity release whose notice is forge issue #40):
the dependency pin moves, the released-surface behaviour lands here honestly, and the
gate stays green with `src/` untouched-compiling.

The single source of the goal is the unit doc:
`docs/fix/40-adopt-pi-provider-core-1-12-2/SPEC.md` — read its **Objective**,
**Acceptance criteria** and **Tasks** sections. The triaged step list lives in that doc's
`### Triaged steps`.

Scope boundaries are the unit doc's **Non-goals** (referenced, never restated here).

## Finish line

- The unit doc's every **Acceptance criteria** row carries an Evidence row with a
  reproduced command, exit and output, and the Progress log closes the last phase.
- Branch pushed, PR open with `Closes #40` and the unit doc as verification record,
  and `/review-change`'s receipt posted at the PR head.
- The baton reads `Review: receipt current at <40-hex>[ · pr <url>]` and
  `runner relay check 40-adopt-pi-provider-core-1-12-2` is PASS before `State: Complete`.
