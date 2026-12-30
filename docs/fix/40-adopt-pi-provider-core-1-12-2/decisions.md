# Issue #40 — decisions

## Open questions and resolutions

1. **Q: relay legs or inline for P1?**
   A: owned by the owner — the resolved seam is `ask` (global config carries
   `relay.seam: "ask"`; the shipped default reads `relays`). Pending; the lane
   ends this turn with the question and stops for the answer per RELAY.md
   §Bootstrap step 3. Precedent: the #34 lane's owner answered *relay legs*.
2. **Q: is the 19-failure class an upstream defect?**
   A: no — recorded as a measured contract tightening, not a bug: the profile
   read leaving `providerAttributionHeaderValue()`'s try/catch makes the
   profile-free attribution read throw. The production path activates the
   profile first (src/index.ts step 1); the two corpora predate the
   profile-scope discipline the other test files follow
   (test/qdiv0-config.test.ts:21-22). The fix is the test prelude. Q closed by
   probe (probe-122 vs probe-121, 2026-12-30).
