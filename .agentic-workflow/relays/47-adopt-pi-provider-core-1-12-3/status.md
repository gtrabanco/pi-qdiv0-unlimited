# Baton — 47-adopt-pi-provider-core-1-12-3

State: Complete
Legs: 1 → 2
Phase: done
Location: branch `fix/47-adopt-pi-provider-core-1-12-3` @ b528b26b7a674de432113502009ef1597c89c2c0 (pushed; PR #48 head; receipt bound at 343c768, still current via the scope manifest)
Progress: leg 2 ran the P2 close-out and the fused coherence review (compressed lane). PR #48 open with `Closes #47` and the unit doc as verification record. Cycle 1 at 08dc8b6: 2 material findings, both folded — F1 the branch had been cut from local `main` (0dd35be, one commit ahead of origin/main) carrying the issue #46 lane's unrelated `docs/LOGS.md` entry (rebased onto origin/main 47e34b5, foreign commit dropped), F2 the missing `docs/fix/README.md` row made `unit-route` read the unit `historical` (row landed, settled `done · [#48]`). Cycle 2 delta re-review: REVIEW-VERDICT: PASS (2 material / 0 report-notes). Receipt emitted at the PR head (scope manifest recorded) and verified current. `relay check` PASS, `relay closeout` PASS. Finish line met.
Gaps: none — every charter finish-line row is satisfied; the relay ends here (the merge gate and merge are the owner's).
Evidence: `docs/fix/47-adopt-pi-provider-core-1-12-3/SPEC.md` · its `### Evidence` rows, never copied here
Checks: `relay check 47-adopt-pi-provider-core-1-12-3` · exit 0 PASS; `relay closeout 47-adopt-pi-provider-core-1-12-3` · exit 0 PASS; `relay budget` exit 0 PASS; `unit-doc validate` ok; AC section hash unchanged (bec6fd4d); gate at the PR head green (`bun test` 282/0 ×21, check/typecheck ✓54, fmt ✓61, lint 0 err, regen timestamp-only)
Review: receipt current at 343c7683fedd213ea1d104cf23392e0754f72129 · pr https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/48
Blockers: none
