# Arquitectura

## 01 Visión general
Cliente (WhatsApp / Instagram / Messenger / chat web) → webhooks de Meta y `/api/panel/rodi/mensaje` → bot (Claude) → base (Supabase) → panel `/panel` (Next.js).

## 02 Stack
| Área | Herramienta | Costo |
|---|---|---|
| Frontend y servidor | Next.js 16, React 19, TypeScript | gratis |
| Íconos del panel | Phosphor Icons a dos tonos (`@phosphor-icons/react`, MIT) — diseño propio 26/12/2026 | gratis |
| Base de datos y login | Supabase (Postgres con seguridad por fila, Auth, pg_cron, pg_net) | plan gratis; USD 25/mes con varios clientes |
| IA | Claude Haiku 5.5 (Anthropic), respaldo OpenRouter | por uso, con tope en la consola |
| Canales | API de Meta (WhatsApp Cloud, Instagram, Messenger) | Instagram y Messenger gratis; WhatsApp: 1.000 respuestas por número por mes gratis (desde el 1/10/2026), después y plantillas ~USD 0,03; lo paga cada empresa con su tarjeta en Meta |
| Fotos y audios | Cloudflare R2 | gratis hasta 10 GB |
| Hosting | Cloudflare (Workers con OpenNext) — decidido 18/11/2026 | plan gratis / USD 5 |
| Avisos push | Web Push (VAPID) | gratis |
| Inflación para alquileres | Serie del IPC del INDEC en datos.gob.ar (sin clave), con tabla de respaldo en `lib/alquileres/ipc.ts` | gratis |
| Pruebas | vitest | gratis |

## 03 Estructura de carpetas
- `app/panel/` pantallas del panel (leads, canales, propiedades, visitas, configuración).
- `app/api/panel/webhooks/` entrada de mensajes de Meta (`meta/` = dirección única de la app de la plataforma, reparte por cuenta); `app/api/panel/{whatsapp,messenger}/alta` + `components/panel/ConectarConMeta.tsx` = alta con un botón (`lib/meta/plataforma.ts`, `lib/meta/altaMeta.ts`); `app/api/panel/rodi/` chat web; `app/api/panel/equipo/` altas.
- `app/api/cron/panel/` tareas automáticas (8), las dispara pg_cron (`programar_tareas`).
- `app/chat/[empresa]/` chat para enmarcar en la web de cada inmobiliaria (`public/chat-web.js`).
- `app/superadmin/` alta de inmobiliarias. `app/demo/` demo pública.
- `lib/ai/` bot (prompt, reglas, propiedades). `lib/empresa/` multiempresa. `lib/visitas/`, `lib/propiedades/`, `lib/panel/` reglas puras con test.
- `migraciones/` SQL en orden (001 a 010).

## 04 Flujo de datos
1. El cliente escribe por un canal; Meta llama al webhook con el token de la empresa.
2. El servidor fija la empresa (`dentroDeEmpresa`), guarda el mensaje y llama al bot con la cartera, las oficinas y la memoria de esa empresa.
3. El bot contesta en JSON (respuesta, calificación, datos, visita, propiedad); se guarda todo y, si deriva, se asigna asesor por ronda y se agenda la visita.
4. El asesor ve el lead y la visita en el panel en tiempo real.

## 05 Crecimiento
- Un módulo por vez (`docs/plan-modulos.md`), cada tabla con `empresa_id` y su test de aislamiento.
- Variables de entorno: `.env.example`.
