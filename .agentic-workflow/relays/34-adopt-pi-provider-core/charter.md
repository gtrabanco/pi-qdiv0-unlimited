# Charter — 34-adopt-pi-provider-core

## Goal

Closed the adoption of `pi-provider-core` as this package's provider nucleus and the
PR #35 delivery: the unit's remaining obligations settled, the coherence review performed by
a fresh context, and the review receipt current at the PR head.

The single source of the goal is the unit doc:
`docs/fix/34-adopt-pi-provider-core/SPEC.md` — read its **Objective**, **Acceptance
criteria** (frozen, `ac-hash: 39defe078ee82e1554d091752326f973e45b12fa141890649503bb8c0caae06e`)
and **Tasks** sections. The triaged step list lives in that doc's `### Triaged steps`.

Scope boundaries are the unit doc's **Non-goals** (referenced, never restated here).

## Finish line

- Every row of the obligations ledger (`docs/fix/34-adopt-pi-provider-core/planning-obligations.md`)
  is `verified` or an evidenced `n/a` — `runner relay obligations 34-adopt-pi-provider-core` exits 0.
- A fresh-context coherence review ran and its verdict is recorded in the unit doc.
- Branch pushed, PR #35 carries `Closes #34` and the unit doc as verification record, and
  `/review-change`'s receipt is posted at the PR head.
- The baton reads `Review: receipt current at <40-hex> · pr <url>` and
  `runner relay check 34-adopt-pi-provider-core` is PASS before `State: Complete`.
