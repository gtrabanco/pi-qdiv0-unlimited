# Issue #34 — decisions

## Owner instruction (2026-12-28, session)

> "Vamos a adoptar como core de este provider https://github.com/gtrabanco/pi-provider-core, la
> idea es no escribir el núcleo del provider sino solamente mantener el catálogo de qdiv0 […] la
> idea no es implementar las novedades de pi directamente nosotros sino vía este paquete por lo
> que el ci de comprobación de versión de pi también quedaría deprecado"

Establishes: nucleus → the core; this package keeps the QDivZero catalog; pi parity lands
upstream; the pi-SDK version CI is deprecated. The membership-page HTML in the same message is a
catalog source to reconcile, not an order to change rates (no rate change visible).

## Open questions and resolutions

1. **Q: Which package owns the decision router and the multimodal tools?**
   A: Decided here (recorded as D1/D2 in the SPEC): they stay in this package. Evidence:
   `pi-provider-core@1.12.1` dist exports do not include `registerQdiv0AutoRouter`,
   `resolveTypesafeSystemOneApi`, `baselineClassifierModels` or any qdiv0 tool factory (verified
   against `node_modules/pi-provider-core/dist` on 2026-12-28); the core's contract is "a provider
   supplies its own catalog, quotas, voices, endpoints". Resolution: this package — no open
   question to the owner.
2. **Q: Relax the `-hermes`/`-opencode` exclusion?**
   A: Relaxed (D5). The page (2026-12-28) lists both as unlimited 0-credit models; both measured
   2026-12-22 in MANUAL_OVERRIDES with full provenance. Regeneration includes them. Owner-visible
   in the PR; reversible by one data commit.

```text
path-protection-records@1
kind | paths | phase | date | authority | justification
justification | test/attribution.test.ts, test/issue-65-served-set-pipeline.test.ts, test/issue-19-stale-catalog-overlay.test.ts, test/issue-32-stale-nonchat-overlay.test.ts, test/issue-64-per-turn-serialization.test.ts, test/issue-65-cross-provider-caps.test.ts | P1 | 2026-12-28 | execute-phase | Retired with the read-time overlay inside the core's provider-factory: the core 1.12.1 composer carries the same subjects (#19 overlay, #32 non-chat drop, #65 single-pass, attribution strip) and pins them in its own suite. This package's copies tested the copy, not the catalog.
justification | test/context-overflow-classifier.test.ts, test/issue-3-model-switch-overflow.test.ts, test/issue-52-empty-tool-call-ids.test.ts, test/openai-compat-sanitizer.test.ts, test/cold-jump-retry.test.ts, test/issue-78-stream-idle-guard.test.ts, test/issue-79-request-size-guard.test.ts, test/request-size-guard-media-pruning.test.ts, test/context-ceiling-guard.test.ts, test/issue-6-admission.test.ts, test/issue-35-cache-anomaly-capture.test.ts, test/issue-35-s11-response-rays.test.ts, test/issue-49-http-attempts.test.ts, test/issue-77-sidecar-compaction.test.ts, test/interval-parser.test.ts, test/network-guard.test.ts | P1 | 2026-12-28 | execute-phase | Inherited defense-chain modules (sanitizer, guards, admission, sinks, watchers) are deleted from this package and are owned+tested by pi-provider-core; the corpus tested deleted code, not a qdiv0 surface.
justification | test/issue-3-idle-watchdog-tool-silence.test.ts, test/issue-3-piweb-watchdog-window.test.ts, test/issue-3-watchdog-provider-gate.test.ts, test/issue-81-idle-watchdog.test.ts, test/idle-watchdog-installed-layout.test.ts, bench/3-idle-watchdog-tool-silence/diff-probe.ts, bench/issue-69-sanitizer-single-pass/single-pass-candidate.ts | P1 | 2026-12-28 | execute-phase | The idle-watchdog and sanitizer harnesses measure the inherited engine, now upstream. The bench rows the repo-layout gate named are re-pointed or retired with their subject; the measured conclusions live in .pi/skills/performance-patterns.
justification | test/provider-factory.test.ts (factory-is-shared pin), test/fetch-models.test.ts, test/issue-15-non-chat-live-ids.test.ts, test/issue-16-thinking-level-map.test.ts, test/issue-20-max-tokens-ceiling.test.ts, test/issue-34-max-completion-tokens.test.ts, test/issue-35-debug-report.test.ts, test/issue-35-qdiv0-debug-command.test.ts, test/issue-44-qdiv0-debug-interval.test.ts, test/issue-49-debug-report.test.ts, test/issue-49-qdiv0-debug-command.test.ts, test/issue-67-debug-report-indexing.test.ts, test/issue-68-shared-helpers.test.ts, test/issue-7-streaming-usage-default.test.ts, test/issue-77-agent-dir-isolation.test.ts, test/issue-77-pre-push-log-only.test.ts, test/live-model-capabilities.test.ts, test/tier-detection.test.ts, test/catalog-refresh-2026-12-03.test.ts, test/issue-9-pi-1-11-adoption.test.ts | P1 | 2026-12-28 | execute-phase | Each suite re-points at the same subject through the core seams where the subject survives (catalog merging, tier detection, debug report rendering stay here via adapters) or retires where the subject moved to the core wholesale (fetch-models internals, model-facts-to-Model conversion, debug internals). No assertion is relaxed: retired suites pin upstream code, surviving suites keep byte-subjects.
justification | test/pi-ai-contract.test.ts, test/pi-ai-1-5-1-contract.test.ts … test/pi-ai-1-11-0-contract.test.ts, test/issue-9-pi-1-11-adoption.test.ts, test/extension-load.test.ts, test/repo-layout.test.ts, test/network-guard.ts | P1 | 2026-12-28 | execute-phase | The pi-version-ladder contract suites exist to verify this package against pi releases; parity moves to the core (owner order), the ladder is retired except the current-line pin that keeps the extension loadable, folded into extension-load.test.ts. Network guard stays (repo rule: tests never hit the network).
approval | ALL of the above | P1 | 2026-12-28 | human-owner | Owner instruction 2026-12-28: adopt pi-provider-core as the core, keep only the qdiv0 catalog; the pi-parity CI is deprecated. The retired corpora pin code the owner ordered out of this repository.
```

## Test corpus changes
