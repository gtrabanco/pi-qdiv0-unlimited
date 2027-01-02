# π-qdiv0-unlimited

QDivZero ([api.qdiv0.com](https://platform.qdiv0.com/es/referral#token=O4BdXrT8Cc2zvvjBr4ezpuwQ-KW-sqH7JOZ1LZQYE_0)) provider for [pi](https://pi.dev): registers the unlimited tier with every capability value measured against the live gateway — selection always uses the official `unlimited:*` / `subscription:*` ids, reports your AI Credits pool, and adds the gateway's platform tools and paranoid mode behind env gates.

> Español: [README.es.md](./README.es.md) — mirror of this file with the same structure.

- **Peer range:** `@earendil-works/pi-ai` / `@earendil-works/pi-coding-agent` `^1.4.0`; provider nucleus: [`pi-provider-core`](https://github.com/gtrabanco/pi-provider-core) `^1.12.3`.
- **Auth:** `QDIV0_API_KEY` or `/login qdiv0` (pi's stored credential wins).

## ✨ Features

| Feature | What it does |
| --- | --- |
| **Measured catalog** | The whole QDivZero plan: the eight measured `unlimited:*` chat models (the five base models plus all three Qwen4 LoRA adapters — `-pi`, `-hermes`, `-opencode`; issue #34 relaxed the 2026-12-17 exclusion because the package is catalog-only and both adapters were fully measured on 2026-12-22) plus the plan's 19 credit-priced `subscription:*` chat models and the classifier deciders — 30 entries, every value traced to a live probe (2026-12-09/12-17/12-22) or a dated manual note. `scripts/manual-overrides.ts` is the single source and `bun run generate-models` fails on any missing field. |
| **Decision router** | `qdiv0/auto`: one System One classification per session routes complex work to the strongest available `unlimited:*` model and standard work to Qwen4 35B-A3B; file-configurable policy via `pi-qdiv0-config.json` (see below). Default deciders are the plan's `subscription:cloudflare/clef-2` and `subscription:cloudflare/clef-flash`; a `public:` decider is used only when pinned. On pi 1.11+ the provider recommends `qdiv0/auto` as the account default (`Provider.getDefaultModelId`); `defaultModel` in `pi-qdiv0-config.json` overrides it (`auto` default, `off`, or an exact catalog id). |
| **Native multimodal tools** | `qdiv0_generate_image` / `qdiv0_edit_image` (H3 Image — measured 2026-12-12: 22.275 / 74.746 credits at 746k px) and `qdiv0_generate_video` (H3 Lite — measured: a 4 s 480p clip costs 63.889 credits) plus `qdiv0_attach_document` (PDF/DOCX/PPTX/XLSX/CSV staged as the gateway's chat `file` part; 10 files / 50 MiB per request, 4 MiB extracted-Markdown cap). The spend tools are deferred (discoverable, never in the system prompt) and a direct call before activation explains how to reach them (`tool_search` or `await tools.<name>(args)`, pi 1.11 `directCallError`); document staging is direct. |
| **Provider core** | The request path is [`pi-provider-core`](https://github.com/gtrabanco/pi-provider-core): the strict payload sanitizer, the guards (stream-idle, request-size with tool-media pruning, context ceiling, cold-start retry, reasoning-only breaker), the admission layer, the over-context classifier, the evidence sidecars (HTTP attempts, response rays, cache anomalies, admission shadow), the idle-turn watchdog and the `/qdiv0-debug` + `/qdiv0-settings` commands are inherited from the core and tracked upstream — pi releases are absorbed there once, not here. |
| **Catalog scope** | A live chat id outside the generated catalog registers conservatively (the core's anonymous placeholder: 128K/4K, text-only, no reasoning claim) — nothing is fabricated about a model the endpoint has not described, and users' `models.json` composes above the provider for hand-declared rows. A non-chat live row (embedding, decision) is never registered as a chat model. |
| **Official ids only** | the catalog serves exactly the plan's ids (`unlimited:fusion`, `unlimited:qwen/*`, `subscription:*`, …); no short aliases — the only virtual model is the `qdiv0/auto` decision router, which always routes to an official catalog id — the wire carries the same id you select. |
| **AI Credits reporting** | `/qdiv0-usage` renders the pool from `GET /v1/billing/subscriptions/credits`: allowance, available, reserved, renewal period, the zero-cost unlimited rows and per-model rates. |
| **Over-context classifier** | QDivZero answers an over-window request with HTTP 400 "GPU selection or capacity is unavailable." (measured); the classifier rewrites it into a pi-recognizable overflow so the session compacts instead of wedging. |
| **Strict payload sanitizer** | Every `/chat/completions` body is reconciled before it leaves pi — empty tool-call ids, orphan results and the `max_completion_tokens` → `max_tokens` rename, gated per model. |
| **Platform tools & paranoid mode** | Env-gated web search / vector-DB tools and `x-paranoid` headers, both OFF by default (see below). |
| **Evidence sidecars** | HTTP attempt taps, response-ray, cache-anomaly and admission sidecars with bounded compaction, feeding `/qdiv0-debug`. |
| **Admission layer** | In-process per-API-key 60 s sliding window at the provider boundary (issue #6): `QDIV0_ADMISSION_MODE=off\|shadow\|enforce` (default `shadow` — counts every POST, never waits, computes would-wait and classifies every 429 throttle vs quota into `qdiv0-admission-shadow.jsonl`). Enforce queues POSTs FIFO up to `QDIV0_ADMISSION_MAX_WAIT_MS` (default 30 s) and `QDIV0_ADMISSION_MAX_QUEUED` (32); expiry fails BEFORE any fetch as `admission_timeout` (visible in sidecars and `/qdiv0-debug`, never a fake 429), every wait lands as `admission_wait_ms` on the #49 attempt row, a real 429 still reaches the caller untouched and a throttle `Retry-After` feeds the window. Throttle vs quota is classified deterministically from headers/text; unknown defaults to throttle with bounded text recorded for calibration. `/qdiv0-settings admission off\|shadow\|enforce` persists the mode; invalid env values fail loud. |
| **Cold-start retry guard** | The gateway occasionally rejects the first request of a fresh session (cold cache) with an instant HTTP 400 "no public diagnostic" — a capacity refusal pi-ai never retries. The provider re-invokes the stream up to twice with backoff when the terminal message matches the measured cold-jump signature, so first turns survive instead of dying. |
| **Streaming idle guard** | A gateway 200 that opens and never emits a byte (the measured wedged-session cause) is aborted after an idle window with a retryable "timed out" error instead of hanging the turn forever — `QDIV0_STREAM_IDLE_TIMEOUT_MS` configures it. |
| **Request-size guard** | QDivZero answers oversized payloads with a deterministic 503 HTML page that pi-ai retries forever (the second measured wedged-session cause). The serialized request is measured after sanitizing; anything over `QDIV0_MAX_REQUEST_BYTES` (default 4.5 MB) fails fast with a terminal, non-retryable error — zero retries, zero network I/O — and an oversized user message is spilled verbatim to `.qdiv0/spill/` so no content is lost. Before failing, the guard prunes **already-answered tool-result media**: images accumulated on `tool` messages AND the synthesized `user` message pi-ai's serializer appends after them ("Attached image(s) from tool result:" — the real wire shape wedge of session 01a2a920); each is replaced with a text marker and the request ships when the prune fits. An opt-in progressive pass (`QDIV0_PRUNE_USER_MEDIA=1`) additionally prunes the oldest user-media parts, always keeping the newest, when the request still will not fit. User-attached images are never pruned without that opt-in, and fitting requests pass through byte-identical. |
| **Context-ceiling guard** | Opt-in pre-send ceiling: with `QDIV0_COMPACT_THRESHOLD_PCT` unset the guard is OFF (pure pass-through); when configured, a request whose REAL reported context tokens (the gateway-reported usage of the newest completed turn, plus trailing messages) exceed the configured share of the model's window never reaches the network (the third measured wedged-session cause: the gateway's capacity-503 HTML page spun the retry budget for hours). The overflow-worded error drives pi-ai's compact-and-retry recovery — recent context is preserved verbatim, nothing is trimmed. The capacity-503 classifier branch stays as the always-on reactive rescue when the request ships. |
| **Idle-turn watchdog** | The fourth measured wedged-session cause: pi parks the turn between a persisted tool result and the next model request (upstream pi#7336/#8662), emitting zero requests for hours while the session shows streaming. A module-level timer (immune to the parked event chain) escalates on silence during an active run — abort (300 s) → steering kick (600 s) → one warn + bounded sidecar row (900 s) — each level once per silence window. A tool execution in flight is not silence: while any `tool_execution_start` still lacks its `tool_execution_end` the ladder is suspended, so a long `bash` call, gate or suite never aborts a healthy run (the reported false abort at 90 s), and the window restarts at the tool's end. The ladder acts only on sessions whose current model belongs to this provider — foreign providers' sessions are never interceded. `QDIV0_IDLE_WATCHDOG_MS=0` disables it. |
| **pi-web host watchdog script** | `scripts/qdiv0-piweb-watchdog.mjs` polls the session daemon over its unix socket and stops any session streaming while its transcript has been silent past the window — the guaranteed unlock, since only sessiond's `closeActive` (`active.delete` before the hanging `abort()`) can recover a parked runtime. |
| **Attribution header** | `X-Pi-Provider` on every request (the core composes it from the profile's package name and version), removed by `QDIV0_NO_ATTRIBUTION`. |

## 📊 Models

### Chat models

| id | context window | max tokens | input | reasoning | effort ladder |
| --- | --- | --- | --- | --- | --- |
| `unlimited:fusion` | 262,144 | 262,144 | text + image | no | — (0 reasoning tokens at every level, measured) |
| `unlimited:qwen/qwen-3.8-27b` | 262,144 | 262,144 | text + image | yes | none, low, medium, high, xhigh |
| `unlimited:qwen/qwen3.6-35b` | 256,000 | 262,144 | text + image | yes | none, low, medium, high, xhigh |
| `unlimited:qwen/qwen4-35b` | 262,144 | 262,144 | text + image | yes | none, low, medium, high, xhigh |
| `unlimited:qwen/qwen4-35b-pi` | 262,144 | 262,144 | text + image | yes | none, low, medium, high, xhigh (measured 2026-12-17) |
| `unlimited:qwen/qwen4-35b-hermes` | 262,144 | 262,144 | text + image | yes | none, low, medium, high, xhigh (measured 2026-12-22; catalogued again by issue #34) |
| `unlimited:qwen/qwen4-35b-opencode` | 262,144 | 262,144 | text + image | yes | none, low, medium, high, xhigh (measured 2026-12-22; catalogued again by issue #34) |
| `unlimited:z.ai/glm-5.3-flash` | 1,000,000 | 262,144 | text + image | yes | none … max (the only unlimited model accepting `minimal` and `max`) |

`minimal` is excluded on the Qwen models (HTTP 400, measured) and `max` is not offered there; GLM 5.3 Flash accepts the full ladder. On the plan's credit-priced rows the full ladder answered HTTP 200 everywhere except `minimal` on the OpenAI family (persistent HTTP 503, 3/3). `off` maps to `none` on every reasoning model (measured: 0 reasoning tokens).

### Plan credit-priced models (subscription tier, AI Credits)

The plan also shares a premium list billed in AI Credits at per-model rates (`GET /v1/billing/subscriptions/credits`; 2026-12-09 battery, refreshed 2026-12-17 — credits rates of existing ids unchanged, the Pro pool raised 15,000 → 20,000); those ids are catalogued and registered too (probe battery per model: effort ladder, `max_tokens`, red-PNG vision where achievable):

| id | context | maxTokens | input | ladder | credits (in/out per Mtok) |
| --- | --- | --- | --- | --- | --- |
| `subscription:z.ai/glm-5.3-flash` | 1,000,000 | 131,072 | text + image | full (none…max) | 901.6 / 2,833.6 |
| `subscription:z.ai/glm-5.3` | 327,680 | 131,072 | text | full (none…max) | 901.6 / 2,833.6 |
| `subscription:deepseek/deepseek-v4.1-flash` | 1,048,576 | 131,072 | text + image | none…max | 0 / 0 (2026-12-22; was 27.6 / 110.4) |
| `subscription:deepseek/deepseek-v4.1-flash-1017` | 1,000,000 | 131,072 | text + image | none…max | 27.6 / 110.4 |
| `subscription:deepseek/deepseek-v4-flash-0731` | 1,000,000 | 131,072 | text | none…max | 41.4 / 82.8 |
| `subscription:moonshotai/kimi-k3` | 1,000,000 | 131,072 | text + image | none…max | 1,794 / 8,970 |
| `subscription:moonshotai/kimi-k3.1-pro` | 1,113,088 | 131,072 | text + image | none…max | 1,288 / 6,440 |
| `subscription:openai/gpt-6.1-sol` | 1,050,000 | 131,072 | text + image | none…max (no `minimal`) | 920 / 4,600 |
| `subscription:openai/gpt-6.1-terra` | 1,050,000 | 131,072 | text + image | none…max (no `minimal`) | 920 / 4,600 |
| `subscription:openai/gpt-6-astra` | 1,050,000 | 131,072 | text + image | none…max (no `minimal`) | 4,600 / 23,000 |
| `subscription:openai/gpt-6-luna` | 1,050,000 | 131,072 | text + image | none…max (no `minimal`) | 46 / 230 |
| `subscription:openai/gpt-6.2-sol` | 1,048,576 | 131,072 | text + image | none…max (no `minimal`, measured 2026-12-17) | 920 / 4,600 |
| `subscription:openai/gpt-6.2-astra` | 1,048,576 | 131,072 | text + image | none…max (no `minimal`, measured 2026-12-17) | 3,680 / 18,400 |
| `subscription:openai/gpt-6.3-astra` | 1,048,576 | 131,072 | text + image | none…max (no `minimal`, measured 2026-12-17) | 7,360 / 36,800 |
| `subscription:amazon/ergo-1.0` | 1,000,000 | 131,072 | text | none…max | 920 / 2,760 |
| `subscription:z.ai/glm-5.4` | 1,048,576 | 131,072 | text + image | FAMILY-DECLARED (no probe answered 200 on 2026-12-17: 503, then 402; re-probe when available) | 1,288 / 4,048 |
| `subscription:deepseek/deepseek-v4.1-flash-1214` | 1,048,576 | 131,072 | text + image (vision probe answered Red, 2026-12-22) | none…max (measured 2026-12-17) | 0 / 0 — temporarily unlimited until 2026-01-31 (was 55.2 / 220.8) |
| `subscription:thinkingmachines/inkling-2-small` | 1,048,576 | 262,144 | text + image (red-PNG probe answered a color, 2026-12-22) | full none…max (all 200; reasoning stays on even at `none`, measured 2026-12-22) | 276 / 920 |
| `subscription:qwen/qwen4-35-max-context` | 1,048,576 | 262,144 | text + image | Qwen4 35B family contract (every probe 503/timeout on 2026-12-22; re-probe when available) | 38.64 / 231.84 |

Measured notes: the OpenAI family never emitted `reasoning_content` in the probes; `minimal` answered persistent HTTP 503 there (3/3) so it is not offered. Kimi K3.1 Pro's usage chunks omit `reasoning_tokens`. Amazon Ergo 1.0 sits behind visibly intermittent availability (HTTP 503 answered 200 on a later retry) — no level was excluded on a 503 alone. The plan's non-chat rows (embedding, whisper) stay out of the catalog. The `public:` tier is pay-as-you-go, not part of the plan, and stays unregistered.

### Decision model (classifier, never in `/model`)

| id | context | input | api | billed |
| --- | --- | --- | --- | --- |
| `public:clef-2` | 65,536 | text + image | `typesafe-system-one` (POST `/v1/systemone`, measured 2026-12-12) | per input token — measured ≈ 246.6 credits/Mtok (0.036 cr per ~146-token decision; the pricing page says 220.8) |
| `subscription:cloudflare/clef-flash` | 16,384 | text + image | `typesafe-system-one` (POST `/v1/systemone`, measured 2026-12-09) | per execution time (`execution_priced: true`, 0/0 per Mtok; the plan sizes ~225,000 decisions/month ≈ 0.07 credits per 150 ms decision) |

These are the decision router's deciders: the plan order is `subscription:cloudflare/clef-2` (Clef 2 under the plan's credit pricing since the 2026-12-17 refresh; at in 220.8 / out 0 per Mtok) then `subscription:cloudflare/clef-flash`, and a failing first decider falls through to the second — `DECIDER_MODEL_CANDIDATES` in `src/decision-router.ts`. A `public:` decider (`public:clef-2`, launched 2026-12-12, pay-as-you-go) is used only when pinned; pin any of the three catalogued classifier ids through `router.decider.model` (a pin is used exactly as written). The two Clef 2 ids are not paid the same way: `subscription:cloudflare/clef-2` bills the plan's AI Credits, while `public:clef-2` is pay-as-you-go and spends the euro balance — a user can have plenty of credits and still not be covered for a `public:` model, so a user who wants to stay on their plan should pin a `subscription:` id. (We still do not know whether the missing euro balance is what makes `public:clef-2` answer 503 on our account.) They are served under the classifier type through the provider's pi-ai `classify` implementation — they do not chat, are never selectable in `/model`, and codemode scripts reach them via `models.getAvailableOfType("classifier")`. Clef 2 measured 2026-12-12: System One protocol parity with clef-flash (choice → confidence + probabilities; bool → wire `noul`), window 65536 from the live row. Measured image limits (2026-12-22, `classifier-images` probe): Clef 2 accepts 32 images per request (33 → HTTP 400), clef-flash accepts 4 (5 → HTTP 400); both rows declare `inputLimits.images.maxPerRequest`, the guard pi-ai 1.11 enforces before uploading.

### Model ids

The catalog serves ONLY the plan's official ids — the same strings the gateway
and the subscription page use:

| model id | tier |
| --- | --- |
| `unlimited:fusion` | unlimited (0 credits) |
| `unlimited:qwen/qwen-3.8-27b` | unlimited (0 credits) |
| `unlimited:qwen/qwen3.6-35b` | unlimited (0 credits) |
| `unlimited:qwen/qwen4-35b` | unlimited (0 credits) |
| `unlimited:qwen/qwen4-35b-pi` | unlimited (0 credits) |
| `unlimited:qwen/qwen4-35b-hermes` | unlimited (0 credits) |
| `unlimited:qwen/qwen4-35b-opencode` | unlimited (0 credits) |
| `unlimited:z.ai/glm-5.3-flash` | unlimited (0 credits) |
| `subscription:z.ai/glm-5.3` | subscription (credit-priced) |
| `subscription:deepseek/deepseek-v4.1-flash` | subscription (credit-priced) |
| `subscription:deepseek/deepseek-v4-flash-0731` | subscription (credit-priced) |
| `subscription:deepseek/deepseek-v4.1-flash-1017` | subscription (credit-priced) |
| `subscription:moonshotai/kimi-k3` | subscription (credit-priced) |
| `subscription:moonshotai/kimi-k3.1-pro` | subscription (credit-priced) |
| `subscription:openai/gpt-6.1-sol` | subscription (credit-priced) |
| `subscription:openai/gpt-6.1-terra` | subscription (credit-priced) |
| `subscription:openai/gpt-6-astra` | subscription (credit-priced) |
| `subscription:openai/gpt-6-luna` | subscription (credit-priced) |
| `subscription:amazon/ergo-1.0` | subscription (credit-priced) |
| `subscription:z.ai/glm-5.4` | subscription (credit-priced) |
| `subscription:deepseek/deepseek-v4.1-flash-1214` | subscription (credit-priced) |
| `subscription:openai/gpt-6.2-sol` | subscription (credit-priced) |
| `subscription:openai/gpt-6.2-astra` | subscription (credit-priced) |
| `subscription:openai/gpt-6.3-astra` | subscription (credit-priced) |
| `subscription:thinkingmachines/inkling-2-small` | subscription (credit-priced) |
| `subscription:qwen/qwen4-35-max-context` | subscription (credit-priced) |
| `subscription:cloudflare/clef-2` | subscription (classifier) |

Never shorten these: a truncated id (`qwen4-35b`, `kimi-k3.1-pro`) is not a
gateway id — the measured behaviour is an HTTP 200 with an empty completion
(zero usage), not an error (measured 2026-12-15,
recorded in the unit ledger). Select with `pi --provider qdiv0 --model
'unlimited:qwen/qwen4-35b'`, or pick from `/model`, which lists exactly these
rows.

## 🔧 Commands

| command | what it does |
| --- | --- |
| `/qdiv0-usage` | AI Credits allowance, period and per-model rates (no key: static guidance). |
| `/qdiv0-usage help` | usage line. |
| `/qdiv0-debug [topic] [--window N] [--interval …] [--emit] …` | redacted local evidence report from the session sidecars; nothing is uploaded unless you share the emitted zip. |
| `/qdiv0-settings` | show the effective platform settings (web search, vector DB, paranoid mode) and admission mode from the resolved `pi-qdiv0-config.json`. |
| `/qdiv0-settings <key> <value>` | toggle a platform feature or admission mode and persist it in that file — `web_search on/off`, `vector_db <slug>/off`, `paranoid off/mask/redacted`, `vector_top_k <n>`, `vector_allow_write on/off`, `admission off/shadow/enforce`. Applies from the next request; a SET `QDIV0_*` env var still overrides its own field. |

## ⚙️ Configuration

### Environment variables

| variable | effect |
| --- | --- |
| `QDIV0_API_KEY` | API key when `/login qdiv0` has not stored one. |
| `QDIV0_NO_ATTRIBUTION=1` | strips the `X-Pi-Provider` header. |
| `QDIV0_PARANOID=mask\|redacted` | sends `x-paranoid: true` + `x-paranoid-mode` on every request. |
| `QDIV0_PARANOID_IMAGES=ask\|allow\|block` | image/video tools while privacy mode is active: `ask` (default) warns and asks for confirmation, `allow` skips the ask and sends, `block` skips the ask and refuses. |
| `QDIV0_STREAM_IDLE_TIMEOUT_MS=<ms>` | streaming idle window (default 90000; `0` disables the guard). A response that opens and stays silent this long is aborted with a retryable timeout error. |
| `QDIV0_ERROR_BODY_READ_TIMEOUT_MS=<ms>` | bound for reading a non-2xx gateway error body before recording the attempt (default 2000). A 4xx/5xx body that never closes degrades `error_type`/`error_code` to nulls instead of hanging the response hand-back. |
| `QDIV0_MAX_REQUEST_BYTES=<bytes>` | request-size threshold (default 4500000). A serialized request over it fails fast with a terminal, non-retryable error before any network I/O; an oversized user message is spilled to `<workspace>/.qdiv0/spill/` and named in the error. |
| `QDIV0_PRUNE_USER_MEDIA=1` | opt-in progressive remedy of the request-size guard: when a request is still over the limit after tool-result pruning, the OLDEST user-attached image parts are pruned too (the newest user media is always kept). Default OFF — user media is real content. |
| `QDIV0_COMPACT_THRESHOLD_PCT=<1-100>` | context-ceiling share of the model's context window. UNSET by default — the guard is off (the owner's 2026-12-17 order after it auto-compacted a session at 26.8% real tokens). When set, the measurement is the REAL gateway-reported usage (never the chars/3.47 estimate): a request whose reported context exceeds the share fails fast before any network I/O with an overflow-worded error, so pi compacts and retries — recent context is preserved, nothing is trimmed. With no real usage in the context the guard passes through rather than guess. |
| `QDIV0_IDLE_WATCHDOG_MS=<ms>` | silence window that arms the idle-turn watchdog inside a run (default 900000; `0` disables the watchdog). The level thresholds (`abort` 300 s, `kick` 600 s, `report` 900 s) are clamped into it; the ladder is suspended while a tool execution is in flight and only acts on sessions with a qdiv0 model. |
| `QDIV0_ADMISSION_MODE=off\|shadow\|enforce` | admission layer mode (default `shadow`; `off` disables it, `enforce` activates the bounded FIFO wait). Invalid values fail loud. |
| `QDIV0_ADMISSION_RPM=<n>` | per-key 60 s sliding-window threshold (default 60 — provisional, calibrated by shadow evidence). Invalid values fail loud. |
| `QDIV0_ADMISSION_MAX_WAIT_MS=<ms>` | enforce queue wait cap (default 30000). Expiry throws `admission_timeout` before any fetch. Invalid values fail loud. |
| `QDIV0_ADMISSION_MAX_QUEUED=<n>` | maximum simultaneous waiters per key in enforce (default 32). Invalid values fail loud. |
| `WATCHDOG_IDLE_MINUTES=<min>` | host-script silence window (default 20 minutes — strictly behind the in-provider watchdog's 900 s full ladder walk) for `scripts/qdiv0-piweb-watchdog.mjs`; also accepts `--idle-minutes`. |
| `QDIV0_IMAGE_GENERATION=1` | appends the gateway's `{ type: "image_generation" }` platform tool (H3 Image, launched 2026-12-12) — the model generates/edits images inside the conversation. |
| `QDIV0_WEB_SEARCH=1` | appends the gateway's `{ type: "web_search" }` platform tool. |
| `QDIV0_VECTOR_DB=<slug>` | appends the vector-database retrieval tool for that database. |
| `QDIV0_VECTOR_TOP_K=<n>` | optional retrieval depth. |
| `QDIV0_VECTOR_ALLOW_WRITE=1` | lets the model write to the vector DB. |
| `QDIV0_VECTOR_DESCRIPTION=<text>` | optional tool description hint. |
| `QDIV0_OUTPUT_DIR=<dir>` | where the image/video tools write (default `~/qdiv0-output`). |
| `QDIV0_TIMEOUT_MS=<ms>` | per-request timeout for the multimodal tools (default 300000). |
| `QDIV0_BASE_URL=<url>` | multimodal-tools base URL override (https required outside loopback). |
| `QDIV0_VIDEO_POLL_MS=<ms>` | video job polling interval (default 5000; 60 attempts max). |

### Platform tools and paranoid mode

Both are OFF by default. Platform tools are appended in an `onPayload` hook *inside* the strict sanitizer, so the gateway's tool-type entries survive payload reconciliation; paranoid headers ride `StreamOptions.headers`. Neither value is sent unless its gate is set.

The gates read two sources per request: the config file's `platform` section (see the router section for the file's search path) and the `QDIV0_*` environment variables. A SET env var overrides its own file field (including disabling a file-enabled feature with `0`/`off`); when the env is unset the file decides. `/qdiv0-settings` writes the file, so its toggles persist across sessions without touching the shell environment.

**Privacy mode coverage:** `x-paranoid` is honoured only on the chat/responses endpoints. While `mask` or `redacted` is active, `qdiv0/auto` skips the System One decider and routes to an unlimited model, and the image/video tools (`qdiv0_generate_image`, `qdiv0_edit_image`, `qdiv0_generate_video`) warn and ask for confirmation before sending — QDivZero does not mask those endpoints, so the prompt and source image would go out unmasked. `QDIV0_PARANOID_IMAGES` controls the ask: `ask` (default) warns and confirms through the tool UI (`ctx.ui.confirm`), `allow` skips the ask and sends, `block` skips the ask and refuses; without a UI to ask, the default refuses. `qdiv0_attach_document` is covered: its staged `file` parts ride the next chat request.

### Decision router (`qdiv0/auto`)

`pi-qdiv0-config.json` (searched from the workspace up to the filesystem root, then `~/.pi/agent/`; first file wins) configures the `qdiv0/auto` virtual model — a decision router that classifies the opening prompt ONCE per session with a System One decider and routes complex work to a strong model and standard work to a cheap one. Routing targets are always the official catalog ids (see the Model ids table above). The default deciders are the plan's `subscription:cloudflare/clef-2` and the execution-priced `subscription:cloudflare/clef-flash` (~0.07 credits per 150 ms decision) in that order; a failing first decider falls through to the second, and a `public:` decider is used only when pinned. When both phases resolve to the same model the decision is skipped, and when nobody decides the router uses an unlimited model — even if a credit-priced `complex` target is configured.

**Credit-free by default** (owner order 2026-12-10): the router never spends AI Credits unless the owner pins a credit-priced target. The unset routing defaults resolve the strongest AVAILABLE `unlimited:*` chat model at route time — the live `/models` list decides, so a Pro key gets GLM 5.3 Flash for complex work and a Basic key gets the strongest Qwen — and standard work prefers Qwen4 35B-A3B.

```json
{
	"defaultModel": "auto",
	"router": {
		"policy": "default",
		"decider": { "provider": "auto" },
		"classifyTimeoutMs": 20000
	}
}
```

| field | values | meaning |
| --- | --- | --- |
| `defaultModel` | `auto` (default) | pi 1.11+ account-default recommendation (`Provider.getDefaultModelId`): `qdiv0/auto` when the router is registered; nothing on a PI WEB host, where virtual models are unavailable. |
| | `off` | recommend nothing; pi falls back to its own model selection. |
| | any exact catalog id | recommend that model (e.g. `unlimited:qwen/qwen4-35b`). |
| `router.policy` | `default` (default) | classify once per session branch; the phase is router state, so it survives compaction and follow-up turns cost nothing. |
| | `always` | classify on every routed request (deliberate spend mode). |
| | `never` | never classify; every request goes to the `complex` model. |
| `router.decider.provider` | `auto` (default) | availability precedence: the first provider in `qdiv0`'s candidate list that registers a candidate decider (plan clef-2 preferred, plan clef-flash fallback) AND has credentials. |
| | `qdiv0` | pin the decider to this package's provider. |
| `router.decider.model` | any classifier id | override the decider model (e.g. `subscription:cloudflare/clef-flash` to force the credit-free plan decider). |
| `router.routing.complex` | unset by default | the physical model for complex work. Unset resolves the credit-free ladder: `glm-5.3-flash` → `qwen4-35b` → `qwen3.6-35b` → `qwen-3.8-27b` → `fusion`, first one the key can use. An explicit id (including a credit-priced one — owner-authorized spend) is resolved strictly and fails loudly when the key cannot use it. |
| `router.routing.standard` | unset by default | the physical model for standard work. Unset resolves: `qwen4-35b` → `qwen3.6-35b` → `qwen-3.8-27b` → `fusion`. |
| `router.classifyTimeoutMs` | default `20000` | classify deadline; a timeout, a missing decider or an unparsable answer all fall back to the `complex` model without blocking the turn. |

Missing file, unparsable JSON or unknown values fall back to the defaults with a one-line warning — the router never blocks startup. On a PI WEB host the router is not registered (virtual models are rejected there, [jmfederico/pi-web#549](https://github.com/jmfederico/pi-web/issues/549)); pin the router's routing targets with the full ids from the table above.

## 🔍 Parameter discovery and probing

Every catalog number was measured, not copied from prose. The 2026-12-09 battery (harness: `bench/qdiv0-parameter-discovery/probe.ts`, one step per flag):

1. **Model list** — `GET /v1/models` with the account key: 43 rows; the five `unlimited:*` ids carry `context_length` and `capabilities`.
2. **Effort ladder per model** — one call per level (`none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`) reading `usage.completion_tokens_details.reasoning_tokens`: `none` → 0 everywhere; `minimal` and `max` → HTTP 400 on the Qwen models; GLM answers all seven.
3. **`max_tokens` semantics** — `max_tokens: 64` with `reasoning_effort: high` → `finish_reason: "length"`, `completion_tokens: 64`, empty content: the field bounds reasoning PLUS answer, so every model declares `maxTokensField: "max_tokens"`.
4. **Ceiling** — `max_tokens: 262144` answers 200 on every model; ~280k-token prompts answer HTTP 400 "GPU selection or capacity is unavailable." (3/3), ~240k answers 200.
5. **Vision** — a 1×1 red PNG as an `image_url` data URL: every model answers "Rojo".
6. **Gateway contract** — `system` role (including mid-conversation), `tools` acceptance, streaming usage chunks, `finish_reason` presence, and the credits endpoint shape (`GET /v1/billing/subscriptions/credits`).
7. **Tools and classifier image limits** — the `tools` step (`get_weather` function call) and the `classifier-images` step (`POST /v1/systemone` with 1..N red-PNG data URLs; the largest accepted count is `inputLimits.images.maxPerRequest`, measured 2026-12-22: Clef 2 = 32, clef-flash = 4). Pass model ids after the step name to narrow any chat step.

Provenance discipline: every value lives in `scripts/manual-overrides.ts` with a note citing its source and date; `bun run generate-models` regenerates the catalog and fails when a field is missing. Re-verify when the endpoint changes — a measurement beats the docs.

## 🧩 Architecture

This package is a **catalog + identity layer** over [pi-provider-core](https://github.com/gtrabanco/pi-provider-core). The core owns the machinery; this package owns the data and the QDivZero-specific surfaces:

- `src/qdiv0-catalog.ts` — the identity: `QDIV0_PROFILE` (env families, sidecar names, the measured generic-400 signal) and `installQdiv0Catalog()` (the generated snapshot into the core's `setCatalogAccess` + `setCatalogMeta` seams, plus the System One `baselineClassifierModels`).
- `src/index.ts` — the recipe in order: `activateProfile` → `installQdiv0Catalog` → `createOpenAICompatibleProvider` (the full core defense chain, including the core's generated classifier catalog and System One `classify` registration) with the core's platform-features wrapper and this package's staged-attachment drain, plus the account-default recommendation → the `qdiv0/auto` router → the multimodal tools → the commands (core-owned `/qdiv0-debug` + `/qdiv0-settings`, package-owned `/qdiv0-usage`) → the core's idle watchdog.
- `src/fetch-models.ts` — the public re-export of the core's catalog surface (`baselineModels`, `resolveCatalog`, overlay machinery) plus the QDivZero entry type (`type: "classifier"`, measured `inputLimits`).
- `src/decision-router.ts` + `src/auto-router.ts` — the measured routing product: the plan decider candidacy (subscription clef-2, then execution-priced clef-flash; public only via pin), the credit-free ladders and the `qdiv0/auto` virtual model registration.
- `src/privacy-mode.ts` — the shared privacy-mode detector: the router skips the unmasked decider and the image/video tools warn and ask before sending while `x-paranoid` is active.
- `src/platform-features.ts` — the staged-attachment drain for `qdiv0_attach_document` (last-user-message nested `file` parts) layered over the core's `withProfilePlatformFeatures` (platform tools + paranoid headers).
- `src/usage.ts` — `/qdiv0-usage`: the credits-pool client (`GET /v1/billing/subscriptions/credits`) and its rendered report. The plan has no `/v1/usage` consumption endpoint (measured 2026-12-09), which is why the core's usage command is not registered here.
- `src/qdiv0-tools.ts` + `src/qdiv0-tool-defs.ts` — the native multimodal tools (image generation/edit, video, document staging).
- `scripts/manual-overrides.ts` + `scripts/generate-models.ts` — the measured catalog build (30 entries, provenance-pinned).

Every guard listed in the Features table (`QDIV0_*` env included) still works exactly as documented — the env families and sidecar file names are unchanged; only their implementation moved to the core.

## 📦 Installation

```bash
pi install npm:pi-qdiv0-unlimited
export QDIV0_API_KEY=sk-...   # or run /login qdiv0 inside pi
```

Update with `pi update --extensions`.

## 🔗 Related

- [README.es.md](./README.es.md) — espejo en español de este README.
- [QDivZero unlimited docs](https://platform.qdiv0.com/es/referral#token=O4BdXrT8Cc2zvvjBr4ezpuwQ-KW-sqH7JOZ1LZQYE_0) — the tier this catalog measures.
- [QDivZero referral](https://platform.qdiv0.com/es/referral#token=O4BdXrT8Cc2zvvjBr4ezpuwQ-KW-sqH7JOZ1LZQYE_0) — create your account and get your API key.
- [pi-provider-core](https://github.com/gtrabanco/pi-provider-core) — the shared provider nucleus this package builds on (defense chain, guards, admission, sidecars, commands).
- [Javi3Code/jai-inference](https://github.com/Javi3Code/jai-inference) — admission-layer design inspired by its rate-limiter-adapter R2/R5/R6/R10 and qdiv0-provider.