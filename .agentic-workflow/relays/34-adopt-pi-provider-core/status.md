# Baton — 34-adopt-pi-provider-core

State: Active
Legs: 1 → 2
Phase: done
Location: branch `feat/adopt-pi-provider-core-issue-34` @ 20cbe67d6db8a50294d89e6a201e6c9d45214fd5
Progress: leg 1 closed P2 records — fix index row settled to the crate-parsed 3-cell shape (`unit-route 34` → status done · route close-out · next `/audit-pr`), P2 evidence row and progress line in the unit doc, gate re-run at head green (259/0, check/typecheck/fmt clean, catalog regen timestamp-only, README heading parity holds).
Evidence: `docs/fix/34-adopt-pi-provider-core/SPEC.md` · its `## Evidence` table and `## Progress log` lines, never copied here
Gaps: obligations O12 open — fresh-context coherence review (re-run each Evidence row, AC hash unchanged) with `REVIEW-VERDICT` in the unit doc; `/review-change` receipt posted at the PR head; baton `Review: receipt current at <40-hex> · pr <url>`; `State: Complete` after `runner relay check` PASS. Branch commits are ahead of origin (docs commits) — push owed as part of the close-out ladder.
Checks: `agentic-workflow unit-route 34` → status done · route close-out (exit 0) · `bun test` 259/0 · `bun run check`/`typecheck`/`fmt:check` clean · `agentic-workflow relay obligations 34-adopt-pi-provider-core` → exit 1 (O12 open)
Review: pending
Blockers: none
