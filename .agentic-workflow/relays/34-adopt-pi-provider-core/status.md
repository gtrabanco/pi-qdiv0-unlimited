# Baton — 34-adopt-pi-provider-core

State: Active
Legs: 1 → 2
Phase: done
Location: branch `feat/adopt-pi-provider-core-issue-34` @ b4f180efbe891c214d8fa8fb1f282f7478de9341 (pushed; PR #35 head)
Progress: leg 1 closed P2 records — fix index row settled to the crate-parsed 3-cell shape (`unit-route 34` → status done · route close-out · next `/audit-pr`), P2 evidence row and progress line in the unit doc, gate re-run at head green (259/0, check/typecheck/fmt clean, catalog regen timestamp-only, README heading parity holds). Branch pushed to origin (5 commits); PR #35 OPEN, MERGEABLE.
Evidence: `docs/fix/34-adopt-pi-provider-core/SPEC.md` · its `## Evidence` table and `## Progress log` lines, never copied here
Gaps: obligations O12 open — fresh-context coherence review (re-run each Evidence row, AC hash unchanged) with the `REVIEW-VERDICT` block in the unit doc; `/review-change` receipt posted at the PR head (`review-receipt verify --pr 35` exit 3, none yet); baton `Review: receipt current at <40-hex> · pr <url>`; `State: Complete` after `runner relay check` PASS. Packet commits and `.agentic-workflow/relays/` are non-affecting for the receipt.
Checks: `agentic-workflow unit-route 34` → status done · route close-out (exit 0) · `bun test` 259/0 · `bun run check`/`typecheck`/`fmt:check` clean · `agentic-workflow relay obligations 34-adopt-pi-provider-core` → exit 1 (O12 open) · `agentic-workflow relay check 34-adopt-pi-provider-core` → PASS
Review: pending
Blockers: none
