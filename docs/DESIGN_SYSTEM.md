# Sistema de diseño

> **Diseño propio de Inmobiliaria (26/12/2026, manda sobre lo de abajo).** Walter pidió dejar atrás el aspecto parecido a
> Automotora (que es frío: grises azulados, violeta, Plus Jakarta, dibujos 3D) y darle una cara de CRM inmobiliario.
> Vive en `app/inmo-identidad.css` (cargado último en `globals.css`) y en `components/panel/IconoPanel.tsx`.
> - **Colores:** papel marfil `#F5F1EA` de fondo, tarjetas blancas con borde arena `#E8E1D5`, grises cálidos (la escala
>   `slate-*` se redefine en modo claro, no hace falta tocar módulos). Barra lateral "tinta verde" `#15231F`. Bronce
>   `#A87B2F` / `#E2C48C` para detalles (Pro, fecha, barras). Acento = color de la empresa (`--marca`); sin color: verde `#1F6B57`.
> - **Letras:** Figtree para el texto; Urbanist (moderna, sin serifa) para títulos, saludo y cifras grandes (clases
>   `inmo-display` e `inmo-cifra`). Walter descartó la serifa (Fraunces) el 27/12/2026.
> - **Íconos:** Phosphor a dos tonos (MIT), uno por sección con su color fijo. Se siguen pidiendo con
>   `src="/icons/panel/<nombre>.png"` o `nombre`: IconoPanel los traduce. En el menú van dentro de una ficha de color.
> - **Armado:** menú lateral flotante con esquinas de 22 px, activo en píldora marfil; título de la pantalla en Urbanist;
>   celular con barra de abajo flotante (Inicio, Leads, "+", Cartera, Agenda) y el "+" abre Nuevo lead / Cargar propiedad /
>   Agendar visita. El resto de las secciones, en el menú de arriba a la izquierda.
> - **Inicio:** portada tinta verde con el saludo y los 4 números en tarjetas de vidrio, embudo como recorrido de 5 pasos
>   ("Del mensaje a la firma"), agenda con fotos, seguimiento, propiedades destacadas con el precio sobre la foto.
> - **Propiedades:** arranca en tarjetas grandes con foto (la tabla queda a un toque).
> - Modo oscuro por defecto: tinta verde muy oscura (`#111916`), no negro puro.
> - Todo lo que se toca se hunde un poco (`active:scale-*`).
> - **Más minimalista (27/12/2026, Walter):** menú con íconos de un solo tono claro (sin fichas de color, "Pro" en texto
>   chico), portada lisa sin brillos, números del día sin gráficos ni íconos, embudo en una fila con línea fina, títulos de
>   tarjeta sin ícono y "Ver…" como texto. Menos adornos: ante la duda, sacar.


Rediseño del 25/11/2026 (pedido de Walter): el panel toma el aspecto del panel completo de Pfaffen. Limpio, claro y con
un solo color de acento. Reemplaza al estilo "planilla de taller" (arena, ladrillo, oliva, letras condensadas).

Dónde vive: `app/panel-limpio.css` (letra y acento), `app/panel-marca.css` (color de la empresa), `app/inmo.css`
(variables `--im-*` y clases `im-*` para pantallas nuevas) y el armado del panel en `app/panel/PanelLayoutClient.tsx`.

## 01 Identidad
Profesional y simple: fondo gris muy claro, tarjetas blancas, mucho aire. La foto del auto y los números mandan.

## 02 Colores (modo claro; el oscuro redefine las mismas variables)
| Nombre | Valor | Uso |
|---|---|---|
| Marca | `--marca` (color de la empresa; por defecto #0145F2) | Botones primarios, menú activo, foco, barras |
| Fondo | #F6F7F9 | Fondo de página |
| Superficie | #FFFFFF | Tarjetas, menú, barras |
| Superficie 2 | #F1F5F9 (slate-100) | Hover, campos |
| Línea | #E2E8F0 (slate-200) | Bordes |
| Texto | #0F172A (slate-900) | Texto principal |
| Apagado | #64748B (slate-500) | Texto secundario |
| Estados | emerald (OK), amber (pendiente), rose (urgente/caliente), sky (frío/info) | Etiquetas y puntos |

La escala `indigo` de Tailwind se calcula desde `--marca`: usar `indigo-*` es usar el color de la empresa.

## 03 Tipografía
Plus Jakarta Sans en todo el panel. Títulos 800 (H1 de barra 20px, saludo de Inicio 30px), texto 13-15px, notas 12px.
Números con `tabular-nums`.

## 04 Espaciado
Escala de 4/8 px. Páginas: 16px de margen en el celular, 32px en la compu, ancho máximo 1280px.

## 05 Bordes
Tarjetas 16px (`rounded-2xl`) con borde slate-200 y sombra mínima · Botones y campos 10-12px · Etiquetas redondas.

## 06 Armado del panel
- Compu: menú lateral blanco con nombres (252px). Entre 768 y 1280px queda angosto con íconos y se abre al pasar el mouse.
- Barra de arriba: nombre de la pantalla (no se repite adentro), "Probar el bot" en la demo, modo oscuro y avisos.
- Celular: barra de arriba fina (menú + pantalla + avisos), barra de abajo con Inicio, Leads, Stock, Agenda y Menú, y el
  menú completo entra desde la izquierda por encima de todo.
- Franja de demo: una sola línea, sin repetir el menú.

## 07 Componentes
- `im-page`, `im-head` (en el panel solo muestra la bajada: el título está en la barra), `im-box`, `im-card`, `im-grid`,
  `im-kpis`, `im-tabs`/`im-tab`, `im-chips`/`im-chip`, `im-btn` / `im-btn primary`, `im-input`, `im-field`.
- Modales: `im-overlay` > `im-modal` > `im-modal-h` / `im-modal-b` / `im-modal-f`.
- `im-error`, `im-note`, `im-vacio`.

## 08 Íconos
Menú e Inicio: los dibujos en color de `public/icons/panel/` (componente `IconoPanel`). Dentro de las pantallas: Lucide de
línea, 14-18px.

## 09 Pantallas
Celular < 768px · Tablet 768-1280px · Escritorio > 1280px. Probar a 390px, 1366×768 y modo oscuro.

## 10 Diseño nuevo de Web (26/11/2026)
Leads, la ficha del lead, Propiedades, Visitas y las bandejas siguen el diseño "Nuevo" del panel completo de Pfaffen (estilo
SaaS de alto contraste): fondo #F1F2F5, cajas blancas con línea fina #E8E9ED y esquinas de 8 a 12 px, números en una sola
franja con separadores (`components/inmo/KpiFila.tsx`), filtros en un renglón con `SelectorWeb` (nada de `<select>` del
navegador), estados como píldora chica con punto de color y tablas en la compu que pasan a tarjetas en el celular.
`app/panel/propiedades/estiloStockMinimal.ts` ajusta lo que se abre adentro. Las clases nuevas con el azul escrito a mano van
también en `app/panel-marca.css`.

## 11 CRM corporativo (26/11/2026)
Arriba de lo anterior: barra lateral oscura (#0E1525, en modo oscuro #0B0B0E) con los dibujos en color de `public/icons/panel` (nada de íconos de línea simples en el menú ni en las tarjetas: Walter los rechazó),
el activo con fondo blanco al 8 % y una rayita del color de la marca (`app/panel-limpio.css`: `.menu-oscuro`, `.menu-barra`,
`.menu-avatar`). Encabezado: "Empresa / Sección" en chico arriba del título y el usuario a la derecha. Fondo #F4F5F7, tarjetas
blancas con borde #E7E9EE, esquinas de 12 px, títulos en semibold (nada de extrabold). Estados y temperaturas siempre en
píldora suave (fondo claro, letra oscura del mismo color), nunca en color lleno.

## Reglas
- Un solo acento: el color de la empresa. Nada de colores fuera de esta paleta.
- No repetir el nombre de la pantalla dentro de la página.
- Primero celular. Modo oscuro: sí (clase `dark`).

### Pantallas de plata y formularios cortos (26/11/2026)
- Señas/Reservas, Ventas/Operaciones y Finanzas usan las piezas de `components/inmo/PlataUI.tsx` (`Tarjeta`, `Cifra`, `Pill`, `Pestanas`, `Vacio`): tarjetas blancas con borde fino, número grande con el dibujo en color, nada de íconos de línea.
- Dólares y pesos siempre en columnas o tarjetas separadas, nunca sumados. Montos con `montoTexto()` (`USD 18.500`, `$ 1.250.000`).
- Para elegir entre 2 a 5 opciones (moneda, condición, operación, forma de pago) se usan botones juntos (`components/inmo/Segmento.tsx`, clase `.im-seg`) en vez de un desplegable.
- Formularios de alta: arriba solo lo justo para publicar; lo opcional va plegado en "Más datos" (`<details className="im-mas">`).

### Pantallas nuevas (28/12/2026)
Clientes, Recontactos, Mi día, Comisiones, Papeles y Reportes siguen el Inicio: tarjeta `CAJA` de `components/inmo/PlataUI.tsx` (blanca, borde arena, 20 px de radio), título en Urbanist (`inmo-display`), números con `inmo-cifra`, filtros con `Chip` (píldora tinta verde cuando está elegida) y avisos con `AvisoDeshacer` (`components/inmo/Comun.tsx`). Sin cuadraditos de color ni íconos en los títulos. `PlataUI` se pasó a este estilo, así que Reservas, Operaciones, Finanzas y el resto también lo toman, y los títulos `im-head` usan Urbanist.

### Botones de WhatsApp (regla de Walter, 28/12/2026)
Todo botón o link que abre WhatsApp lleva el logo y el verde de WhatsApp (`#25D366`, letra blanca): `<BotonWhatsapp href tamano="md|sm|icono">`. Nunca el color de la empresa (naranja, verde de la marca) ni un botón gris con el logo. La prueba `components/inmo/botonWhatsapp.test.ts` falla si aparece un link a WhatsApp sin el verde y el logo.
