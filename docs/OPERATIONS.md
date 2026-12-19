# Operación

Cómo se mantienen al día los datos actuales y cómo se despliega el sitio
(`https://datos.tn242.com/`). Costo mensual requerido: $0 (planes gratuitos de
Cloudflare y GitHub).

## Datos actuales: el reloj, el trabajo y el almacén

```
Cloudflare Cron (Worker datos-scheduler)
  → GitHub workflow_dispatch de «Live data → KV»
  → actualizar, normalizar y validar con los scripts del repositorio
  → Workers KV (datos-live)
  → rutas /live/*.json del sitio
```

- **El reloj** es el Worker `datos-scheduler` (`infra/datos-scheduler/`). Solo pide a
  GitHub que corra «Live data → KV»: cada 15 minutos (alertas del NWS, sismos del
  USGS y costa de NOAA CO-OPS) y en el minuto 7 de cada hora (solo el agua del USGS: las alertas y los sismos
  se refrescaron 7 minutos antes). No tiene rutas,
  `workers.dev` está apagado y no lee ni escribe datos. El cron de GitHub no se usa:
  en una prueba de unas 45 horas, un cron de cada hora corrió solo 7 veces.
- **El trabajo** es el flujo «Live data → KV» (`live-kv.yml`). Sin `npm ci`, sin
  compilar y sin desplegar. Publica una fuente solo si la copia se obtuvo en esa
  corrida, pasa los validadores de siempre y las comprobaciones de lectura del sitio,
  y es más nueva que la que guarda KV. El agua (copia y series) va en un solo valor.
- **El almacén** es Workers KV (`live:nws`, `live:earthquakes`, `live:water`,
  `live:coast`, y
  `status:<fuente>` con el estado de la fuente). El sitio sirve el valor de KV si es
  válido y más nuevo que la copia incluida en el sitio; si no, la copia incluida.
  `status:<fuente>` se escribe en cada falla y en cada cambio de estado, no en cada
  éxito repetido (KV gratis permite 1.000 escrituras al día): `since` dice desde cuándo
  dura el estado; en una falla, `lastAttemptAt` y `lastSuccess` (la copia que KV sigue
  sirviendo). Cada intento queda en el registro de la corrida en GitHub.

**Falla cerrado.** Si una fuente no se actualiza o no valida, o KV falla, no se
escribe nada para esa fuente: el dato bueno sigue en KV y el sitio dice qué tan viejo
es. GitHub avisa por correo cuando el flujo falla. Además, un vigilante diario
(`watchdog.yml`) lee `/live/status.json` y falla si alguna fuente pasa su límite de
«desactualizado».

Para refrescar a mano: Actions → «Live data → KV» → Run workflow (`target`:
`production`; `sources`: `all` para las cuatro fuentes, o una de ellas).

## Flujos de GitHub Actions

| Flujo | Cuándo | Qué hace | Aprobación |
| --- | --- | --- | --- |
| `CI` (`ci.yml`) | Cada pull request y push a `main` | `npm run check`, compilación de Cloudflare y su revisión | No |
| `Live data → KV` (`live-kv.yml`) | Por `datos-scheduler` y a mano | Datos actuales → KV, sin desplegar | No |
| `Deploy application` (`deploy.yml`) | A mano | Compila y despliega el Worker del sitio | Sí (entorno `preview`) |
| `Slow data (review branch)` (`slow.yml`) | A mano | BLS, FEMA y/o USAspending → rama `data/slow-<corrida>` para revisar | Sí (entorno `slow-data`) |
| `Watchdog` (`watchdog.yml`) | Una vez al día (13:17 UTC) y a mano | Lee `/live/status.json`; falla si hay datos desactualizados | No |

Lo que despliega o sube ramas necesita aprobación, así que el token del reloj (que
puede disparar flujos) no puede desplegar por su cuenta.

## Censo y TIGER/Line (a mano, una vez al año)

No se automatizan. El Censo publica el ACS de 5 años cada diciembre; TIGER/Line, una
edición al año.

1. En una rama nueva, cambiar la edición en `scripts/census/releases.ts` o en
   `scripts/geo/source.ts`.
2. `npm run data:census:update` o `npm run data:geo:update` (solo
   `www2.census.gov`).
3. `npm run data:census:generate -- --allow-changes` o
   `npm run data:geo:generate -- --allow-changes`, y revisar el cambio.
4. `npm run data:registry:generate` y `npm run check`.
5. Pull request; `CI` tiene que pasar.

## Cloudflare

- Worker `datos-de-puerto-rico` en `datos.tn242.com`, desplegado por «Deploy
  application» desde la salida de `npm run build:cloudflare`. Fecha de
  compatibilidad fija `2026-10-08`; la revisa `npm run check:cloudflare`, que también
  exige el KV `LIVE_DATA` y ningún Cron Trigger en este Worker.
- El Worker del sitio solo responde en `datos.tn242.com`: `workers_dev` y
  `preview_urls` están apagados en `vite.config.ts` (y `check:cloudflare` lo exige).
- Worker `datos-scheduler`: dos Cron Triggers, sin rutas ni `workers.dev`.
- Las rutas `/live/*` se guardan 60 segundos en la caché de Cloudflare (Cache API).
  Cloudflare le pone a lo que sale de esa caché el «Browser Cache TTL» de la zona
  (4 horas por omisión); el Worker vuelve a poner `max-age=60` en cada respuesta, para
  que el navegador no guarde datos actuales por horas.
- HSTS: `max-age=86400`, solo este dominio (sin `includeSubDomains`) y sin `preload`.
  Lo envía el Worker, así que `tn242.com` y `www` no cambian. Para subirlo: una
  semana (`604800`), luego seis meses (`15552000`), cada paso tras confirmar que todo
  sigue en HTTPS.
- La imagen para compartir (`public/og.png`, 1200×630) son los contornos de los 78
  municipios de `data/generated/municipios.geometry.json` y el nombre del sitio, sin
  cifras; sirve igual en español y en inglés.
- Sin analíticas: una regla de configuración de la zona apaga RUM para
  `datos.tn242.com`.

## Secretos (solo nombres)

| Nombre | Dónde | Para qué |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Entorno `preview` | Desplegar el Worker del sitio (*Workers Scripts: Edit*) |
| `CLOUDFLARE_KV_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Entorno `live-data` | Escribir en KV (*Workers KV Storage: Edit*) |
| `GITHUB_DISPATCH_TOKEN` | Secreto del Worker `datos-scheduler` | Disparar «Live data → KV» (token de GitHub de grano fino, solo este repositorio, *Actions: Read and write*) |
| `BLS_API_KEY` (opcional) | Repositorio | Clave gratuita de BLS para la API v2 |

Los entornos solo aceptan corridas desde `main`. Rotación del token del reloj: crear
uno nuevo, en `infra/datos-scheduler/` correr
`npx wrangler secret put GITHUB_DISPATCH_TOKEN --config ./wrangler.jsonc`, confirmar la
siguiente corrida y revocar el anterior. El `--config` es necesario: sin él, Wrangler
encuentra la configuración generada del sitio en `.wrangler/` de la raíz.
