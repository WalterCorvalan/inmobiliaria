# LEEME PRIMERO (manual del proyecto)

Si abrís este proyecto desde un chat nuevo, **leé este archivo entero antes de tocar nada**. Resume la idea, lo que se decidió, cómo está construido, en qué estado está y cómo seguir. Es la puerta de entrada; el detalle está en los demás archivos de `docs/` (mapa al final).

Última actualización: 13/12/2026.

## 1. Quién es Walter y cómo hay que hablarle

- Walter (dueño del proyecto) habla español de Argentina y no es programador.
- Respuestas **cortas, en español simple, sin jerga**. Si hace falta un término técnico, se explica en una línea.
- Cuando algo no se sabe, se dice. No se afirma sin mostrar la prueba (una vez se afirmó que algo no existía y sí existía: quedó registrado).
- **Nunca pedirle contraseñas, tokens ni claves en el chat.** Solo decirle el nombre de la clave y dónde se saca.
- **No hacer nada en Google, Meta ni MercadoLibre sin su OK en el momento.**
- El repositorio de Pfaffen (`WalterCorvalan/pfaffenauto-web`, commit `186a821`) es **solo de lectura**: se copia código de ahí, nunca se toca.

## 2. La idea general

Walter tiene un CRM propio para una concesionaria (Pfaffen). Quiere **venderlo como servicio a otras empresas** de ventas, empezando por **inmobiliarias**, sin armar todo de cero: se "corta y pega" lo que ya funciona en Pfaffen y se generaliza.

El producto, tal como lo definió, es una **micro app que centraliza los mensajes de los canales de venta** y los junta en un módulo de **Leads**:

- Canales: **WhatsApp, Instagram, Messenger y el chat de la web**.
- Una bandeja única para todos.
- **Resumen con IA** de cada charla.
- **Reparto de leads entre asesores** (ronda), por **oficina**.
- **Avisos** al equipo y **derivación** del bot a una persona.
- **No se vende como un CRM completo.** Propiedades, visitas, pedidos, tasaciones, ventas, señas, expedientes, finanzas quedan fuera de la primera versión.

Es un **SaaS multiempresa**: cada inmobiliaria usa la app de forma independiente (sus datos, su bot, sus claves, sus usuarios) sin ver nada de las otras. Más adelante habrá un **panel de superadmin** del equipo de la plataforma.

Plan a futuro de Walter: después hacer **otro CRM para una concesionaria, más simple** (canales + leads + stock y poco más). Para eso existe `manual-de-arranque.md`: la receta para que una sesión nueva lo arme de punta a punta.

## 3. Qué se decidió (resumen; la tabla completa con fechas está en `decisiones.md`)

- **Una base de datos compartida**, cada fila con su empresa; la base misma impide cruzar datos.
- **Roles:** dueño, encargado, asesor (por dentro `admin`, `encargado`, `ventas`). Sin director, taller, finanzas ni gestoría.
- **Una persona = una empresa.** Entra con mail y contraseña, mail único en toda la plataforma.
- **Oficinas:** cada empresa puede tener varias; ronda de leads propia por oficina; el encargado ve lo de su oficina.
- **Meta:** una app por empresa, creada en su propia cuenta (sin revisión especial de Meta). Los secretos se guardan **cifrados por empresa**, no en Vercel.
- **Web pública:** en la v1 no hay web nuestra; la inmobiliaria sigue con la suya y le damos el código del chat (que toma su nombre, logo y colores).
- **Asistente del chat web:** se llama "Asistente" por defecto, sin foto ni personaje; por dentro el código sigue diciendo "rodi".
- **Orígenes de cliente (lista cerrada):** Zonaprop, Argenprop, MercadoLibre, Instagram, Facebook, Messenger, WhatsApp, Web, Oficina, Llamada, Otro. No se agrega ni saca ninguno sin que lo pida Walter.
- **Sin reasignación automática por tiempo** en la v1 (en Pfaffen existe una función pero no cubre los chats; Walter puede cambiar esa decisión).
- **Tasaciones y consignaciones:** sin regla especial; siguen la ronda normal.
- **Funciones de autos que NO se copian:** publicar un auto en Instagram, objetivos por vendedor, mensajes automáticos de cumpleaños / fin de pago / renovación, agradecimiento post-venta, encuesta NPS, aviso de documentación.
- **Cuentas nuevas y propias** de Supabase y Vercel, a nombre de Walter, separadas de Pfaffen. Ningún dato ni clave se comparte con Pfaffen.
- **Nombre provisorio:** "Inmobiliaria CRM". **Cobro:** sin definir (la base no tiene límites por plan).
- **Módulos por rol:** no hay "módulos apagados" ni "visibilidad por sector" configurables; dueño, encargado y asesor ven todo lo de la v1.

## 4. Cómo está construido

- **Tecnología:** Next.js 16 + React 19 + TypeScript, Supabase (Postgres, seguridad por fila, login), pruebas con vitest. Next.js 16 trae cambios respecto de lo que muchos modelos conocen: antes de escribir código de Next, leer la guía en `node_modules/next/dist/docs/` si existe.
- **Multiempresa en la base:** toda tabla de empresa lleva `empresa_id` y política de seguridad por fila con funciones `mi_empresa_id()`, `soy_dueno()`, `soy_encargado_o_dueno()`, `soy_superadmin()`. Una empresa suspendida no ve nada. Nadie cambia de empresa.
- **Multiempresa en el servidor:** `lib/empresa/db.ts`. El servidor usa la clave de servicio (salta la seguridad por fila), así que todo pasa por `dentroDeEmpresa(id, fn)` y el cliente `supabaseEmpresa`, que agrega solo el filtro y el `empresa_id` en cada consulta. Sin empresa fijada, falla. La empresa de un webhook sale del **verify token** único de su dirección; la del chat web, de su identificador público (slug).
- **Bot:** prompt neutro (no habla de ningún rubro) armado con el nombre del negocio, su descripción y su memoria (respuestas fijas); califica al lead, pide datos de contacto, agenda visitas y deriva a una persona. Salida con formato fijo. Código en `lib/ai/`.
- **Tareas automáticas:** recorren las empresas activas, cada una con su zona horaria (`paraCadaEmpresa`).
- **Tests que protegen el aislamiento:** `migraciones/tests/aislamiento.test.ts` (base en memoria, dos empresas), `lib/empresa/db.test.ts`, `lib/empresa/guardia.test.ts`. Si fallan, se arregla el código, no el test.
- **Carpetas clave:** `app/panel/` (pantallas), `app/api/panel/webhooks/` (entrada de mensajes), `app/api/cron/panel/` (tareas), `components/panel/conversaciones/` (bandejas y ficha del lead), `lib/panel/`, `lib/ai/`, `lib/empresa/`, `migraciones/`.

## 5. Cómo se trabajó (el método)

Resumen; el detalle está en `manual-de-arranque.md`.

1. Leer y decidir con Walter (alcance, mapa de qué copiar).
2. Copia en bloque desde Pfaffen, sin cambios, en un commit propio.
3. **Pasada 1:** sacar lo que no es de la v1, quitar nombres propios.
4. **Pasada 2:** empresa en cada dato + seguridad + test de aislamiento.
5. **Pasada 2b:** el código usa el esquema nuevo (servidor atado a la empresa, secretos de Meta por empresa, tareas por empresa).
6. **Bot neutro** sin catálogo.
7. **Limpiar pantallas** de lo que consultaba tablas que no existen.
8. Probar con Supabase real y recién después conectar una inmobiliaria.

## 6. Estado actual (5/11/2026)

**Hecho y verificado con tests:** todo lo de arriba hasta el punto 7. `tsc` sin errores, 253 tests pasan, el lint no sube, ninguna consulta apunta a una tabla que no exista.

**Actualización 6/11/2026:** se relevó en solo lectura la app de Meta de Pfaffen (Publicada, sin App Review, negocio verificado) y con eso se completaron `receta-agente-meta.md` y `guia-conexion-canales.md`. Walter decidió **no probar con una empresa nueva por ahora**: se replica lo que anda en Pfaffen y se corrige en el primer alta real.

**Actualización 16/11/2026:** se sumó la demo pública `/demo` (simulador de WhatsApp, Instagram y Messenger con el bot real, datos de ejemplo, resumen simulado, tope de USD 5). Detalle en `demo-simulador.md`. Las respuestas reales del bot se prueban antes de lanzar.

**Actualización 18/11/2026 (versión Pro, Walter: "terminar todas las funcionalidades ahora; base, servidor y claves después"):**
- El bot **ofrece propiedades** de la cartera (solo disponibles; las reservadas las nombra como reservadas) y devuelve `propiedad_codigo` (`lib/ai/promptV2/propiedades.ts`).
- **Visitas** (`/panel/visitas`): agenda semanal, filtros por oficina/asesor/estado, choques de horario, confirmar por WhatsApp, alta y edición a mano. La visita queda atada a la propiedad (migración `sql_010_visitas_propiedad.sql`). Tarea nueva `recordatorio-visitas`: a las 18 avisa al asesor de las visitas de mañana.
- **Tasaciones**: el bot detecta "quiero vender/alquilar mi propiedad" (intención `TASACION`), junta los datos, propone visita y deriva.
- **Configuración**: Equipo (`/panel/configuracion`, altas con clave temporal), Empresa (datos, marca, descripción para el bot, respuestas de ejemplo, código del chat para la web) y Oficinas (`/panel/configuracion/sucursales`).
- **Chat para la web**: una línea `<script src=".../chat-web.js" data-empresa="...">` abre `/chat/<empresa>` en un recuadro.
- **Superadmin** (`/superadmin`): alta de inmobiliarias sin SQL, suspender y reactivar.
- `.env.example` con todas las variables. Brief de 4 archivos: `docs/PRD.md`, `docs/DESIGN_SYSTEM.md`, `docs/ARCHITECTURE.md`, `AGENTS.md`.
- **Hosting: Cloudflare** (decidido 18/11/2026), no Vercel.

**Actualización 25/11/2026 (rediseño visual):** panel con el mismo aspecto que Automotora (menú claro, barra de abajo en el celular, Inicio en `/panel` con lo del día, cuentas en `lib/panel/inicio.ts`) y portada de `/demo` nueva. Detalle en `decisiones.md` y `DESIGN_SYSTEM.md`.

**Actualización 26/11/2026 (CRM corporativo y módulos de plata):** Inicio nuevo, formularios de alta cortos y tres pantallas nuevas: Reservas, Operaciones cerradas y Finanzas (cuentas en `lib/finanzas/`). Antes de usarlas con una base real, Walter corre `migraciones/sql_011_reservas_operaciones_finanzas.sql`. Detalle en `decisiones.md`.

**Actualización 29/11/2026 (crédito hipotecario):** pantalla Hipotecario (`/panel/credito`) con situación del cliente en el BCRA, simulador UVA en varios bancos y precalificación; acceso desde la ficha del lead. Antes de usarla con una base real, Walter corre `migraciones/sql_012_consultas_credito.sql`. Detalle en `decisiones.md`.

**Actualización 5/12/2026 (Propiedades terminado):** alquiler temporario (precio por noche, semana o mes) y hasta 20 fotos por propiedad con subida a R2, portada y orden. Antes de usarlo con una base real, Walter corre `migraciones/sql_013_propiedades_temporario_y_fotos.sql` (y para subir fotos, las variables `R2_*` con CORS). Detalle en `decisiones.md`.

**Actualización 7/12/2026 (cruce automático):** tarjeta "Qué busca" en la ficha del lead con las propiedades que le sirven (puntaje y motivos) y "clientes que la buscan" en la propiedad. Antes de usarlo con una base real, Walter corre `migraciones/sql_014_busquedas_lead.sql`. También las etapas de venta del rubro (Nuevo, Contactado, Visita, Negociación, Reservado, Cerrado, Descartado) en el tablero y la ficha del lead: necesitan `migraciones/sql_015_etapas_venta.sql`. Además se agregó `"previews": {}` en `wrangler.jsonc`: Cloudflare arma una vista previa por rama con `wrangler preview` y sin ese bloque fallaban las compilaciones. Detalle en `decisiones.md`.

**Actualización 7/12/2026 (alquileres):** pantalla Alquileres (`/panel/alquileres`, Pro) con los contratos, los ajustes por IPC que tocan (monto nuevo calculado con la serie del INDEC) y el aviso por WhatsApp al inquilino y al dueño. Antes de usarla con una base real, Walter corre `migraciones/sql_016_alquileres.sql`. Si la API del INDEC (datos.gob.ar) no contesta, se usa la tabla de `lib/alquileres/ipc.ts`: sumar el dato de cada mes ahí. Detalle en `decisiones.md`.

**Actualización 8/12/2026 (base real creada):** la base de Inmobiliaria ya existe en el proyecto de Supabase **appsya** (organización MicroApps), en el esquema `inmobiliaria` (49 tablas, todas con seguridad por fila, migraciones 001 a 016 corridas; `inmobiliaria` agregado a "Exposed schemas" sin sacar los de las otras apps). Una sola base para todas las inmobiliarias: cada una es una fila de `empresas`. Para que el panel la use hay que cargar en Cloudflare `NEXT_PUBLIC_SUPABASE2_URL`, `NEXT_PUBLIC_SUPABASE2_PUBLISHABLE_KEY`, `SUPABASE2_SERVICE_ROLE_KEY` y `NEXT_PUBLIC_SUPABASE2_SCHEMA=inmobiliaria`; ojo: con eso la demo deja de ser demo (conviene un Worker aparte para la demo). Cada migración nueva se corre en appsya con `node scripts/migraciones-esquema.mjs inmobiliaria sql_0NN_nombre.sql` (la pasa al esquema).

**Actualización 13/12/2026 (fase 2 publicada):** alta sola en `/registro` (la inmobiliaria crea su cuenta separada de las demás, con 14 días de prueba, variable `DIAS_PRUEBA`), franja de prueba en el panel y "Tu plan" en Planes (el pago con Mercado Pago queda apagado hasta tener el token). La demo pública sigue con datos de ejemplo aunque la base esté conectada: `/demo/panel` deja una cookie solo en ese navegador; el login y `/registro` la borran. Migración `sql_017_plan_y_prueba.sql` corrida en appsya. Básico $ 79.900, Pro $ 149.900. En Cloudflare quedaron `NEXT_PUBLIC_SUPABASE2_URL`, `NEXT_PUBLIC_SUPABASE2_SCHEMA` (runtime y compilación), `NEXT_PUBLIC_SUPABASE2_PUBLISHABLE_KEY` (compilación) y `SUPABASE2_SERVICE_ROLE_KEY` (secreto). Falta: `ENCRYPTION_KEY` y `CRON_SECRET` para conectar canales y tareas.

**Actualización 22/12/2026:** extras en la ficha de la propiedad (honorarios y gastos, historial de precio, avisos por portal, informe al dueño) y "Cuánto rinde cada portal" en Marketing. Migración `sql_019_ficha_plata_precios_avisos.sql` (correrla después de sql_018). Componentes en `components/panel/ficha/ExtrasFicha.tsx`; cuentas en `lib/propiedades/ficha.ts` y `lib/marketing/avisosPortal.ts`.

**Actualización 14/12/2026 (funciones de Automotora, rama `claude/project-thread-n3f3kl`):** ficha de la propiedad en su página con valor de mercado y aviso, traer datos de un link (Mercado Libre u otra página), Presupuestos, Tasaciones, Desde los chats (lo que el bot deja armado al derivar) y Marketing. Ver `decisiones.md`. Antes de publicar hay que correr en appsya la salida de `node scripts/migraciones-esquema.mjs inmobiliaria sql_018_ficha_tasaciones_presupuestos.sql`. Sin esa migración, las pantallas nuevas no cargan, pero la derivación del bot sigue igual. Capturas en `docs/capturas/{desde-chats,presupuestos,tasaciones,marketing}` y `docs/capturas/propiedades/ficha-*.jpg`.

**NUNCA se probó contra un Supabase real ni contra Meta real.** La base se probó en memoria. Hasta que eso pase, la guía de canales y el manual figuran como "sin probar".

**Regla firme:** no conectar ninguna inmobiliaria real hasta probar todo contra un Supabase real.

### Lo que sigue (en este orden sugerido)

1. Walter crea el proyecto nuevo en Supabase y corre las migraciones en orden (ver `pasada-2-estado.md`, sección "Para correrlo en Supabase"). Después se prueba un recorrido real: entrar, conectar un canal, mandar un mensaje.
2. Corregir lo que aparezca en esa primera prueba (se anota en las guías).
3. ~~Panel de superadmin~~ hecho 18/11/2026 (`/superadmin`; el primer superadmin se agrega a mano en la tabla `superadmins`).
4. ~~Código para pegar el chat~~ hecho 18/11/2026.
5. ~~Memoria inicial del bot~~ hecho 18/11/2026 (se carga al dar de alta la empresa o con un botón en Configuración > Empresa).
6. Que el dueño no pueda leer los tokens cifrados desde el navegador.
7. ~~`.env.example`~~ hecho 18/11/2026.
7b. Pasar el deploy a Cloudflare (OpenNext) y correr las migraciones 001 a 010.
8. Fases posteriores del plan original: pantalla de configuración de empresa, usuarios y oficinas; propiedades; catálogo propio con dominio (Fase 14, solo si se decide). El orden propuesto de módulos nuevos (Propiedades, Clientes, Visitas, etc.) está en `plan-modulos.md`. El plan original por fases no quedó escrito completo en el repositorio: lo que se sabe está en `fase-3-diseno-base.md`, `estado-pasada-1.md` y `pasada-2-estado.md`.

La lista viva de pendientes es `pasada-2-estado.md`, sección "Lo que sigue pendiente".

## 7. Reglas para trabajar acá

- **Antes de subir:** `npm run typecheck`, `npm test`, `npm run lint:baseline`, `npm run check:migraciones`. El lint no puede subir; si bajó, `npm run lint:baseline -- --update`.
- Las reglas de permisos y de negocio van en `lib/` como **funciones puras con test**, no dentro de rutas o componentes.
- **Migraciones:** archivos nuevos en `migraciones/` con vuelta atrás (`-- ROLLBACK:`), sin nada destructivo sin declararlo. Las corre Walter a mano **antes** de subir el código que las necesita. Ver `migraciones/README.md`.
- **Una tabla nueva con `empresa_id`** necesita: seguridad por fila, entrada en `TABLAS_DE_EMPRESA` (`lib/empresa/db.ts`) y que pase el test de aislamiento.
- **Idioma del código:** sustantivos de negocio en español (`cliente`, `sucursal`); patrones técnicos en inglés (`useState`, `handleSubmit`, sufijos `Form`, `Modal`, `Client`).
- Lo que decide Walter se anota en `docs/decisiones.md` (con fecha). Lo que falta, en la lista de pendientes. Nada queda solo en el chat.
- Commit y push solo a la rama indicada para la sesión. **No abrir pull request si no se pide.**
- Los textos para el cliente final usan "oficina" (en el código sigue `sucursal`) y "asesor" (en el código `ventas`).

## 8. Documentos (mapa)

| Archivo | Para qué |
|---|---|
| `docs/LEEME-PRIMERO.md` | este manual: idea, decisiones, estado, cómo seguir |
| `docs/demo-simulador.md` | la demo `/demo`: simulador de canales, datos de ejemplo, tope de gasto |
| `docs/decisiones.md` | tabla de decisiones de Walter con fecha (lo que está acá no es un bug) |
| `docs/manual-de-arranque.md` | receta para armar otro CRM con este método (ej: concesionaria) |
| `docs/guia-conexion-canales.md` | conectar WhatsApp, Instagram y Messenger paso a paso |
| `docs/receta-agente-meta.md` | guion para que un agente configure la app de Meta (estado esperado, pasos, paradas) |
| `docs/prompt-lectura-meta-pfaffen.md` | prompt para que el agente releve (solo lectura) la app de Meta de Pfaffen y complete la receta |
| `docs/plan-modulos.md` | qué módulos de Pfaffen sumar después de la v1, cuáles repensar y cuáles no copiar |
| `docs/pasada-2-estado.md` | seguridad, cómo correr las migraciones, pendientes |
| `docs/fase-3-diseno-base.md` | diseño de la base con empresa |
| `docs/extraccion-leads-y-chats.md` | mapa de lo que se copió de Pfaffen y qué se partió |
| `docs/origen-pfaffen.md` | de dónde salió la copia (commit, qué no se copió) |
| `docs/estado-pasada-1.md` | foto histórica al terminar la pasada 1 |
| `migraciones/README.md` | cómo se escriben y corren las migraciones |

Copias en el Drive de Walter (cuenta nicocorvalan505@gmail.com): la guía de canales y el manual de arranque. La copia **de referencia** es la del repositorio; la de Drive se reemplaza cuando cambia (el link cambia).

## 9. Al terminar tu trabajo en una sesión

1. Actualizá la sección 6 de este archivo (estado y qué sigue) y la fecha de arriba.
2. Anotá decisiones nuevas en `decisiones.md` y pendientes en `pasada-2-estado.md`.
3. Si cambiaste la guía de canales o el manual de arranque, avisale a Walter para renovar la copia de Drive.
