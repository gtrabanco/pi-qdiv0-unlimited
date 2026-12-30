# Pre-spec — issue 40: adopt pi-provider-core 1.12.2 (parity release)

```text
pre-spec@1
id: 2026-12-30-40-adopt-pi-provider-core-1-12-2
request: "upgrade pi-provider-core to 1.12.2 (the release upstream posted as issue #40's parity notice): verify src/ untouched against it, adopt the fixed/added behaviour it publishes, and correct this package's own seams where the release pins the published contract"
shape: dependency
elicitor: glm-5.3-flash
implementer: glm-5.3-flash
same-family: this session's single model family (GLM 5.3 Flash) ran both the checklist and the recorded measured probes; the review step runs on a distinct tier per the lane's authority rule
questions: none — the request pins the target version, the gate, and the non-goals; every remaining fact came from the measured probe roster below
```

| field | value | provenance | receipt |
|---|---|---|---|
| version-target | `pi-provider-core@^1.12.2` (published 2026-12-30T18:33:30Z, SHA 6fa13b24) | repository | `rg '"pi-provider-core"' package.json` (the dependency pin the lane writes to `^1.12.2`) |
| reproducer | scratch tree with 1.12.2: `bun run check` green, `bun test` 240 pass / **19 fail** (12 in `test/qdiv0-usage-command.test.ts`, 7 in `test/catalog-core-machinery.test.ts`) | repository | `test/qdiv0-usage-command.test.ts:190,227,241,261,…` + `test/catalog-core-machinery.test.ts:43,56,76,120` (the 12/7 fail rows the scratch suite printed) |
| expected-behaviour | every boundary failure is one core contract change: `providerAttributionHeaderValue()` moved its `activeProfile()` read OUT of the try/catch (`src/core/attribution.ts:78-81` in 1.12.2 vs `src/core/attribution.ts:70-71` in 1.12.1), so a profile-free read now throws instead of answering `undefined`; production always activates, only two test corpora predate the profile-scope discipline | repository | `src/usage.ts:234` (`providerAttributionEnabled() ? providerAttributionHeaderValue() : undefined`) — the profile-free read the 12 usage failures ride |
| blast-radius | `src/` compiles untouched (bun check ✓ 49 files); the 19 failures sit in two corpora that never activated the profile; the catalog rows (`type: "classifier"`) gain a core-owner filter on every chat read (`src/core/fetch-models.ts:225-232` 1.12.2, `entry.type !== "classifier"`) which matches this package's `NON_CHAT_MODEL_IDS` table — measured no-behaviour-delta: `baselineModels(SOURCE)` still answers 27 chat models | repository | `rg "type !== .classifier." /tmp/ppc-122/src/core/fetch-models.ts`; scratch `bun test test/catalog-core-machinery.test.ts` after the prelude fix → 11/11 |
| removal-cost | reversible: one lockfile revert | repository | `rg '\^1\\.12\\.1' package.json bun.lock` (the single pin); no edit upstream |
| lane-collision | lane free: `docs/fix/` holds only the merged 34 unit; the new branch is clean | repository | `rg 34-adopt docs/fix/README.md` (one row); `git status --porcelain` empty |
| reversibility | undone by reverting its own diff (dependency pin + import re-points + test preludes + docs) | repository | `rg -l '1\\.12\\.2' package.json bun.lock src/ test/` (≤8 files — every revertible one at a time) |

## Measured probe roster (what the checklist bank could not answer)

Ran against the **published tarball** (`registry.npmjs.org/pi-provider-core/-/pi-provider-core-1.12.2.tgz`) and the **git tag** (`v1.12.2`, 6fa13b24), 2026-12-30:

1. **Release state** — npm `dist-tags.latest = 1.12.2` (2.9 MB tarball verified at
   18:33:30Z); git tag `v1.12.2` present; upstream release run 52813247924
   stamped it (`release-pr` route, 4 pending fragments). The issue's "Verified
   latest" timestamp (18:29) sat inside the registry propagation window.
2. **Export-set delta** — 1.12.1 → 1.12.2 adds 49 names, removes none
   (`dist/index.js` keys 407 → 456). Added names include the shared decider
   primitive (`resolveDecider`, `decideComplexity/Retry/Block/Continue/Compaction`,
   `setDeciderRuntime`, `registerDeciderHooks`, `evaluateDeciderToolPolicy`,
   `baselineClassifierModels`, `COMPLEXITY_QUESTION`, the DECIDER_* constants),
   the pi-ai-loader seam (`resolveTypesafeSystemOneApi`, `typesafeSystemOneApiFrom`,
   `TYPESAFE_SYSTEM_ONE_FACTORY_EXPORT`), the #43 five forgotten catalog exports
   (`buildGeneratedCatalogMap`, `generatedCatalogMap`, `mergeLiveWithGenerated`,
   `resetLiveCapabilities`, `setLiveCapabilities` + the 14-name live-caps API),
   `installedNonChatModelIds`, and `settingsKey`/`settingsKeyCandidates`.
3. **What is still NOT exported** — `registerQdiv0AutoRouter` (d.ts-only seam,
   upstream docs/features/43's own snapshot `./` list has it), plus
   `findDeciderModel`, `providerConfigured`, `resolvePhaseModels`,
   `classifyComplexity`, `lastUserText`, `shouldClassify`, `COMPLEX_DEFAULT_LADDER`,
   `STANDARD_DEFAULT_LADDER`, `pinnedDeciderWarnMessage`, `deciderImageMaxPerRequest`,
   `routerProviderId` (all decision-router-private; the core's own auto-router
   module consumes them directly). Upstream issue-43's external verify
   (`docs/features/43-published-barrel-exports/external-verify.md`) lists
   `registerQdiv0AutoRouter` under "not exported by the bundles" too.
4. **Profile compat** — `activateProfile(QDIV0_PROFILE)` accepted 1.12.2's
   frozen shape; `configFileName()` → `pi-qdiv0-config.json`; `settingsKey`
   → `gpuShellBlocked` (the `settingsFile` has no `-provider` stem);
   `deciderProviderPin()` → `qdiv0`; `deciderProviderPrecedence()` → `["qdiv0"]`.
   The two qdiv0 tool seams this package needs (`registerQdiv0AutoRouter`,
   `resolveTypesafeSystemOneApi` at 1.12.1) now resolve from the core for the
   classifier resolver; the router registration stays package-owned.
5. **Behaviour delta inside the package's reads** — the classifier rows gain a
   core-owned type filter on every chat read; with the package's catalog access
   installed, `baselineModels()` still answers the same 27 chat entries and the
   two classifier rows stay out (`NON_CHAT_MODEL_IDS()` unchanged → type-filter
   match, no double-drop).  `installedNonChatModelIds()` (new) reads the
   installed access when the composer composes without a separate provider call —
   the package's `installQdiv0Catalog()` satisfies it.
6. **The 19-failure class** — profile-free attribution reads in two test files;
   with the prelude fix (`beforeAll(activateQdiv0ProfileForTest)`) both files
   pass and the full scratch suite answers 259/0 (the same count as main's gate).
