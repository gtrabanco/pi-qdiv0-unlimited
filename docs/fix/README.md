# Active fixes

Index of in-progress and pending fixes. Merged fixes are removed from this
table — history lives in git log + closed issues.

## Status legend

- `pending` — SPEC drafted, branch not yet open
- `in-progress` — branch open, work ongoing
- `done` — built, PR open, awaiting merge (merge state lives in the forge — same
  meaning as the roadmap's `done`); the row is removed only **after** the PR merges

## Active

| Issue | Topic | Status |
| ----- | ----- | ------ |
| [#34](https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/34) | adopt-pi-provider-core | done · [#35](https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/35) |
| [#40](https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/40) | adopt-pi-provider-core-1-12-2 | done · [#41](https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/41) |
| [#47](https://github.com/gtrabanco/pi-qdiv0-unlimited/issues/47) | adopt-pi-provider-core-1-12-3 | done · [#48](https://github.com/gtrabanco/pi-qdiv0-unlimited/pull/48) |

---

## Conventions

- Folder: `docs/fix/<issue-number>-<topic>/`
- Branch: `fix/<issue-number>-<topic>` (this unit's branch: `feat/adopt-pi-provider-core-issue-34`, chosen by the owner in session)
- Every fix has a tracked issue in the project's forge; the PR closes it via
  `Closes #34` (or the forge's equivalent auto-close convention).
- The row is removed from this table only **after** the PR merges — do not
  maintain history here.
- See the installed crate's `template/docs/fix/_TEMPLATE/SPEC.md` for the spec
  format (this repo carries no vendored template).
- Workflow rules: `pi-agentic-workflow` skills (unit-lane → execute-phase →
  review-change → audit-pr).
