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

## Leg 1 (P1 — pin move + packageVersion seam + records)

- 2027-01-02 — Leg 1 ran on the inherited model (operated). Chose the slice:
  the whole P1 task (pin, seam, comments, READMEs, changeset) because the
  baton named it first and the review/close-out leg needs the settled head.
- Release state re-verified before applying (S1): npm `dist-tags.latest`
  still `1.12.3` (2027-01-01T23:25:56Z) — no newer release landed.
- Pin moved (`^1.12.2` → `^1.12.3`, lockfile resolved); the pre-edit gate on
  the pin alone: 282/0 ×21 @ 2.9 s — baseline-identical before any `src/` edit.
- The seam: `QDIV0_PROFILE.packageVersion` from the package manifest. The
  Impact's "one line" shipped as one profile line plus a documented defensive
  reader (`PACKAGE_VERSION`, load-time try/catch → `undefined` degrades to the
  core's own-version fallback, never kills the load — the core's attribution
  contract). The jiti `import.meta.url` rewrite (pi's loader) was probed
  BEFORE the edit: it resolves to the original module URL, so `../package.json`
  resolves on every path (repo, npm install, jiti).
- Comments (comment-only): rename-map notes in `src/index.ts` (re-export
  block) and `src/qdiv0-config.ts` (module rename qdiv0-config → profile-config
  + the four export renames). README EN/ES pin lines → `^1.12.3`; changeset
  `2027-01-02-fix-db838bd2.md` (type fix, issue 47).
- AC3 probe (offline, no quota): header `pi-qdiv0-unlimited@1.12.1` with the
  seam on BOTH load paths (bun-native + jiti); without it `@1.12.3` (the
  retired wrong-version behaviour). AC4 probe: 13/13 value aliases
  identity-true on the 1.12.3 root (5 consumed by this package), type aliases
  d.ts-level deprecated; README↔package.json parity at `^1.12.3`. Probe
  correction recorded in the unit doc Log: `reportedPackageVersion` is a
  core-internal seam, not a root export (the pre-spec wording described the
  tarball delta).
- Gate at the final tree: `bun test` 282/0 ×21 @ 1.3 s; check ✓ 54 files;
  typecheck ✓ 54 files; fmt:check ✓ 61 files; lint 0 errors / 61 warnings
  (baseline-identical); `generate-models` timestamp-only (reverted). Unit doc
  `validate` ok, AC section hash unchanged (bec6fd4d…).
- Commits: 3bf8df6 (work), 3f53f3d (Evidence + Progress log). Branch NOT
  pushed — the close-out ladder leg pushes.
- Note for leg 2: `relay obligations` refuses (the unit carries no
  `### Obligations` section — its triage names none; `relay closeout` does
  not require one at the Active shape). Final review PENDING — leg 2 (fresh
  context) performs it; leg 1 does not pass it on again.
- Next: leg 2 = P2 close-out + coherence review + close-out ladder (push,
  PR `Closes #47` with the unit doc as verification record, `/review-change`
  receipt at the PR head, baton `Review:` line, `relay check` + `relay
  closeout` PASS, `State: Complete`).
- 2027-01-02 — leg-exit checks: `relay check` exit 0 PASS at the cursor
  `Legs: 1 → 2 · Phase: P2` (fp 4b97269a at the measured edit; the fingerprint
  shifts with any packet write — the verdict is the contract); `relay budget`
  exit 0 PASS (656 est / 1200 ceiling). Handoff: leg 2.
