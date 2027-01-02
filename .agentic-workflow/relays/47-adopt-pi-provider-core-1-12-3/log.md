# Log — 47-adopt-pi-provider-core-1-12-3

## Bootstrap

- 2027-01-01 — packet created by the lane conductor (unit-lane --from-issue 47, the
  owner's message directed relay legs explicitly). Charter → the unit doc (goal +
  finish line only). Baton seeded `Draft — awaiting approval`, `Legs: none → 1`,
  `Phase: P1`.
- Owner approval for the relay: given in-chat with the invocation itself
  ("--from-issue #47 … use relay legs") — the explicit, unequivocal authorization
  the dispatch-tool's approval gate requires; the record lives here and in the
  unit doc's Log.
- Transport resolves `auto` → pi-web bridge present (doctor --check relay → ok).
- Tier routes: `commands.execute-phase` is unconfigured → `relay tiers` refuses;
  per RELAY.md §Model routing the operator names the leg model explicitly at
  dispatch (precedent: relays 34 and 40 both dispatched this way).
- Pre-dispatch `relay check`: expected FAIL until leg 1's `## Leg 1` entry is
  appended when the leg actually runs (the #34/#40 precedent; never hand-edit a
  fake entry to force a pass).
- 2027-01-02 — Leg 1 dispatched on transport: pi-web (auto: bridge present)
