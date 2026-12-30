---
type: fix
scope: small
ac-hash: PENDING
---

# Issue #40 — adopt pi-provider-core 1.12.2 (parity release)

https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/40

**Issue:** #40 · **Branch:** `fix/40-adopt-pi-provider-core-1-12-2` · **PR:** (opens at close-out)

Baseline: `main` @ `6496fd7`, package 1.12.0, `pi-provider-core@^1.12.1` on the lockfile.
Baseline gate: `bun test` → 259 pass / 0 fail / 17 files, ~1.3 s (run 2026-12-30).

## Objective

Adopt `pi-provider-core@1.12.2` (published 2026-12-30, SHA `6fa13b24`) — the
upstream release whose parity notice is issue #40's body. The contract stays the
one issue #34 settled: `src/` untouched-compiles, the measured catalog is this
package's, every other surface is the core's. What 1.12.2 publishes that this
package consumes ships today: the shared decider primitive (overlay/retry,
cold-jump, tool policy, mid-conversation, compaction — with preserved
fallbacks), the classifier catalog contract, the #43 five forgotten catalog
exports + the 14-name live-capabilities API, the **published-contract**
attribution behaviour (opt-out family `<PREFIX>_NO_ATTRIBUTION` → bare
`NO_ATTRIBUTION` → `PI_CORE_NO_ATTRIBUTION`; header value drops the npm scope
glyph), the dedicated-pass sanitizer composition, the sync sidecar sink, the
settings-key seam and the lazy mid-convo guard's settle-once `result()`.

## Why

- Pi-parity lands upstream once (issue #34's owner order); every `bun install`
  pin movement is the package's only parity act for it. The published tarball
  exists (2.9 MB, SHA-verified), the git tag `v1.12.2` is stamped, and the
  release run 52813247924 finished success — the adoption is not a guess.
- The measured probe roster (pre-spec, 6 probes, 2026-12-30) pins exactly one
  consumer-visible contract change: `providerAttributionHeaderValue()` moved
  its `activeProfile()` read outside its try/catch, so a profile-free read now
  throws. 19 of the suite's test rows (12 usage + 7 catalog) read it without an
  active profile — they predate the profile-scope discipline three other
  corpora already follow; the fix is the test prelude, not a src change.

## User outcome

Every consumer of this package inherits the core 1.12.2 behaviour on the same
catalog: the decider's silent fallbacks hold, the attribution opt-out honours
the bare `NO_ATTRIBUTION` name, classifier rows stay out of every chat surface
by the core's own type filter, and `bun install` after this PR resolves 1.12.2
instead of 1.12.1. Nothing else about `/model` lists, credit pricing or the
multimodal tools changes.

## Acceptance criteria

- **AC1** — `package.json` depends on `pi-provider-core@^1.12.2`; `bun.lock`
  resolves it; `bun install` is clean.
  Source: pre-spec version-target row.
- **AC2** — With `src/` untouched (the issue's own gate), the suite is green:
  the 19 profile-free attribution reads move to the frontmatter prelude
  `beforeAll(activateQdiv0ProfileForTest)` / `afterAll(deactivateQdiv0ProfileForTest)`
  (the same convention as `test/qdiv0-config.test.ts:21-22`), `bun test`
  answers the same 259 pass / 0 fail as baseline.
  Source: pre-spec reproducer + expected-behaviour rows; contract: never
  weaken an assertion — the corpus subjects survive byte-identically.
- **AC3** — The published re-exports stay honest: `src/index.ts` re-exports
  the shared-decider seam this package already uses indirectly and the
  READMEs' `pi-provider-core ^1.12.2` range matches `package.json` on both
  languages.
  Source: issue body "Added" (shared System One decider primitive); repo rule
  README-mirror.
- **AC4** — The gate stays green at the same budget: `bun test` ≤ 5 s (measured
  259/0 ×17 files ~1.3–4.5 s already), `bun run check`, `bun run typecheck`,
  `bun run fmt:check`, `bun run generate-models` (no diff beyond timestamp),
  `bun lint` clean.
  Source: AGENTS.md "Verify before done".

## Impact

- `package.json` + `bun.lock` (the dependency move), 2 test files' preludes,
  `src/index.ts` re-export block (facts-only addition), both READMEs (the pin
  line), one changeset fragment. No catalog data changes (the classifier
  rows' filter matches what `NON_CHAT_MODEL_IDS` already enforced; measured).
- Known-delta carryover from #34 unchanged: the core's live-row parser reads
  `context_window`/`max_input_tokens` while QDivZero publishes
  `context_length` — no change in 1.12.2; catalog limits still travel by data
  PR (docs/fix/34, Progress log 2026-12-28).

## Non-goals

- No catalog value change (no live probes run — the plan says measured probes
  need owner-authorized quota, default none).
- No adoption of the `-hermes`/`-opencode` state (settled in #34).
- No new features beyond the released-surface pins.
- No changes to `scripts/generate-models.ts` (the catalog data is orthogonal
  to the core version).

## Tasks

- P1 — Move the pin, adopt the released-surface behaviour, verify: bump
  `pi-provider-core@^1.12.2` + lockfile, add the two test preludes (the 19
  profile-free reads), re-point the package's classifier-factory import to the
  core's now-published `resolveTypesafeSystemOneApi` if identical in contract
  (measured: yes — same signature `PiAiLoaderHost` seam), extend the root
  re-export block only where a public seam actually lands, refresh the README
  pin line EN/ES, write the changeset fragment (validator: `bun test &&
  bun run typecheck` exit 0) (Implements: AC1, AC2, AC3, AC4)
  - Relevant files: package.json, bun.lock, src/index.ts, src/pi-ai-loader.ts,
    test/qdiv0-usage-command.test.ts, test/catalog-core-machinery.test.ts,
    README.md, README.es.md, .changesets/2026-12-30-fix-*.md
- P2 — Close-out: review + receipts (validator: `bun test` exits 0) (Implements: AC4)
  - Relevant files: docs/fix/40-adopt-pi-provider-core-1-12-2/SPEC.md

Requirements the issue states (S-numbers used by tasks; each cites its authority):

- **S1 — Adopt the released 1.12.2.**
  > "Adopt now: bump `pi-provider-core` to 1.12.2 … `bun install` then the repo's gate (`bun test` + typecheck) with `src/` untouched"
- **S2 — Publish the measured contract.**
  > "changeset fragment for the released surface"
- **S3 — Keep the same-language mirror.** (checks statement, not an order)
  > README tables mirror `package.json` (multiple sections)

### Planning evidence

The S-sized scope drives no separate ledger (single-task fix); the pre-spec
carries the full measured probe roster:
[docs/pre-spec/2026-12-30-40-adopt-pi-provider-core-1-12-2.md](../../pre-spec/2026-12-30-40-adopt-pi-provider-core-1-12-2.md).

### Obligations

- O1 — `bun install` resolves 1.12.2 and the gate runs with `src/` untouched
  (S1) — closes with AC2's evidence row at the phase head.
- O2 — No live probe runs in this unit (quota-gated; pre-spec default) —
  static; no evidence row possible, recorded as an evidenced n/a at close.

## Findings

| id | S# / file:line | axis | severity | impact | class | route |
|---|---|---|---|---|---|---|

## Log

- **L1** — 2026-12-30, unit lane opened issue #40 (adopt pi-provider-core 1.12.2); tier `standard`, resolved relay seam `ask` (global config carries "ask"; shipped default reads "relays").

### Triaged steps

> Pasted verbatim from `runner unit-route --triage 40-adopt-pi-provider-core-1-12-2` (2026-12-30). Authoritative step list — the lane never re-derives or reorders it.

```text
TRIAGE — 40-adopt-pi-provider-core-1-12-2 (fix)
Steps: plan, implement, tests, evidence, review, docs
Tiers: plan: cheap, implement: cheap, tests: strong, evidence: strong, review: strong, docs: cheap
Skipped: research: trivial scope, design: trivial scope, release: not a feature
Budget: strong
relay: bootstrap-needed — no packet at .agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2
relay-seam: ask (relay.seam; absent = relays) — the question stays open
relay-next: create .agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2/ (charter → docs/fix/40-adopt-pi-provider-core-1-12-2/SPEC.md) · ASK the owner: relay legs, or inline `/execute-phase 40-adopt-pi-provider-core-1-12-2 P1` · STOP for the answer · on "relay" set `State: Active` in .agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2/status.md then agentic_workflow_dispatch_relay(packet: ".agentic-workflow/relays/40-adopt-pi-provider-core-1-12-2", leg: "1") as the final action · legs: 3 = 2 phases + 1 coherence review · final duty (coherence-review leg): push the branch, open the PR with `Closes #<issue>` and the unit doc as verification record, post the `/review-change` receipt at the PR head, record `Review: receipt current at <40-hex>[ · pr <url>]`, and run `runner relay check 40-adopt-pi-provider-core-1-12-2` to PASS before writing `State: Complete`
```

Relay seam resolution: `runner config get relay.seam --scope resolved` → `ask` (the global
config carries `relay.seam: "ask"`; the shipped default reads `relays`, absent = decided).
Under `ask` the bootstrap question is owed to the owner — this turn ends with it
(RELAY.md §Bootstrap step 3; the fingerprint-first `relay check` FAIL on the leg-entry shape
and the `dispatch: unresolved` route are recorded in the packet's log.md, matching the
#34 precedent's seeding note).

## Progress log

- 2026-12-30 — unit doc created; pre-spec measured (7 rows, 0 questions); triage pasted; packet seeded (Draft, awaiting the seam answer); baseline gate green (`bun test` 259/0 ×17 files, check/fmt clean).

## Next

The owner's seam answer decides the execution route: **relay legs** (seed the baton to Active and dispatch leg 1 with the model leg reference named — the cheap tier's route is unconfigured, so the operator names the model per RELAY.md §Model routing) or **inline** (`/execute-phase 40-adopt-pi-provider-core-1-12-2 P1`).
