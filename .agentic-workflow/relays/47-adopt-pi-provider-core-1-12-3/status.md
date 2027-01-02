# Baton — 47-adopt-pi-provider-core-1-12-3

State: Active
Legs: 1 → 2
Phase: P2
Location: branch `fix/47-adopt-pi-provider-core-1-12-3` @ e153ceb (branch head; 6 commits above main 0dd35be; NOT pushed — the close-out ladder leg pushes)
Progress: P1 done — pin `^1.12.3` + lockfile; `packageVersion` seam (defensive manifest read, jiti-probed before the edit); rename-map comments; README pin lines; changeset `2027-01-02-fix-db838bd2`. Gate green at baseline (282/0 ×21 @1.3s; check/typecheck ✓54, fmt ✓61, lint 0 err/61 warn, regen timestamp-only). AC3: header `pi-qdiv0-unlimited@1.12.1` on bun+jiti paths (without seam: `@1.12.3`). AC4: 13/13 value aliases identity-true + README parity. Unit doc Evidence AC1–AC5 closed, `validate` ok, AC hash unchanged (bec6fd4d). Budget PASS.
Gaps: P2 close-out + coherence review leg (fresh context performs the final review), PR `Closes #47` + `/review-change` receipt at the PR head, `Review:` line, `relay check` + `relay closeout` PASS, `State: Complete`. Note: `relay obligations` refuses (unit carries no `### Obligations` — its triage names none; closeout does not require one at the Active shape).
Evidence: `docs/fix/47-adopt-pi-provider-core-1-12-3/SPEC.md` · its `### Evidence` rows, never copied here
Checks: `runner relay check 47-adopt-pi-provider-core-1-12-3` · exit 0 PASS at the leg-exit shape (`Legs: 1 → 2 · Phase: P2`; fp shifts with any packet edit — the verdict is the contract); `runner relay budget` · exit 0 PASS (656 est / 1200)
Review: pending — NOT performed by leg 1; a fresh runner performs it (relay-runner rule)
Blockers: none