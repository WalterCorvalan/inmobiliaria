# Pasada 2: empresa en cada dato y seguridad (2/11/2026)

## Hecho y probado

Cinco migraciones en `migraciones/`, con vuelta atrás, que pasan el chequeo del CI (`scripts/check-migraciones.mjs`):

| Archivo | Qué hace |
|---|---|
| `sql_001_empresas.sql` | `empresas`, `superadmins`, `soporte_accesos` |
| `sql_002_equipo_y_base.sql` | oficinas, perfiles, configuración de la empresa, alertas, clientes, ayudantes de seguridad (`mi_empresa_id()`, `soy_dueno()`, ...) |
| `sql_003_canales.sql` | configuración de WhatsApp / Instagram / Messenger (con secreto de la app cifrado por empresa), contactos, charlas y mensajes de los 4 canales |
| `sql_004_leads.sql` | leads manuales, eventos, tareas y visitas |
| `sql_005_reparto_y_avisos.sql` | ronda de leads, avisos al equipo, cierre de leads; todo dentro de la empresa del lead |

El test `migraciones/tests/aislamiento.test.ts` levanta una base Postgres en memoria, aplica las 5 migraciones y prueba con dos empresas (23 pruebas). Se comprobó que detecta una fuga: al aflojar a propósito una política, fallan 5 pruebas.

Reglas de seguridad que quedaron:
- Toda tabla con `empresa_id` tiene seguridad por fila y una política que mira la empresa. Una tabla nueva sin eso hace fallar el test.
- Una empresa suspendida deja de ver todo.
- Nadie se cambia de empresa, ni siquiera el dueño. Los roles solo los cambia el dueño. Solo existen `admin`, `encargado` y `ventas`.
- Las credenciales de los canales las ve y escribe solo el dueño de la empresa.
- La empresa de un mensaje, evento o tarea se copia de su charla; si se manda otra, se rechaza.
- Los tres verify tokens de webhook son únicos en toda la plataforma: así el webhook sabe de qué empresa es cada mensaje.
- El cliente ofensivo no avisa a nadie.
- `empresas` solo se lee la propia; `superadmins` y `soporte_accesos` solo las toca el servidor.

## Para correrlo en Supabase (lo hacés vos, en este orden)

1. `migraciones/sql_schema_migraciones.sql`
2. `sql_001` a `sql_005`, en orden.
3. Primera empresa y primer dueño (reemplazar los valores):

```sql
-- 1) En Supabase → Authentication → Users: crear el usuario del dueño (mail y contraseña) y copiar su id.
-- 2) Correr esto con ese id:
insert into empresas (nombre, slug) values ('Nombre de la inmobiliaria', 'nombre-corto') returning id;
insert into perfiles (id, empresa_id, nombre, roles)
values ('<id del usuario>', '<id de la empresa>', 'Nombre del dueño', '{admin}');
```

Al crear la empresa se crean solas su configuración y los tres verify tokens.

## Pasada 2b: el código ya usa el esquema nuevo (2/11/2026)

Todo lo que el servidor hace con la base pasa por `lib/empresa/db.ts`:
- `dentroDeEmpresa(id, fn)` fija la empresa del pedido (cada pedido la suya, aunque corran a la vez).
- `supabaseEmpresa` es el cliente de servicio atado a esa empresa: cada consulta a una tabla de empresa lleva sola el filtro `empresa_id`, y cada alta lleva el `empresa_id`. Sin empresa fijada, falla en vez de leer todo.
- Las funciones de la base que reciben empresa la reciben siempre la del pedido.

Qué cambió:
1. **Webhooks de WhatsApp, Instagram y Messenger**: la empresa sale del verify token de la dirección; la firma de Meta se comprueba con el secreto de ESA empresa (cifrado en su configuración). Una empresa suspendida no recibe mensajes.
2. **Chat de la web**: el pedido lleva el identificador público (slug) de la empresa (`FloatingChatbot` recibe `empresa` o toma `NEXT_PUBLIC_EMPRESA_SLUG`).
3. **15 rutas del panel** (configuración, envío, plantillas, estado, registro del número, importar, etc.) corren con la empresa de quien las llama; sin sesión o con la empresa suspendida responden 401.
4. **Credenciales de Meta por empresa**: las pantallas de WhatsApp, Instagram y Messenger piden y guardan cifrados el secreto de la app (Instagram: ID y secreto de la app de Instagram, más el de Meta opcional). El ID de la app de Instagram ya no está escrito en el código; el botón "Conectar con Instagram" usa el de la empresa. Migración `sql_006`.
5. **Las 7 tareas automáticas** recorren las empresas activas, cada una con su horario y su zona horaria. El mensaje de la mañana sale a las 9 de la zona de cada empresa (la tarea corre cada hora).
6. **Gasto de IA** y **registro de errores** se anotan con la empresa.
7. **Límite de pedidos por IP** (`rate_limit_check`) y **motivos de cierre iniciales** por empresa: migración `sql_007`.
8. **Programación de las tareas**: migración `sql_008` deja la función `programar_tareas(url, clave)`; hay que llamarla una vez (ver el encabezado del archivo).
9. **Reservas, operaciones cerradas y finanzas** (26/11/2026): migración `sql_011_reservas_operaciones_finanzas.sql` (tablas `reservas`, `operaciones` y `movimientos`, con seguridad por fila y prueba de aislamiento). Falta correrla en Supabase.

Pruebas:
- `migraciones/tests/aislamiento.test.ts`: 26 pruebas con dos empresas sobre Postgres en memoria (incluye que la lista de tablas de `lib/empresa/db.ts` coincida con la base).
- `lib/empresa/db.test.ts`: el cliente atado a la empresa (filtros, altas, no se puede pisar la empresa, pedidos simultáneos no se mezclan).
- `lib/empresa/guardia.test.ts`: falla si alguien usa la clave de servicio fuera de `lib/empresa`, crea su propio cliente, lee `id = true`, agrega una ruta de la API sin empresa o una tarea automática que no recorra las empresas.

Correr en Supabase, en orden: `sql_schema_migraciones`, `sql_001` a `sql_007`, y después `sql_008` si se quieren las tareas programadas (requiere pg_cron y pg_net).

## Lo que sigue pendiente

1. ~~**Catálogo en los chats**~~ **Hecho (2/11/2026).** Ya no queda ninguna consulta a tablas que la base nueva no tenga (se comparó cada `.from("…")` del código contra las migraciones). Se sacó: vehículos, pedidos, consignaciones, ventas, test drives, señas, presupuestos, peritajes, tasaciones, mensajes internos y los módulos configurables por sector (ahora lo que ve cada rol sale de `lib/panel/permisosModulos.ts`, función pura con test). Sigue sin probarse contra un Supabase real: es lo próximo.
2. **Nunca se corrió contra un Supabase real**: la base se probó en memoria. Tampoco se probó `programar_tareas` (pg_cron no existe en la base en memoria).
3. **Firma de Instagram**: si Meta firma con un secreto distinto al cargado, el webhook rechaza y deja el error en "Errores del sistema". Cargar entonces el otro secreto (hay dos campos).
4. ~~**Datos iniciales**~~ (hecho 18/11/2026, `lib/panel/memoriaInicial.ts`): falta la memoria del bot por empresa (respuestas fijas); las empresas nuevas arrancan con las genéricas de fuera de horario y apertura.
5. ~~**Código para pegar el chat en la web de cada inmobiliaria** (Fase 6)~~ hecho 18/11/2026: `public/chat-web.js` + `/chat/<empresa>`.
6. **Endurecimiento de credenciales**: el dueño puede leer los tokens cifrados desde el navegador; pasarlos a lectura solo del servidor.
7. ~~**Panel superadmin**~~ hecho 18/11/2026 (`/superadmin`): hoy la primera empresa se crea con el SQL de más arriba.

8. **Meta (relevamiento del 6/11/2026, solo lectura):** `receta-agente-meta.md` y `guia-conexion-canales.md` ya tienen el estado real de la app de Pfaffen. Quedan por confirmar en el primer alta real: que una app nueva Publicada y sin App Review reciba mensajes del público; qué requisitos muestra Publicar en una app nueva; la sección de tokens y el webhook de Instagram (no se abrieron); y dos interruptores de Facebook para empresas. Walter decidió no probar con una empresa nueva por ahora.
9. **ID de app de Instagram fijo en el código** y **secreto de la app de Meta como variable única**: siguen siendo lo que impide conectar una segunda empresa (pasan a ser por empresa en la pasada 3).

Regla firme: no conectar ninguna inmobiliaria real hasta resolver el punto 1 y probar contra un Supabase real.

### Demo (16/11/2026)

- La demo usa la misma `ANTHROPIC_API_KEY` del bot (un solo espacio de Anthropic, Walter 16/11/2026).
- Probar 20 charlas típicas en `/demo` y medir el costo por charla.
- Ver `demo-simulador.md`.
- Seguridad (23/11/2026): el historial de la demo tiene tope de 20.000 caracteres en total. Falta: el contador de gasto
  del mes vive en memoria de cada copia del Worker (en Cloudflare se reinicia seguido); el tope real es el límite de gasto
  del espacio de Anthropic, que Walter tiene que tener puesto. Para un contador fijo, pasarlo a una tabla o a D1.

### Modo demo del panel (23/11/2026)

- `lib/demo/`: base de mentira con datos de ejemplo; se prende sola mientras no haya Supabase. Las rutas `/api/panel/*` responden de mentira (no hablan con Meta).
- Al conectar Supabase de verdad, la demo pública del panel deja de existir en ese mismo sitio: si se quiere mantener, publicar un segundo Worker sin las variables de Supabase (o con `NEXT_PUBLIC_MODO_DEMO=1`).

### Crédito hipotecario (29/11/2026), lo que falta para la fase 2
- Correr `migraciones/sql_012_consultas_credito.sql` antes de usar `/panel/credito` con base real.
- Probar la consulta real al BCRA (`app/api/panel/credito/bcra`, `lib/credito/bcra.ts`) desde Cloudflare: es pública y sin clave, pero desde este entorno no se pudo llamar.
- Tasas, dólar y UVA son de ejemplo (`lib/credito/bancos.ts`): pantalla para que cada inmobiliaria edite sus bancos y traer dólar y UVA del día de la API del BCRA.
- Que el bot pregunte "¿vas con crédito?" y mande el lead a esta pantalla.
10. **Propiedades (5/12/2026):** antes de subir el código, correr `migraciones/sql_013_propiedades_temporario_y_fotos.sql`. Para subir fotos hacen falta las variables `R2_*` y una regla CORS en el bucket que permita `PUT` desde el dominio del panel; sin eso, el panel avisa y se puede pegar la dirección de la foto.

## 22/12/2026 · Extras de la ficha
- Falta correr sql_019_ficha_plata_precios_avisos.sql en el esquema `inmobiliaria` (AppsYa) antes de publicar (y sql_018 si todavía no se corrió).
- Vistas y consultas de cada portal se cargan a mano en la ficha.
