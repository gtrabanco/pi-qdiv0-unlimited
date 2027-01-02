# π-qdiv0-unlimited

Provider de QDivZero ([api.qdiv0.com](https://platform.qdiv0.com/es/referral#token=O4BdXrT8Cc2zvvjBr4ezpuwQ-KW-sqH7JOZ1LZQYE_0)) para [pi](https://pi.dev): registra el tier unlimited con cada valor de capacidad medido contra el gateway en vivo — la selección usa siempre los ids oficiales `unlimited:*` / `subscription:*` —, informa de tu pool de AI Credits y añade las platform tools y el modo paranoico del gateway tras gates de entorno.

> English: [README.md](./README.md) — mirror of this file with the same structure.

- **Rango peer:** `@earendil-works/pi-ai` / `@earendil-works/pi-coding-agent` `^1.4.0`; núcleo del provider: [`pi-provider-core`](https://github.com/gtrabanco/pi-provider-core) `^1.12.3`.
- **Auth:** `QDIV0_API_KEY` o `/login qdiv0` (la credencial almacenada de pi gana).

## ✨ Features

| Feature | Qué hace |
| --- | --- |
| **Catálogo medido** | Todo el plan de QDivZero: los ocho modelos chat `unlimited:*` medidos (los cinco modelos base más los tres adaptadores LoRA Qwen4 — `-pi`, `-hermes`, `-opencode`; el issue #34 relajó la exclusión de 2026-12-17 porque el paquete es solo catálogo y ambos adaptadores se midieron el 2026-12-22) más los 19 modelos chat `subscription:*` con coste en créditos del plan y los decisores classifier — 30 entradas, cada valor trazado a un probe en vivo (2026-12-09/12-17/12-22) o a una nota manual fechada. `scripts/manual-overrides.ts` es la fuente única y `bun run generate-models` falla ante cualquier campo ausente. |
| **Enrutador de decisiones** | `qdiv0/auto`: una clasificación System One por sesión reparte el trabajo complejo al modelo `unlimited:*` más potente disponible y el estándar a Qwen4 35B-A3B; política configurable por fichero con `pi-qdiv0-config.json` (ver abajo). Los decisores por defecto son los del plan, `subscription:cloudflare/clef-2` y `subscription:cloudflare/clef-flash`; un decisor `public:` solo se usa si se fija. En pi 1.11+ el provider recomienda `qdiv0/auto` como modelo por defecto de la cuenta (`Provider.getDefaultModelId`); `defaultModel` en `pi-qdiv0-config.json` lo sobrescribe (`auto` por defecto, `off`, o un id exacto del catálogo). |
| **Tools multimodales nativas** | `qdiv0_generate_image` / `qdiv0_edit_image` (H3 Image — medido 2026-12-12: 22,275 / 74,746 créditos a 746k px) y `qdiv0_generate_video` (H3 Lite — medido: un clip de 4 s a 480p cuesta 63,889 créditos) más `qdiv0_attach_document` (PDF/DOCX/PPTX/XLSX/CSV preparados como parte `file` del chat; 10 ficheros / 50 MiB por petición, límite de 4 MiB de Markdown extraído). Las tools de gasto son deferred (descubribles, nunca en el system prompt) y una llamada directa antes de activarlas explica cómo alcanzarlas (`tool_search` o `await tools.<name>(args)`, `directCallError` de pi 1.11); la preparación de documentos es direct. |
| **Núcleo del provider** | El camino de la petición es [`pi-provider-core`](https://github.com/gtrabanco/pi-provider-core): el sanitizer estricto del payload, los guards (stream-idle, request-size con poda de media de tools, techo de contexto, reintento de arranque en frío, breaker de solo-reasoning), la capa de admisión, el clasificador de over-context, los sidecars de evidencia (HTTP attempts, response rays, anomalías de caché, admission shadow), el watchdog de turno inactivo y los comandos `/qdiv0-debug` + `/qdiv0-settings` se heredan del core y se siguen upstream — las novedades de pi se absorben allí una vez, no aquí. |
| **Ámbito del catálogo** | Un id chat en vivo fuera del catálogo generado se registra de forma conservadora (el placeholder anónimo del core: 128K/4K, solo texto, sin reclamación de reasoning) — no se fabrica nada sobre un modelo que el endpoint no describió, y el `models.json` del usuario se compone por encima del provider para filas declaradas a mano. Una fila en vivo no-chat (embedding, decision) nunca se registra como modelo chat. |
| **Solo ids oficiales** | el catálogo sirve exactamente los ids del plan (`unlimited:fusion`, `unlimited:qwen/*`, `subscription:*`, …); sin alias cortos — el único modelo virtual es el enrutador de decisiones `qdiv0/auto`, que siempre enruta a un id oficial del catálogo — el wire lleva el mismo id que seleccionas. |
| **Informe de AI Credits** | `/qdiv0-usage` renderiza el pool desde `GET /v1/billing/subscriptions/credits`: allowance, disponible, reservado, período de renovación, las filas unlimited de coste 0 y las tarifas por modelo. |
| **Clasificador de sobre-contexto** | QDivZero responde a una petición fuera de ventana con HTTP 400 "GPU selection or capacity is unavailable." (medido); el clasificador lo reescribe como overflow reconocible por pi para que la sesión compacte en vez de atascarse. |
| **Sanitizador estricto de payload** | Cada body de `/chat/completions` se reconcilia antes de salir de pi — ids de tool-call vacíos, resultados huérfanos y el rename `max_completion_tokens` → `max_tokens`, con gate por modelo. |
| **Platform tools y modo paranoico** | Web search / vector-DB y headers `x-paranoid` con gate de entorno, ambos OFF por defecto (ver abajo). |
| **Sidecars de evidencia** | Taps de intentos HTTP, sidecars de response-ray, cache-anomaly y admission con compactación acotada, que alimentan `/qdiv0-debug`. |
| **Capa de admisión** | Ventana deslizante exacta de 60 s por fingerprint de API key en la frontera del provider (issue #6): `QDIV0_ADMISSION_MODE=off\|shadow\|enforce` (por defecto `shadow` — cuenta cada POST, nunca espera, calcula si habría esperado y clasifica cada 429 throttle vs cuota en `qdiv0-admission-shadow.jsonl`). Enforce encola los POSTs en FIFO hasta `QDIV0_ADMISSION_MAX_WAIT_MS` (30 s por defecto) y `QDIV0_ADMISSION_MAX_QUEUED` (32); al expirar falla ANTES de gastar la petición como `admission_timeout` (visible en sidecars y `/qdiv0-debug`, nunca un 429 falso), cada espera queda como `admission_wait_ms` en la fila de intento #49, un 429 real llega al caller intacto y su `Retry-After` de throttle alimenta la ventana. La clasificación throttle vs cuota es determinista por cabeceras/texto; lo desconocido se trata como throttle y su texto acotado se registra para calibrar. `/qdiv0-settings admission off\|shadow\|enforce` persiste el modo; valores de entorno inválidos fallan ruidosamente. |
| **Guard de reintento en arranque en frío** | El gateway ocasionalmente rechaza la primera petición de una sesión nueva (caché fría) con un HTTP 400 instantáneo "no diagnostic público" — un rechazo de capacidad que pi-ai nunca reintenta. El provider re-invoca el stream hasta dos veces con backoff cuando el mensaje terminal coincide con la firma cold-jump medida, de modo que el primer turno sobrevive en lugar de morir. |
| **Guard de inactividad en streaming** | Un 200 del gateway que se abre y no emite ni un byte (la causa medida de las sesiones colgadas) se aborta tras una ventana de inactividad con un "timed out" reintentable en vez de colgar el turno para siempre — `QDIV0_STREAM_IDLE_TIMEOUT_MS` lo configura. |
| **Guard de tamaño de petición** | El gateway responde a payloads sobredimensionados con una página 503 determinista que pi-ai reintenta para siempre (la segunda causa medida de sesiones colgadas). La petición serializada se mide tras sanitizar; lo que supere `QDIV0_MAX_REQUEST_BYTES` (4.5 MB por defecto) falla al instante con un error terminal, no reintentable — cero reintentos, cero I/O de red — y un mensaje de usuario sobredimensionado se vuelca íntegro a `.qdiv0/spill/` para no perder contenido. Antes de fallar, el guard poda **medios ya respondidos de resultados de tool**: las imágenes acumuladas en mensajes `tool` Y el mensaje `user` sintetizado que el serializador de pi-ai añade justo después ("Attached image(s) from tool result:" — la forma wire real del wedge de la sesión 01a2a920); cada una se sustituye por un marcador de texto y la petición se envía si la poda basta. Un pase progresivo opt-in (`QDIV0_PRUNE_USER_MEDIA=1`) poda además las partes de media de usuario más antiguas, conservando siempre la más reciente, cuando la petición aún no cabe. Las imágenes adjuntas por el usuario nunca se podan sin ese opt-in, y las peticiones que caben pasan intactas byte a byte. |
| **Guard de techo de contexto** | Techo pre-envío opcional: con `QDIV0_COMPACT_THRESHOLD_PCT` sin definir el guard está OFF (paso puro); al configurarlo, una petición cuyos tokens REALES de contexto (el uso reportado por el gateway del último turno completado, más los mensajes posteriores) superan el porcentaje configurado de la ventana del modelo nunca llega a la red (la tercera causa medida de sesiones colgadas: la página 503 de capacidad del gateway mantuvo el presupuesto de reintentos girando horas). El error con vocabulario de overflow dispara la recuperación compacta-y-reintenta de pi-ai — el contexto reciente se conserva íntegro, nada se recorta. La rama del clasificador para el 503 de capacidad sigue como el rescate reactivo siempre activo cuando la petición sale. |
| **Watchdog de turno inactivo** | La cuarta causa medida de sesiones colgadas: pi aparca el turno entre un `toolResult` persistido y la siguiente petición al modelo (pi upstream #7336/#8662) y no emite ni una petición durante horas mostrando la sesión como activa. Un timer a nivel de módulo (inmune a la cadena de eventos parada) escala en silencio durante una corrida activa — abort (300 s) → kick de steering (600 s) → un warn + fila acotada en el sidecar (900 s) — cada nivel una vez por ventana de silencio. Una herramienta en ejecución no es silencio: mientras algún `tool_execution_start` siga sin su `tool_execution_end` la escalera queda suspendida, así que un `bash` largo, un gate o una suite nunca abortan una corrida sana (el falso abort de 90 s reportado), y la ventana se reinicia al terminar la herramienta. La escalera solo actúa sobre sesiones cuyo modelo actual pertenece a este provider — las sesiones de otros providers nunca son intercedidas. `QDIV0_IDLE_WATCHDOG_MS=0` lo desactiva. |
| **Script watchdog de host pi-web** | `scripts/qdiv0-piweb-watchdog.mjs` consulta al daemon de sesiones por su socket unix y detiene cualquier sesión en streaming cuyo transcript lleve en silencio más de la ventana configurada — el desbloqueo garantizado, ya que solo el `closeActive` de sessiond (`active.delete` antes del `abort()` colgante) puede recuperar un runtime aparca­do. |
| **Header de atribución** | `X-Pi-Provider` en cada petición (el core lo compone a partir del nombre y la versión del paquete del perfil), eliminado por `QDIV0_NO_ATTRIBUTION`. |

## 📊 Models

### Chat models

| id | ventana de contexto | max tokens | input | reasoning | escalera de esfuerzo |
| --- | --- | --- | --- | --- | --- |
| `unlimited:fusion` | 262,144 | 262,144 | texto + imagen | no | — (0 reasoning tokens en todos los niveles, medido) |
| `unlimited:qwen/qwen-3.8-27b` | 262,144 | 262,144 | texto + imagen | sí | none, low, medium, high, xhigh |
| `unlimited:qwen/qwen3.6-35b` | 256,000 | 262,144 | texto + imagen | sí | none, low, medium, high, xhigh |
| `unlimited:qwen/qwen4-35b` | 262,144 | 262,144 | texto + imagen | sí | none, low, medium, high, xhigh |
| `unlimited:qwen/qwen4-35b-pi` | 262,144 | 262,144 | texto + imagen | sí | none, low, medium, high, xhigh (medido 2026-12-17) |
| `unlimited:qwen/qwen4-35b-hermes` | 262,144 | 262,144 | texto + imagen | sí | none, low, medium, high, xhigh (medido 2026-12-22; vuelven al catálogo con el issue #34) |
| `unlimited:qwen/qwen4-35b-opencode` | 262,144 | 262,144 | texto + imagen | sí | none, low, medium, high, xhigh (medido 2026-12-22; vuelven al catálogo con el issue #34) |
| `unlimited:z.ai/glm-5.3-flash` | 1,000,000 | 262,144 | texto + imagen | sí | none … max (el único ilimitado que acepta que acepta `minimal` y `max`) |

`minimal` está excluido en los modelos Qwen (HTTP 400, medido) y `max` no se ofrece allí; GLM 5.3 Flash acepta la escalera completa. En las filas del plan con coste en créditos la escalera completa respondió HTTP 200 salvo `minimal` en la familia OpenAI (HTTP 503 persistente, 3/3). `off` mapea a `none` en todos los modelos con reasoning (medido: 0 reasoning tokens).

### Modelos del plan con coste en créditos (tier subscription, AI Credits)

El plan también comparte una lista premium facturada en AI Credits a tarifas por modelo (`GET /v1/billing/subscriptions/credits`; batería 2026-12-09, refresco 2026-12-17 — las tarifas de los ids existentes no cambiaron; la bolsa Pro subió de 15.000 a 20.000); esos ids también están en el catálogo y se registran (batería por modelo: escalera de esfuerzo, `max_tokens`, visión red-PNG donde fue posible):

| id | contexto | maxTokens | input | escalera | créditos (in/out por Mtok) |
| --- | --- | --- | --- | --- | --- |
| `subscription:z.ai/glm-5.3-flash` | 1,000,000 | 131,072 | texto + imagen | completa (none…max) | 901.6 / 2,833.6 |
| `subscription:z.ai/glm-5.3` | 327,680 | 131,072 | texto | completa (none…max) | 901.6 / 2,833.6 |
| `subscription:deepseek/deepseek-v4.1-flash` | 1,048,576 | 131,072 | texto + imagen | none…max | 0 / 0 (2026-12-22; antes 27,6 / 110,4) |
| `subscription:deepseek/deepseek-v4.1-flash-1017` | 1,000,000 | 131,072 | texto + imagen | none…max | 27.6 / 110.4 |
| `subscription:deepseek/deepseek-v4-flash-0731` | 1,000,000 | 131,072 | texto | none…max | 41.4 / 82.8 |
| `subscription:moonshotai/kimi-k3` | 1,000,000 | 131,072 | texto + imagen | none…max | 1,794 / 8,970 |
| `subscription:moonshotai/kimi-k3.1-pro` | 1,113,088 | 131,072 | texto + imagen | none…max | 1,288 / 6,440 |
| `subscription:openai/gpt-6.1-sol` | 1,050,000 | 131,072 | texto + imagen | none…max (sin `minimal`) | 920 / 4,600 |
| `subscription:openai/gpt-6.1-terra` | 1,050,000 | 131,072 | texto + imagen | none…max (sin `minimal`) | 920 / 4,600 |
| `subscription:openai/gpt-6-astra` | 1,050,000 | 131,072 | texto + imagen | none…max (sin `minimal`) | 4,600 / 23,000 |
| `subscription:openai/gpt-6-luna` | 1,050,000 | 131,072 | texto + imagen | none…max (sin `minimal`) | 46 / 230 |
| `subscription:openai/gpt-6.2-sol` | 1,048,576 | 131,072 | texto + imagen | none…max (sin `minimal`, medido 2026-12-17) | 920 / 4,600 |
| `subscription:openai/gpt-6.2-astra` | 1,048,576 | 131,072 | texto + imagen | none…max (sin `minimal`, medido 2026-12-17) | 3.680 / 18.400 |
| `subscription:openai/gpt-6.3-astra` | 1,048,576 | 131,072 | texto + imagen | none…max (sin `minimal`, medido 2026-12-17) | 7.360 / 36.800 |
| `subscription:amazon/ergo-1.0` | 1,000,000 | 131,072 | texto | none…max | 920 / 2,760 |
| `subscription:z.ai/glm-5.4` | 1,048,576 | 131,072 | texto + imagen | DECLARADA POR FAMILIA (ningún probe respondió 200 el 2026-12-17: 503 y luego 402; re-probar cuando haya disponibilidad) | 1.288 / 4.048 |
| `subscription:deepseek/deepseek-v4.1-flash-1214` | 1,048,576 | 131,072 | texto + imagen (probe de visión respondió Red, 2026-12-22) | none…max (medido 2026-12-17) | 0 / 0 — ilimitado temporalmente hasta el 2026-01-31 (antes 55,2 / 220,8) |
| `subscription:thinkingmachines/inkling-2-small` | 1,048,576 | 262,144 | texto + imagen (probe red-PNG respondió un color, 2026-12-22) | completa none…max (todos 200; razona incluso con `none`, medido 2026-12-22) | 276 / 920 |
| `subscription:qwen/qwen4-35-max-context` | 1,048,576 | 262,144 | texto + imagen | contrato familia Qwen4 35B (todos los probes 503/timeout el 2026-12-22; re-probar cuando haya disponibilidad) | 38,64 / 231,84 |

Notas medidas: la familia OpenAI nunca emitió `reasoning_content` en los probes; `minimal` respondió HTTP 503 persistente allí (3/3) así que no se ofrece. Los chunks de usage de Kimi K3.1 Pro omiten `reasoning_tokens`. Amazon Ergo 1.0 está tras una disponibilidad visiblemente intermitente (HTTP 503 que respondió 200 en un reintento posterior) — ningún nivel se excluyó por un 503 a secas. Las filas no-chat del plan (embedding, whisper) se quedan fuera del catálogo. El tier `public:` es pay-as-you-go, no forma parte del plan, y no se registra.

### Modelo de decisión (classifier, nunca en `/model`)

| id | contexto | input | api | facturación |
| --- | --- | --- | --- | --- |
| `public:clef-2` | 65.536 | texto + imagen | `typesafe-system-one` (POST `/v1/systemone`, medido 2026-12-12) | por token de entrada — medido ≈ 246,6 créditos/Mtok (0,036 cr por decisión de ~146 tokens; la página de precios dice 220,8) |
| `subscription:cloudflare/clef-flash` | 16,384 | texto + imagen | `typesafe-system-one` (POST `/v1/systemone`, medido 2026-12-09) | por tiempo de ejecución (`execution_priced: true`, 0/0 por Mtok; el plan dimensiona ~225,000 decisiones/mes ≈ 0,07 créditos por decisión de 150 ms) |

Son los decisores del enrutador: el orden del plan es `subscription:cloudflare/clef-2` (Clef 2 con el precio por créditos del plan desde el refresco del 2026-12-17; a in 220,8 / out 0 por Mtok) y después `subscription:cloudflare/clef-flash`, y si el primer decisor falla se intenta el segundo — `DECIDER_MODEL_CANDIDATES` en `src/decision-router.ts`. Un decisor `public:` (`public:clef-2`, lanzado el 2026-12-12, pay-as-you-go) solo se usa si se fija; fija cualquiera de los tres ids de clasificador del catálogo con `router.decider.model` (el pin se usa exactamente como se escribe). Los dos ids de Clef 2 no se pagan igual: `subscription:cloudflare/clef-2` gasta los AI Credits del plan, mientras que `public:clef-2` es pay-as-you-go y consume el saldo en euros — un usuario puede tener muchos créditos y aun así no estar cubierto para un modelo `public:`, así que quien quiera mantenerse en su plan debería fijar un id `subscription:`. (Seguimos sin saber si la falta de saldo en euros es lo que hace que `public:clef-2` responda 503 en nuestra cuenta.) Se sirven bajo el tipo classifier mediante la implementación `classify` de pi-ai del provider — no conversan, nunca son seleccionables en `/model`, y los scripts de codemode los alcanzan con `models.getAvailableOfType("classifier")`. Clef 2 medido el 2026-12-12: paridad de protocolo System One con clef-flash (choice → confianza + probabilidades; bool → `noul` en el wire), ventana 65536 de la fila en vivo. Límites de imagen medidos (2026-12-22, probe `classifier-images`): Clef 2 acepta 32 imágenes por petición (33 → HTTP 400), clef-flash acepta 4 (5 → HTTP 400); ambas filas declaran `inputLimits.images.maxPerRequest`, el guard que pi-ai 1.11 aplica antes de subir.

### Ids de modelo

El catálogo sirve SOLO los ids oficiales del plan — las mismas cadenas que usan
el gateway y la página de suscripción:

| id de modelo | tier |
| --- | --- |
| `unlimited:fusion` | unlimited (0 créditos) |
| `unlimited:qwen/qwen-3.8-27b` | unlimited (0 créditos) |
| `unlimited:qwen/qwen3.6-35b` | unlimited (0 créditos) |
| `unlimited:qwen/qwen4-35b` | unlimited (0 créditos) |
| `unlimited:qwen/qwen4-35b-pi` | unlimited (0 créditos) |
| `unlimited:qwen/qwen4-35b-hermes` | unlimited (0 créditos) |
| `unlimited:qwen/qwen4-35b-opencode` | unlimited (0 créditos) |
| `unlimited:z.ai/glm-5.3-flash` | unlimited (0 créditos) |
| `subscription:z.ai/glm-5.3` | subscription (por créditos) |
| `subscription:deepseek/deepseek-v4.1-flash` | subscription (por créditos) |
| `subscription:deepseek/deepseek-v4-flash-0731` | subscription (por créditos) |
| `subscription:deepseek/deepseek-v4.1-flash-1017` | subscription (por créditos) |
| `subscription:moonshotai/kimi-k3` | subscription (por créditos) |
| `subscription:moonshotai/kimi-k3.1-pro` | subscription (por créditos) |
| `subscription:openai/gpt-6.1-sol` | subscription (por créditos) |
| `subscription:openai/gpt-6.1-terra` | subscription (por créditos) |
| `subscription:openai/gpt-6-astra` | subscription (por créditos) |
| `subscription:openai/gpt-6-luna` | subscription (por créditos) |
| `subscription:amazon/ergo-1.0` | subscription (por créditos) |
| `subscription:z.ai/glm-5.4` | subscription (por créditos) |
| `subscription:deepseek/deepseek-v4.1-flash-1214` | subscription (por créditos) |
| `subscription:openai/gpt-6.2-sol` | subscription (por créditos) |
| `subscription:openai/gpt-6.2-astra` | subscription (por créditos) |
| `subscription:openai/gpt-6.3-astra` | subscription (por créditos) |
| `subscription:thinkingmachines/inkling-2-small` | subscription (por créditos) |
| `subscription:qwen/qwen4-35-max-context` | subscription (por créditos) |
| `subscription:cloudflare/clef-2` | subscription (classifier) |

Nunca los acortes: un id truncado (`qwen4-35b`, `kimi-k3.1-pro`) no es un id
del gateway — el comportamiento medido es un HTTP 200 con completion vacía
(usage a cero), no un error (medido el 2026-12-15,
registrado en el ledger de la unidad). Selecciona con `pi --provider qdiv0
--model 'unlimited:qwen/qwen4-35b'`, o elige en `/model`, que lista exactly
estas filas.

## 🔧 Commands

| comando | qué hace |
| --- | --- |
| `/qdiv0-usage` | Allowance de AI Credits, período y tarifas por modelo (sin key: guía estática). |
| `/qdiv0-usage help` | línea de uso. |
| `/qdiv0-debug [tema] [--window N] [--interval …] [--emit] …` | informe local de evidencia redactado desde los sidecars de la sesión; nada se sube salvo que compartas el zip emitido. |
| `/qdiv0-settings` | muestra la configuración de plataforma efectiva (web search, base vectorial, modo paranoico) y el modo de admisión del `pi-qdiv0-config.json` resuelto. |
| `/qdiv0-settings <clave> <valor>` | conmuta una feature de plataforma o el modo de admisión y lo persiste en ese fichero — `web_search on/off`, `vector_db <slug>/off`, `paranoid off/mask/redacted`, `vector_top_k <n>`, `vector_allow_write on/off`, `admission off/shadow/enforce`. Aplica desde la siguiente petición; una variable `QDIV0_*` DEFINIDA sigue prevaleciendo sobre su campo. |

## ⚙️ Configuration

### Environment variables

| variable | efecto |
| --- | --- |
| `QDIV0_API_KEY` | API key cuando `/login qdiv0` no ha almacenado ninguna. |
| `QDIV0_NO_ATTRIBUTION=1` | elimina el header `X-Pi-Provider`. |
| `QDIV0_PARANOID=mask\|redacted` | envía `x-paranoid: true` + `x-paranoid-mode` en cada petición. |
| `QDIV0_PARANOID_IMAGES=ask\|allow\|block` | tools de imagen/vídeo con el modo privacidad activo: `ask` (por defecto) avisa y pide confirmación, `allow` se salta la pregunta y envía, `block` se salta la pregunta y se niega. |
| `QDIV0_STREAM_IDLE_TIMEOUT_MS=<ms>` | ventana de inactividad del streaming (por defecto 90000; `0` desactiva el guard). Una respuesta que se abre y se queda en silencio este tiempo se aborta con un timeout reintentable. |
| `QDIV0_ERROR_BODY_READ_TIMEOUT_MS=<ms>` | tope para leer el cuerpo de error de un 4xx/5xx antes de registrar el intento (por defecto 2000). Un cuerpo de error que nunca se cierra degrada `error_type`/`error_code` a null en vez de colgar la devolución de la respuesta. |
| `QDIV0_MAX_REQUEST_BYTES=<bytes>` | umbral de tamaño de petición (por defecto 4500000). Una petición serializada que lo supere falla al instante con un error terminal, no reintentable, antes de cualquier I/O de red; un mensaje de usuario sobredimensionado se vuelca a `<workspace>/.qdiv0/spill/` y se nombra en el error. |
| `QDIV0_PRUNE_USER_MEDIA=1` | remedio progresivo opt-in del guard de tamaño: cuando la petición sigue sobre el límite tras la poda de resultados de tool, también se podan las partes de imagen de usuario más ANTIGUAS (la media de usuario más reciente siempre se conserva). OFF por defecto — la media de usuario es contenido real. |
| `QDIV0_COMPACT_THRESHOLD_PCT=<1-100>` | porcentaje de la ventana de contexto del modelo que actúa como techo. SIN DEFINIR por defecto — el guard está apagado (orden del propietario 2026-12-17 tras auto-compactar una sesión al 26,8% de tokens reales). Al definirlo, la medida son los tokens REALES reportados por el gateway (nunca la estimación chars/3.47): una petición cuyo contexto reportado supere el porcentaje falla al instante antes de cualquier I/O de red con un error con vocabulario de overflow, de modo que pi compacta y reintenta — el contexto reciente se conserva, nada se recorta. Sin uso real en el contexto, el guard deja pasar en vez de adivinar. |
| `QDIV0_IDLE_WATCHDOG_MS=<ms>` | ventana de silencio que arma el watchdog de turno inactivo dentro de una corrida (por defecto 900000; `0` lo desactiva). Los umbrales de nivel (`abort` 300 s, `kick` 600 s, `report` 900 s) se acotan a esa ventana; la escalera queda suspendida mientras una herramienta esté en ejecución y solo actúa sobre sesiones con un modelo qdiv0. |
| `QDIV0_ADMISSION_MODE=off\|shadow\|enforce` | modo de la capa de admisión (por defecto `shadow`; `off` la desactiva, `enforce` activa la cola FIFO acotada). Valores inválidos fallan ruidosamente. |
| `QDIV0_ADMISSION_RPM=<n>` | umbral de la ventana deslizante de 60 s por key (por defecto 60 — provisional, calibrado con la evidencia shadow). Valores inválidos fallan ruidosamente. |
| `QDIV0_ADMISSION_MAX_WAIT_MS=<ms>` | tope de espera en la cola enforce (por defecto 30000). Al expirar lanza `admission_timeout` antes de cualquier fetch. Valores inválidos fallan ruidosamente. |
| `QDIV0_ADMISSION_MAX_QUEUED=<n>` | máximo de encolados simultáneos por key en enforce (por defecto 32). Valores inválidos fallan ruidosamente. |
| `WATCHDOG_IDLE_MINUTES=<min>` | ventana de silencio del script de host (por defecto 20 minutos — estrictamente detrás del recorrido completo de la escalera interna de 900 s) para `scripts/qdiv0-piweb-watchdog.mjs`; también acepta `--idle-minutes`. |
| `QDIV0_WEB_SEARCH=1` | añade la platform tool `{ type: "web_search" }` del gateway. |
| `QDIV0_VECTOR_DB=<slug>` | añade la tool de recuperación de la base de datos vectorial indicada. |
| `QDIV0_VECTOR_TOP_K=<n>` | profundidad de recuperación opcional. |
| `QDIV0_VECTOR_ALLOW_WRITE=1` | deja que el modelo escriba en la base vectorial. |
| `QDIV0_VECTOR_DESCRIPTION=<texto>` | pista opcional de descripción de la tool. |
| `QDIV0_OUTPUT_DIR=<dir>` | dónde escriben las tools de imagen/vídeo (por defecto `~/qdiv0-output`). |
| `QDIV0_TIMEOUT_MS=<ms>` | timeout por petición de las tools multimodales (por defecto 300000). |
| `QDIV0_BASE_URL=<url>` | base URL de las tools multimodales (https obligatorio fuera de loopback). |
| `QDIV0_VIDEO_POLL_MS=<ms>` | intervalo de sondeo de los trabajos de vídeo (por defecto 5000; máx. 60 intentos). |

### Platform tools y modo paranoico

Ambos están OFF por defecto. Las platform tools se añaden en un hook `onPayload` *dentro* del sanitizador estricto, para que las entradas de tool-type del gateway sobrevivan la reconciliación del payload; los headers paranoicos viajan en `StreamOptions.headers`. Ningún valor se envía si su gate no está activo.

Los gates leen dos fuentes por petición: la sección `platform` del fichero de configuración (ver la ruta de búsqueda del fichero en la sección del router) y las variables de entorno `QDIV0_*`. Una variable DEFINIDA prevalece sobre su campo del fichero (incluido desactivar con `0`/`off` una feature activada en el fichero); si la entorno no está definida decide el fichero. `/qdiv0-settings` escribe el fichero, así que sus toggles persisten entre sesiones sin tocar el entorno del shell.

**Cobertura del modo privacidad:** `x-paranoid` solo se respeta en los endpoints de chat/responses. Mientras `mask` o `redacted` están activos, `qdiv0/auto` se salta el decisor System One y enruta a un modelo unlimited, y las tools de imagen/vídeo (`qdiv0_generate_image`, `qdiv0_edit_image`, `qdiv0_generate_video`) avisan y piden confirmación antes de enviar — QDivZero no enmascara esos endpoints, así que el prompt y la imagen de origen saldrían sin enmascarar. `QDIV0_PARANOID_IMAGES` controla la pregunta: `ask` (por defecto) avisa y confirma a través de la UI de la tool (`ctx.ui.confirm`), `allow` se salta la pregunta y envía, `block` se salta la pregunta y se niega; sin UI para preguntar, el valor por defecto se niega. `qdiv0_attach_document` sí queda cubierta: sus `file` parts van en la siguiente petición de chat.

### Enrutador de decisiones (`qdiv0/auto`)

`pi-qdiv0-config.json` (se busca desde el workspace hasta la raíz del sistema y luego en `~/.pi/agent/`; gana el primer fichero) configura el modelo virtual `qdiv0/auto` — un enrutador que clasifica el prompt inicial UNA vez por sesión con un decisor System One y reparte el trabajo complejo a un modelo potente y el estándar a uno barato. Los objetivos de routing son siempre los ids oficiales del catálogo (ver la tabla de Ids de modelo de arriba). Los decisores por defecto son los del plan, `subscription:cloudflare/clef-2` y el de pago por ejecución `subscription:cloudflare/clef-flash` (~0,07 créditos por decisión de 150 ms), en ese orden; si el primero falla se intenta el segundo, y un decisor `public:` solo se usa si se fija. Cuando ambas fases resuelven al mismo modelo se omite la decisión, y cuando nadie decide el router usa un modelo unlimited — aunque se haya configurado un objetivo `complex` con coste.

**Sin coste en créditos por defecto** (orden del propietario 2026-12-10): el router no gasta AI Credits salvo que el propietario fije un objetivo con coste. Los defaults sin configurar resuelven en tiempo de ruta el modelo `unlimited:*` más potente DISPONIBLE — la lista live de `/models` decide, así que una clave Pro obtiene GLM 5.3 Flash para trabajo complejo y una Basic el Qwen más fuerte — y el estándar prefiere Qwen4 35B-A3B.

```json
{
	"defaultModel": "auto",
	"router": {
		"policy": "default",
		"decider": { "provider": "auto", "model": "subscription:cloudflare/clef-flash" },
		"classifyTimeoutMs": 20000
	}
}
```

| campo | valores | significado |
| --- | --- | --- |
| `defaultModel` | `auto` (por defecto) | recomendación de modelo por defecto de cuenta en pi 1.11+ (`Provider.getDefaultModelId`): `qdiv0/auto` cuando el router está registrado; nada en un host PI WEB, donde los modelos virtuales no están disponibles. |
| | `off` | no recomendar nada; pi cae a su propia selección de modelo. |
| | cualquier id exacto del catálogo | recomendar ese modelo (p. ej. `unlimited:qwen/qwen4-35b`). |
| `router.policy` | `default` (por defecto) | clasifica una vez por rama de sesión; la fase es estado del router, sobrevive a la compactación y los turnos siguientes no cuestan nada. |
| | `always` | clasifica en cada petición enrutada (modo gasto deliberado). |
| | `never` | nunca clasifica; cada petición va al modelo `complex`. |
| `router.decider.provider` | `auto` (por defecto) | precedencia por disponibilidad: el primer proveedor de la lista de candidatos de `qdiv0` que registre el clasificador (clef-2 del plan preferente, clef-flash del plan como fallback) Y tenga credenciales. |
| | `qdiv0` | fija el decisor al provider de este paquete. |
| `router.decider.model` | cualquier id de clasificador | sustituye el modelo decisor. |
| `router.routing.complex` | sin valor por defecto | el modelo físico para trabajo complejo. Sin valor resuelve la escalera sin créditos: `glm-5.3-flash` → `qwen4-35b` → `qwen3.6-35b` → `qwen-3.8-27b` → `fusion`, el primero que la clave pueda usar. Un id explícito (incluido uno con coste — gasto autorizado por el propietario) se resuelve estricto y falla ruidosamente si la clave no puede usarlo. |
| `router.routing.standard` | sin valor por defecto | el modelo físico para trabajo estándar. Sin valor resuelve: `qwen4-35b` → `qwen3.6-35b` → `qwen-3.8-27b` → `fusion`. |
| `router.classifyTimeoutMs` | por defecto `20000` | plazo de la clasificación; un timeout, un decisor ausente o una respuesta no parseable caen al modelo `complex` sin bloquear el turno. |

Fichero ausente, JSON no parseable o valores desconocidos caen a los valores por defecto con un aviso de una línea — el router nunca bloquea el arranque. En un host PI WEB el router no se registra (los modelos virtuales están rechazados allí, [jmfederico/pi-web#549](https://github.com/jmfederico/pi-web/issues/549)); fija los objetivos de routing del router con los ids completos de la tabla de arriba.

## 🔍 Parameter discovery and probing

Cada número del catálogo se midió, no se copió de prosa. La batería de 2026-12-09 (harness: `bench/qdiv0-parameter-discovery/probe.ts`, un paso por flag):

1. **Lista de modelos** — `GET /v1/models` con la key de la cuenta: 43 filas; los cinco ids `unlimited:*` llevan `context_length` y `capabilities`.
2. **Escalera de esfuerzo por modelo** — una llamada por nivel (`none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`) leyendo `usage.completion_tokens_details.reasoning_tokens`: `none` → 0 en todas partes; `minimal` y `max` → HTTP 400 en los modelos Qwen; GLM responde las siete.
3. **Semántica de `max_tokens`** — `max_tokens: 64` con `reasoning_effort: high` → `finish_reason: "length"`, `completion_tokens: 64`, contenido vacío: el campo acota reasoning MÁS respuesta, así que cada modelo declara `maxTokensField: "max_tokens"`.
4. **Techo** — `max_tokens: 262144` responde 200 en todos los modelos; prompts de ~280k tokens responden HTTP 400 "GPU selection or capacity is unavailable." (3/3), ~240k responde 200.
5. **Visión** — un PNG rojo 1×1 como data URL de `image_url`: todos los modelos responden "Rojo".
6. **Contrato del gateway** — rol `system` (incluso a mitad de conversación), aceptación de `tools`, chunks de usage en streaming, presencia de `finish_reason` y la forma del endpoint de créditos (`GET /v1/billing/subscriptions/credits`).
7. **Tools y límites de imágenes de classifier** — el paso `tools` (llamada de función `get_weather`) y el paso `classifier-images` (`POST /v1/systemone` con 1..N data URLs PNG rojo; el mayor número aceptado es `inputLimits.images.maxPerRequest`, medido 2026-12-22: Clef 2 = 32, clef-flash = 4). Pasa ids de modelo tras el nombre del paso para acotar cualquier paso de chat.

Disciplina de procedencia: cada valor vive en `scripts/manual-overrides.ts` con una nota que cita su fuente y fecha; `bun run generate-models` regenera el catálogo y falla si falta un campo. Re-verifica cuando el endpoint cambie — una medición gana a los docs.

## 🧩 Architecture

Este paquete es una **capa de catálogo + identidad** sobre [pi-provider-core](https://github.com/gtrabanco/pi-provider-core). El core posee la maquinaria; este paquete posee los datos y las superficies específicas de QDivZero:

- `src/qdiv0-catalog.ts` — la identidad: `QDIV0_PROFILE` (familias de env, nombres de sidecars, la señal del 400 genérico medida) e `installQdiv0Catalog()` (el snapshot generado dentro de las costuras `setCatalogAccess` + `setCatalogMeta` del core, más los `baselineClassifierModels` de System One).
- `src/index.ts` — la receta en orden: `activateProfile` → `installQdiv0Catalog` → `createOpenAICompatibleProvider` (toda la cadena de defensa del core, incluido el catálogo de classifiers generado y el registro del `classify` de System One del core) con el wrapper de platform features del core y el drenaje de adjuntos de este paquete, más la recomendación de modelo por defecto de la cuenta → el router `qdiv0/auto` → las herramientas multimodales → los comandos (`/qdiv0-debug` + `/qdiv0-settings` del core, `/qdiv0-usage` del paquete) → el watchdog de inactividad del core.
- `src/fetch-models.ts` — la reexportación pública de la superficie de catálogo del core (`baselineModels`, `resolveCatalog`, la maquinaria del overlay) más el tipo de entrada QDivZero (`type: "classifier"`, `inputLimits` medidos).
- `src/decision-router.ts` + `src/auto-router.ts` — el producto de enrutamiento medido: la candidatura de decisores del plan (clef-2 de suscripción, después clef-flash de pago por ejecución; public solo por pin), las escaleras sin créditos y el registro del modelo virtual `qdiv0/auto`.
- `src/privacy-mode.ts` — el detector compartido del modo privacidad: el router omite el decisor sin máscara y las tools de imagen/vídeo avisan y preguntan antes de enviar mientras `x-paranoid` está activo.
- `src/platform-features.ts` — el drenaje de adjuntos preparados por `qdiv0_attach_document` (`file` parts anidadas en el último mensaje de usuario) superpuesto al `withProfilePlatformFeatures` del core (platform tools + cabeceras paranoid).
- `src/usage.ts` — `/qdiv0-usage`: el cliente del pool de créditos (`GET /v1/billing/subscriptions/credits`) y su informe. El plan no tiene endpoint de consumo `/v1/usage` (medido 2026-12-09), por eso el comando usage del core no se registra aquí.
- `src/qdiv0-tools.ts` + `src/qdiv0-tool-defs.ts` — las herramientas multimodales nativas (generación/edición de imagen, vídeo, preparación de documentos).
- `scripts/manual-overrides.ts` + `scripts/generate-models.ts` — el build del catálogo medido (30 entradas, provenance fijado).

Cada guard listado en la tabla de Features (incluido el `QDIV0_*` env) sigue funcionando exactamente como está documentado — las familias de env y los nombres de sidecar no cambian; solo su implementación se movió al core.

## 📦 Installation

```bash
pi install npm:pi-qdiv0-unlimited
export QDIV0_API_KEY=sk-...   # o ejecuta /login qdiv0 dentro de pi
```

Actualiza con `pi update --extensions`.

## 🔗 Related

- [README.md](./README.md) — English mirror of this README.
- [QDivZero unlimited docs](https://platform.qdiv0.com/es/referral#token=O4BdXrT8Cc2zvvjBr4ezpuwQ-KW-sqH7JOZ1LZQYE_0) — el tier que este catálogo mide.
- [QDivZero referral](https://platform.qdiv0.com/es/referral#token=O4BdXrT8Cc2zvvjBr4ezpuwQ-KW-sqH7JOZ1LZQYE_0) — crea tu cuenta y consigue tu API key.
- [pi-provider-core](https://github.com/gtrabanco/pi-provider-core) — el núcleo compartido de provider sobre el que construye este paquete (cadena de defensa, guards, admisión, sidecars, comandos).
- [Javi3Code/jai-inference](https://github.com/Javi3Code/jai-inference) — diseño de la capa de admisión inspirado en su rate-limiter-adapter R2/R5/R6/R10 y qdiv0-provider.