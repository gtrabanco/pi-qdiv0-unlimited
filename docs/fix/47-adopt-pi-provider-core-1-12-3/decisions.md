# Issue #47 — decisions

## Resolved facts (newest last)

1. **decision | 2027-01-01 | Q: does the re-posted #46 parity notice close as a dedup-close, or force a re-adoption lane?**
   A: **dedup-close on the 1.12.2 key, and this #47 lane is the re-adoption.** Measured (2027-01-01): npm `dist-tags.latest = 1.12.3` (published 23:25:56Z) — the release issue #47's title names is exactly the three trunk bullets #46's body listed unreleased. #46 carries the same hidden `parity-dedup` marker as the closed #40 (same release key 1.12.2). Answered by measurement, no owner ask owed (the lane's Q1 from the 46 pre-spec resolves the way its option D combed: close the duplicate, bind the released content to this lane). #46's closure (comment + close) belongs to this lane's close-out as a courtesy the owner can decline; the unit is scoped to adoption.
2. **decision | 2027-01-01 | Q: relay legs or inline?**
   A: **relay legs** — owner instruction in the invocation message itself ("--from-issue #47 … use relay legs"). Recorded here and in the packet log; the baton flips Active and leg 1 dispatches as the turn's final action.
3. **decision | 2027-01-01 | Q: PATCH or MINOR for package version at release?**
   A: **PATCH** — policy by owner decision 2026-12-11 (pi MAXOR/MINOR untouched: 1.12.3 verifies against pi 1.12, same line). Recorded so the release step never re-asks.
4. **path-protection-records@1**

```text
path-protection-records@1
kind | paths | phase | date | authority | justification
justification | docs/pre-spec/2027-01-02-47-adopt-pi-provider-core-1-12-3.md, docs/fix/47-adopt-pi-provider-core-1-12-3/* | P0-seed | 2027-01-01 | execute-phase | The planning carriers this lane must commit for the relay legs to read them in fresh sessions (gitignored parent absorbed by the issue-77 escape hatch: force-add, one dir scope).
```
