# Funciones traídas de Automotora (13/12/2026)

Pedido de Walter: lo que Automotora tomó del CRM de Pfaffen, llevado a una inmobiliaria, con el diseño propio de Inmobiliaria.

| En Automotora | En Inmobiliaria | Dónde |
|---|---|---|
| Ficha del auto | Ficha de la propiedad: valor de mercado, honorarios y gastos, avisos por portal, historial de precio, interesados, informe al dueño por WhatsApp | `/panel/propiedades/[id]`, `lib/propiedades/ficha.ts` |
| Precio de mercado (ML) | Valor de mercado por m² del barrio (API pública de Mercado Libre; en la demo, ejemplos) | `components/mercado/ValorMercado.tsx`, `lib/mercado/` |
| Alta desde link de ML | Alta desde link de Mercado Libre, Zonaprop, Argenprop o Properati | `app/panel/propiedades/TraerDeAviso.tsx`, `lib/propiedades/traerDeLink.ts` |
| Cotizaciones | Presupuestos de compra (escritura, sellos, honorarios, crédito) y de alquiler (depósito, honorarios, expensas) | `/panel/presupuestos`, `lib/presupuestos/` |
| Usados ofrecidos / consignaciones | Tasaciones: dueños que quieren vender o alquilar, rango con el mercado, "Captada" la pasa a Propiedades | `/panel/tasaciones`, `lib/tasaciones/` |
| Operaciones desde los chats | Desde los chats: visitas, tasaciones, búsquedas y presupuestos que deja el bot, y pedidos de la web | `/panel/desde-los-chats`, `lib/chats/`, `lib/panel/operacionesDelBot.ts` |
| Marketing | Marketing (Pro): embudo, de dónde vienen, rendimiento y costo por consulta de cada portal, avisos para revisar | `/panel/marketing`, `lib/marketing/` |

Base: `migraciones/sql_018_ficha_presupuestos_tasaciones.sql` (Walter la corre antes de publicar:
`node scripts/migraciones-esquema.mjs inmobiliaria sql_018_ficha_presupuestos_tasaciones.sql`, proyecto Supabase AppsYa).
Sin esa migración las pantallas nuevas avisan y quedan vacías; el bot sigue andando (los errores quedan en el log).
