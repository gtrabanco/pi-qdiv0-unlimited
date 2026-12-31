---
type: fix
scope: small
---

# Issue #43 — privacy mode image/video tools: warn + ask instead of block

https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/43

**Issue:** #43 · **Branch:** `fix/39-restore-platform-features` · **PR:** [#42](https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/42)

Baseline: `main` @ `e21420a`, head `d76f856` (PR #42). Baseline gate: `bun test` → 280 pass / 0 fail / 21 files.

## Objective

The external verify of PR #42 left one advisory on issue #43's proposal §2: the
issue says the image/video tools "say that the text will not be masked before
sending it" (a warning), while the PR hard-blocked them. The owner answered:
**a warning with an ask, skippable by configuration**. This unit turns the hard
block into the warning + confirmation path:

- Default (`QDIV0_PARANOID_IMAGES=ask`): the tool warns that QDivZero does not
  mask image/video requests and asks through `ctx.ui.confirm`; accepting sends
  the request, declining cancels it; without a UI to ask, the default refuses
  (never sends unmasked by accident).
- `QDIV0_PARANOID_IMAGES=allow` skips the ask and sends.
- `QDIV0_PARANOID_IMAGES=block` skips the ask and refuses (the previous
  behaviour).

Also folded into the same PR (the user comment on the decider choice,
cristian055, 2026-12-30T20:28): the two Clef 2 decider ids are not paid the
same way — `subscription:cloudflare/clef-2` bills the plan's AI Credits,
`public:clef-2` is pay-as-you-go from the euro balance and a user can have
plenty of credits and still not be covered for a `public:` model; a user who
wants to stay on their plan should pin a `subscription:` id. The docs and the
catalog notes now say so, and the stale "preferred decider" notes (public:clef-2
preferred / DECIDER_MODEL_ID = public:clef-2) are corrected.

## Acceptance criteria

- **AC1** — Privacy mode active, default policy: the image/video tools call
  `ctx.ui.confirm` with a warning naming "does not mask" and "unmasked";
  accepting sends the request, declining returns a cancelled (isError) result
  and makes no network call. Without a UI context the tool refuses with the
  block message (parity with the previous behaviour).
- **AC2** — `QDIV0_PARANOID_IMAGES=allow` skips the ask and sends; `block` skips
  the ask and refuses without a prompt.
- **AC3** — Docs (README EN/ES, the catalog notes, AGENTS.md) state the payment
  difference and the pin advice; no stale "public:clef-2 preferred" claim
  survives; README heading parity holds; the catalog regenerates byte-stable
  except timestamp.
- **AC4** — Gate green: `bun test` (282 pass / 0 fail, ≤ 5 s), `bun run check`,
  `bun run typecheck`, `bun run fmt:check`, `bun lint` (0 errors).

## Impact

- `src/privacy-mode.ts` (policy resolver `paranoidImagePolicy`),
  `src/qdiv0-tool-defs.ts` (async privacy gate + tool descriptions),
  `test/issue-43-privacy-mode.test.ts` (2 new cases; existing refusal case
  unchanged), `test/registered-qdiv0.ts` (env isolation),
  `src/decisions` docs: README.md/README.es.md, scripts/manual-overrides.ts
  (notes) + scripts/models.generated.ts (regen), AGENTS.md phrasing.
- Path-protection record: `test/issue-43-privacy-mode.test.ts` → this unit's
  `decisions.md`.

## Non-goals

- No change to the decider routing logic (defaults/pin/fallthrough).
- No change to the decider endpoint or the `x-paranoid` header behaviour.

## Tasks

- P1 — Turn the privacy hard block into the warn+ask gate with the
  `QDIV0_PARANOID_IMAGES` policy; add the cases; update docs and catalog notes
  (validator: `bun test && bun run check` exits 0) (Implements: AC1, AC2, AC3, AC4)
  - Relevant files: src/privacy-mode.ts, src/qdiv0-tool-defs.ts,
    test/issue-43-privacy-mode.test.ts, README.md, README.es.md,
    scripts/manual-overrides.ts, AGENTS.md

Requirements the request states:

- **S1 — Warning with ask, skippable by configuration.**
  > "Un warning con ask (pero que se pueda saltar por configuración), porque las imagenes no se envian con el modo paranoico?"
- **S2 — The decider payment difference and the pin advice (user comment).**
  > "`subscription:cloudflare/clef-2` uses the plan's AI Credits. `public:clef-2` is pay-as-you-go and uses the euro balance. ... a user who wants to stay on their plan should pin a `subscription:` id."

### Planning evidence

- PE-001 — `src/privacy-mode.ts` already exports `activeParanoidMode()`; the
  gate is the only consumer of the image policy; `ExtensionToolContext.ui.confirm`
  is the pi 1.11 confirm dialog (types.d.ts `ExtensionUIContext.confirm`).
- PE-002 — The `platform` config section is parsed by core with unknown fields
  pruned (measured), so the policy rides the `QDIV0_*` env family only.
- PE-003 — Default deciders are already plan-only in `src/decision-router.ts`
  (`DECIDER_MODEL_CANDIDATES` = subscription clef-2 → clef-flash) since d76f856;
  the comment is honoured by the existing code, the docs lag.

### Obligations

| obligation-id | authority-source | affected-use-case-or-invariant | phase | task | implementation-owner | validator | required-evidence | status |
|---|---|---|---|---|---|---|---|---|
| O1 | S1 | privacy mode active → image/video tools warn+ask; confirm accepts, decline cancels; no UI refuses | P1 | P1 | execute-phase | `bun test test/issue-43-privacy-mode.test.ts` exits 0 | new test case "with a UI, the default policy asks..." green | verified |
| O2 | S1 | QDIV0_PARANOID_IMAGES=allow skips the ask and sends; block refuses without prompting | P1 | P1 | execute-phase | `bun test test/issue-43-privacy-mode.test.ts` exits 0 | new test case "QDIV0_PARANOID_IMAGES skips the ask..." green | verified |
| O3 | S2 | docs/notes state the payment difference + pin advice; no stale preferred-decider claim | P1 | P1 | execute-phase | `bun test && bun run generate-models` no diff beyond timestamp | README/README.es note; models.generated.ts changed notes | verified |
| O4 | AC4 | gate green under budget | P1 | P1 | execute-phase | `bun test && bun run check && bun run typecheck && bun run fmt:check && bun lint` exits 0 | 282 pass / 0 fail, 1.3 s | verified |

## Log

- **L1** — 2026-12-30, owner reply to the external verify advisory:
  > "Un warning con ask (pero que se pueda saltar por configuración), porque las imagenes no se envian con el modo paranoico?"
- **L2** — 2026-12-30, user comment (cristian055) on the decider choice:
  > "Users can now pin the model that decides for `qdiv0/auto`, including both Clef 2 ids. They are not paid the same way: `subscription:cloudflare/clef-2` uses the plan's AI Credits. `public:clef-2` is pay-as-you-go and uses the euro balance. ... Until that changes, a user who wants to stay on their plan should pin a `subscription:` id."
- **E1** — 2026-12-30, `bun test` · exit 0 · 282 pass / 0 fail / 3067 expect() / 21 files · ~1.3 s.
- **E2** — 2026-12-30, `bun run check` · exit 0 · no type errors in 54 files.
- **E3** — 2026-12-30, `bun run typecheck` · exit 0 · incremental check clean.
- **E4** — 2026-12-30, `bun run fmt:check` · exit 0 · all 61 files formatted.
- **E5** — 2026-12-30, `bun lint` · exit 0 · 61 problems (0 errors, 61 warnings — pre-existing).
- **E6** — 2026-12-30, `bun run generate-models` · exit 0 · timestamp rows only beyond the two changed notes.
