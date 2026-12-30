# Issue #40 — decisions

## Open questions and resolutions

1. **Q: relay legs or inline for P1?**
   A: **relay legs** — owner answer (2026-12-30, ask e88af606). The resolved seam was
   `ask` (global config carries `relay.seam: "ask"`; the shipped default reads
   `relays`), so the bootstrap question was owed and stopped for the answer
   (RELAY.md §Bootstrap step 3). Precedent: the #34 lane's owner answered
   relay legs too. Baton flips to `Active`, leg 1 dispatches as the turn's final
   operational action; the leg model is named explicitly (the cheap tier's
   `commands.execute-phase` route is unconfigured — operator wins per field,
   RELAY.md §Model routing).
2. **Q: is the 19-failure class an upstream defect?**
   A: no — recorded as a measured contract tightening, not a bug: the profile
   read leaving `providerAttributionHeaderValue()`'s try/catch makes the
   profile-free attribution read throw. The production path activates the
   profile first (src/index.ts step 1); the two corpora predate the
   profile-scope discipline the other test files follow
   (test/qdiv0-config.test.ts:21-22). The fix is the test prelude. Q closed by
   probe (probe-122 vs probe-121, 2026-12-30). Recorded in the pre-spec's
   expected-behaviour row with its receipt.
