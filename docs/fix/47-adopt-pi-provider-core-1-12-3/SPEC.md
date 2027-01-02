---
type: fix
scope: small
ac-hash: bec6fd4dad175f8df88e01f5638ae582afbb24296b1255f2019b5b4e8fd40455
---

# Issue #47 — adopt pi-provider-core 1.12.3 (parity release)

https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/47

**Issue:** #47 · **Branch:** `fix/47-adopt-pi-provider-core-1-12-3`

Baseline: `main` @ `0dd35be`, package 1.12.1, `pi-provider-core@^1.12.2` on the lockfile.
Baseline gate: `bun test` → 282 pass / 0 fail / 21 files (run 2027-01-01, tree clean).

```text
doc-provenance@1
written_by: agentic-workflow@5.1.0-canary.20261216.1
schema: @gtrabanco/agentic-workflow-schema@5.1.0-canary.20261216.1
format: unit-doc@3
grammars: {"log-kind":1,"obligations":1,"unit-doc":1}
```

## Specs

Requirements the issue states (each cites its authority):

- **S1 — Adopt the released 1.12.3.**
  > "re-run the verification block above right before applying (a newer release may have landed in the meantime)" + bump `pi-provider-core` to 1.12.3 + `bun install` then the repo's gate with"`src/` untouched"
  Authority: issue #47, Adoption checklist (forge-read 2027-01-02). Measured: 1.12.3 IS release-keyed to this notice (npm `dist-tags.latest = 1.12.3`, published 2027-01-01T23:25:56.294Z — 4 minutes before this lane's first probe).
- **S2 — Publish the measured contract.**
  > "changeset fragment for the released surface"
  Authority: issue #47, Adoption checklist. Convention: `.changesets/` one fragment per PR (owner rule 2026-12-17).
- **S3 — Version decision follows the pinned pi line.**
  > "the version decision follows the release line this core pins (pi MINOR → repo MINOR, else PATCH, per repo policy)"
  Authority: issue #47, Adoption checklist. Measured: 1.12.3 is a PATCH of the core's 1.12 line (verified against pi 1.12, no pi minor) → repo PATCH, recorded per the owner decision 2026-12-11 in AGENTS.md.
- **S4 — Reported provider version becomes the package's own.**
  > "Add optional CoreProfile.packageVersion for the X-Pi-Provider header, versions.provider and --report drafts; trimmed, blank falls back to the core version."
  Authority: issue #47, What-changed/Adopt-now (no adopt-now row; the seam this package consumes is the header value the attribution path sends). Measured today: header reads `pi-qdiv0-unlimited@1.12.2` from the CORE manifest while this package is 1.12.1 — the seam exists so the header names the right version.

## Acceptance criteria

- **AC1** — `package.json` depends on `pi-provider-core@^1.12.3`; `bun.lock` resolves 1.12.3; `bun install` clean. Source: issue #47 checklist bump row + S1.
- **AC2** — Suite green with `src/` untouched by contract: 282 pass / 0 fail / 21 files (the identical baseline count). Source: pre-spec reproducer probe (282/0 measured on the pin alone, 2027-01-01, before any edit).
- **AC3** — The profile reports its own version: `QDIV0_PROFILE.packageVersion` set from the package manifest so the X-Pi-Provider header reads `pi-qdiv0-unlimited@<package version>`, not the core's. Source: S4 + the measured probe (packageVersion "1.12.1" → header `pi-qdiv0-unlimited@1.12.1`; without → `@1.12.3`).
- **AC4** — Every legacy name this package re-exports still resolves from the 1.12.3 root (all 15 measured present as identity-true aliases), and the READMEs' `pi-provider-core ^1.12.3` range matches `package.json` on both languages. Source: pre-spec export inventory (16 d.ts deltas, all rename+alias, zero removals) + the mirror rule.
- **AC5** — The gate stays green at the same budget: `bun test` ≤ 5 s, `bun run check`, `bun run typecheck`, `bun run fmt:check`, `bun lint` 0 errors, `bun run generate-models` (no diff beyond timestamp). Source: AGENTS.md "Verify before done"; scratch battery measured all five on 1.12.3 (2027-01-01).

## Impact

- `package.json` + `bun.lock` (the pin move), `src/qdiv0-catalog.ts` (one line: `packageVersion` from the package manifest), comment refreshes in `src/index.ts` + `src/qdiv0-config.ts` (the owning-seam notes rename, comment-only), both READMEs (pin line + any affected row), one changeset fragment. No catalog data changes; the only behavior delta in `src/` is the attribution header's version string.

## Non-goals

- No catalog value change (no live probes — the quota gate default holds; the fixed release touches no gateway path).
- No manual rename adoption in `src/` (the 15 measured aliases are identity-true and documented deprecated; a rename sweep is its own future lane and would touch src/ for zero behavior).
- No SDK devDep bump (`@earendil-works/pi-*` 1.11.0 is a closed owner state, issue #33; 1.12.3's peers stay `^1.11.0` optional — measured).
- No adoption of trunk items beyond the released surface (~1.12.3 tags round-trip exactly the notice's three bullets).

## Future cost

- If the core ever REMOVES a deprecated alias (it published "Since: pending" markers upstream precisely for that), this package's re-export blocks and seam comments name the rename map — the sweep lane reads this Impact section's alias list before touching `src/`. Cost: one read pass + one export diff, no new measurement.

## Known pre-existing issues

- The core's live-row parser reads `context_window`/`max_input_tokens` while QDivZero publishes `context_length` (docs/fix/34 carryover; unchanged in 1.12.3 — the parser's d.ts did not change).
- Availability intermittencies upstream-side are provider concerns, not unit concerns (untouched here).

## Log

- **L1** — 2027-01-01, unit lane opened issue #47 (adopt pi-provider-core 1.12.3); tier `standard`, compressed small-fix shape (`settled`), relay seam `ask` answered by the owner in-chat: **relay legs** (the exact instruction for this lane).
- 2027-01-01 — Pre-spec measured (probe roster below, 0 questions). Baseline gate green (282/0 ×21, check/fmt clean). Branch cut (`fix/47-adopt-pi-provider-core-1-12-3`). Q1 ("does the re-posted #46 close as dedup-close for issue #47's own lane to open?") — measured answer, no owner ask owed: 1.12.3 is release-keyed to #47's title, so #46 closes as a duplicate on the 1.12.2 key its own hidden marker carries and THIS lane is the re-adoption #46's options combed; no acceptance criterion stands on a residual gap.
- 2027-01-01 — Triage pasted below; packet seeded after it.

### Triaged steps

Pasted verbatim from the runner (2027-01-01). Authoritative step list — the lane never re-derives or reorders it.

```text
TRIAGE — 47-adopt-pi-provider-core-1-12-3 (fix)
Steps: plan, implement, tests, evidence, review, docs
Tiers: plan: cheap, implement: cheap, tests: strong, evidence: strong, review: strong, docs: cheap
Skipped: research: trivial scope, design: trivial scope, release: not a feature
Budget: strong
relay: bootstrap-needed — no packet at .agentic-workflow/relays/47-adopt-pi-provider-core-1-12-3
relay-seam: ask (relay.seam; absent = ask) — the question stays open
relay-next: create .agentic-workflow/relays/47-adopt-pi-provider-core-1-12-3/ (charter → docs/fix/47-adopt-pi-provider-core-1-12-3/SPEC.md) · ASK the owner: relay legs, or inline `/execute-phase 47-adopt-pi-provider-core-1-12-3 P1` · STOP for the answer · on "relay" set `State: Active` in .agentic-workflow/relays/47-adopt-pi-provider-core-1-12-3/status.md then agentic_workflow_dispatch_relay(packet: ".agentic-workflow/relays/47-adopt-pi-provider-core-1-12-3", leg: "1") as the final action · legs: 1 = 0 phases + 1 coherence review · final duty (coherence-review leg): push the branch, open the PR with `Closes #47` and the unit doc as verification record, post the `/review-change` receipt at the PR head, record `Review: receipt current at <40-hex>[ · pr <url>]`, and run `runner relay check 47-adopt-pi-provider-core-1-12-3` to PASS before writing `State: Complete`
```

Relay seam resolution: the owner's invocation message answered the seam question before the bootstrap could ask it — **relay legs** ("--from-issue #47 … use relay legs"), the explicit authorization the dispatch gate requires. The packet goes `Active` and leg 1 dispatches as the seeding turn's final action; the leg model is named explicitly because the cheap tier's `commands.execute-phase` route is unconfigured (RELAY.md §Model routing: the operator wins per field).

```text
relay check — pre-dispatch run 2027-01-01 (exit 1, expected)
  state: Draft — awaiting approval · legs: none → 1 · phase: P1
  dispatch: unresolved — $.commands.execute-phase: the cheap tier's route is not configured
  transport: pi-web (auto: bridge present)
  verdict: FAIL
  faults:
    - log.md carries no leg entry: add a `## Leg <id>` heading per leg
```

The one fault is the pre-dispatch state both precedent relays (34, 40) recorded: leg 1's `## Leg 1` entry appends when the leg runs, never faked beforehand.

### Evidence

| AC | command | exit | output | verified-by |
|----|---------|------|--------|-------------|
| AC1 | `bun install` + `rg -n '"pi-provider-core"' package.json bun.lock` (2027-01-02) | 0 | "Saved lockfile · + pi-provider-core@1.12.3 · 1 package installed [334.00ms]"; `package.json:69` → `"pi-provider-core": "^1.12.3"`; `bun.lock:221` resolves `pi-provider-core@1.12.3` (peers `^1.11.0` optional, unchanged) | leg 1 |
| AC2 | `bun test` on the final tree (pin + seam + comments) | 0 | 282 pass / 0 fail / 21 files @ 1.3 s — identical to the baseline count; the pin-alone pre-edit run measured the same 282/0 ×21 @ 2.9 s before any `src/` edit. `src/` delta: one behavioural line (`packageVersion`) + comment-only refreshes | leg 1 |
| AC3 | offline probe, both load paths: `activateProfile(QDIV0_PROFILE)` → `providerAttributionHeaderValue()` (bun-native + jiti, pi's loader shape) | 0 | with the seam: `packageVersion "1.12.1"` → header `pi-qdiv0-unlimited@1.12.1` on BOTH paths; without it: `pi-qdiv0-unlimited@1.12.3` (the core's version — the wrong-version behaviour this AC retires) | leg 1 |
| AC4 | probe over the installed 1.12.3 root (13 value aliases, `legacy === fresh` identity) + d.ts check (type aliases) + pin grep | 0 | 13/13 value aliases identity-true, incl. the 5 this package consumes (`createNanCompatibleProvider`, `withQdiv0PlatformFeatures`, `QDIV0_CONFIG_FILE`, `loadQdiv0Config`, `parseQdiv0Config`); type aliases d.ts-level deprecated (`Qdiv0Config`→`ProfileConfig` consumed; `NanChatApi`, `CreateNanImagesApiOptions`, `Qdiv0ParanoidMode`, `NanCompatibleProviderOptions`); README EN+ES pin `^1.12.3` == `package.json:69` | leg 1 |
| AC5 | `bun test` / `bun run check` / `bun run typecheck` / `bun run fmt:check` / `bun lint` / `bun run generate-models` | 0 | test 282/0 ×21 @ 1.3 s (≤ 5 s); check ✓ 54 files; typecheck ✓ 54 files; fmt:check ✓ 61 files; lint 0 errors / 61 warnings (baseline-identical); `generate-models` diff = 2 timestamp lines only (reverted, per precedent) | leg 1 |

### Progress log

- 2027-01-02 — **P1 done** (leg 1): pin moved (`^1.12.2` → `^1.12.3`, lockfile resolved); `QDIV0_PROFILE.packageVersion` seam added; seam-comment refreshes in `src/index.ts` + `src/qdiv0-config.ts` (the 1.12.3 rename map noted, comment-only); both READMEs' pin line moved; changeset `2027-01-02-fix-db838bd2.md` (type `fix`, issue 47). Full gate green at the baseline count; AC3/AC4 probed offline (no gateway quota spent).
- 2027-01-02 — Shape note (One Rule): the Impact's "one line" shipped as one profile line (`packageVersion: PACKAGE_VERSION`) plus a documented defensive manifest reader (`PACKAGE_VERSION`, `node:fs` + `import.meta.url`, load-time try/catch). Rationale: the core's attribution contract — "attribution must never break a request" — an unreadable manifest must degrade to the core fallback (`undefined`), never kill the extension load. The jiti `import.meta.url` rewrite (pi's loader) was probed before the edit: it resolves to the original module URL, so `../package.json` resolves on every path (repo, npm install, jiti).
- 2027-01-02 — Probe correction (for the review leg): `reportedPackageVersion()` is a core-INTERNAL seam (`dist/core/package-version.d.ts`; consumed by attribution + debug-report), NOT a root export — the pre-spec probe 2's "+ reportedPackageVersion()" describes the tarball delta, not the root surface (measured: 469 root keys on 1.12.3, both bun/node builds, no `reportedPackageVersion`). The header contract is measured through `providerAttributionHeaderValue()` — the seam this package actually consumes.
- 2027-01-02 — Version decision (S3, per owner decision 2026-12-11): 1.12.3 is a core PATCH of the 1.12 line with no pi minor shipped between → repo PATCH at release time. This lane never bumps `package.json` version (owner rule); `bun run release` consumes the fragment.
- Next: leg 2 = P2 close-out + the coherence review the triage's final duty names (push, PR `Closes #47` with the unit doc as verification record, /review-change receipt at the PR head, baton `Review:` line, `runner relay check` PASS, `State: Complete`). Final review PENDING — a fresh runner performs it, not this leg.

### Review record (coherence review, compressed lane, leg 2)

- **R1** — 2027-01-02, REVIEW-RAN · HEAD `08dc8b6` · cycle 1 — fused axes: code, security, verify, perf, brand (no web/UI surface → design/a11y/seo skipped); `unit-doc validate` ok; AC section hash `bec6fd4d…` unchanged from triage; `self-supervising-diff` clean on the branch diff (`findings: []`; the 21 `errors` are the stale workflow-repo surface inventory, same degraded state relays 34/40 recorded). Evidence rows AC1–AC5 re-run at `08dc8b6` and reproduced (pin/lockfile, 282/0 ×21, header `pi-qdiv0-unlimited@1.12.1` with the seam, 13/13 alias identity, README parity, full gate).
- **F1** — 2027-01-02, folded at `08dc8b6` (verify): the branch was cut from local `main` (`0dd35be`), one commit ahead of `origin/main` (`47e34b5`) — it carried the issue #46 lane's `docs/LOGS.md` entry, unrelated to this unit. The branch was rebased onto `origin/main` (`47e34b5`), dropping the foreign commit; PR #48 now diffs only this lane's work.
- **F2** — 2027-01-02, folded at `08dc8b6` (verify): `docs/fix/README.md` lacked the issue #47 row, so `unit-route` read the unit as `historical` (archived); the row landed (`in-progress`, settled `done` at the PR head) and the route reads live again.
- **R2** — 2027-01-02, REVIEW-RAN · HEAD `08dc8b6` · delta re-review cycle 2 — F1–F2 re-verified at their cited locations (PR #48 diff = this lane only; `unit-route` reads `done`); gate green at the folded head (`bun test` 282/0 ×21 @ 1.5 s, check/typecheck ✓ 54, fmt ✓ 61, lint 0 errors, regen timestamp-only reverted); AC hash unchanged — verdict PASS.

```text
REVIEW-VERDICT: PASS
- Findings: 2 material, 0 report-notes
- Evidence reproduced: yes
- AC integrity: unchanged from triage
```


## References

- [docs/pre-spec/2027-01-02-47-adopt-pi-provider-core-1-12-3.md](../../pre-spec/2027-01-02-47-adopt-pi-provider-core-1-12-3.md) — the measured probe roster (7 probes, 0 open questions).

### Pre-spec probe roster (measured 2027-01-01, offline — no quota)

1. Release state: npm `dist-tags.latest = 1.12.3` (time 2027-01-01T23:25:56.294Z). Release-keyed to #47's title.
2. Export delta: 16 d.ts files differ 1.12.2→1.12.3; runtime root adds exactly 13 names, removes 0; every legacy name measured identity-true (`a[k]===b[k]` on the bundled factories through distinct module instances; behavior-equivalent).
3. Profile compat: QDIV0_PROFILE activates clean (it carries no packageVersion; the field is optional); `configFileName()` → `pi-qdiv0-config.json` both; env candidates byte-equal.
4. packageVersion probe: profile without → header `pi-qdiv0-unlimited@1.12.3` (core version — WRONG for this package today: 1.12.2 core shows `@1.12.2`); profile with `packageVersion: "1.12.1"` → header `pi-qdiv0-unlimited@1.12.1`; blank falls back to core.
5. `./pi` clean-install: bare tree without host packages refuses at import (1.12.3 documents the contract); a differential — 1.12.2's `./pi` loaded WITH-OUT hosts — confirms a real behavior change; here `src/` imports `./pi` only through pi's loader, and the load test passes 3/3 on the 1.12.3 pin.
6. Peers unchanged `^1.11.0` optional (npm view, both versions).
7. Scratch-tree gate on the pin alone: `bun test` 282/0 ×21 ~1.9–5.9 s; `bun run check` ✓ 54 files; `fmt:check` ✓ 58 files; `lint` 0 errors/61 warnings; `generate-models` diff = timestamp rows only.
