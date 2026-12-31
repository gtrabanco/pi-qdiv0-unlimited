# Decisions — issue #43 (privacy mode image/video tools: warn + ask)

## Test corpus changes

```text
path-protection-records@1
kind | paths | phase | date | authority | justification
justification | test/issue-43-privacy-mode.test.ts | P1 | 2026-12-30 | execute-phase | Advisory from the external verify: the owner asked for a warning + confirmation ask (skippable by configuration) instead of a hard block while privacy mode is active. New RED cases (confirm accepted -> request sent; declined -> nothing sent; QDIV0_PARANOID_IMAGES=allow/block skip the ask) added alongside the existing refusal case, whose subject and assertions stay unchanged (no UI context still refuses).
```
