# Charter — 47-adopt-pi-provider-core-1-12-3

## Goal

Adopt `pi-provider-core@1.12.3` (the parity release whose notice is forge issue #47,
published 2027-01-01T23:25:56Z): the dependency pin moves, the profile reports its own
package version in the X-Pi-Provider header, and the gate stays green at the baseline
count with `src/` untouched beyond that one line.

The single source of the goal is the unit doc:
`docs/fix/47-adopt-pi-provider-core-1-12-3/SPEC.md` — its **Specs** name the
requirements and its **Acceptance criteria** are the finish line (hash-sealed in the
frontmatter). The triaged step list lives in that doc's `### Triaged steps`.

Scope boundaries are the unit doc's **Non-goals** (referenced, never restated here).

## Finish line

- The unit doc's Evidence table closes every row (one per AC) with a reproduced
  command, exit and output; the Progress log records the phase done.
- Branch pushed, PR open with `Closes #47` and the unit doc as verification record.
- The relay ends Complete only after the coherence-review leg's close-out ladder
  (`runner relay closeout 47-adopt-pi-provider-core-1-12-3`) passes.
