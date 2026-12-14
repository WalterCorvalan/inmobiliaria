// Presupuestos (13/12/2026, Walter: "sumar a Inmobiliaria lo que se hizo en Automotora"; en autos es la cotización con
// usado y cuotas, acá es cuánto tiene que poner el cliente en total). Funciones puras con test.
//  - Venta: precio + honorarios de la inmobiliaria + escribano + sellos + otros gastos = lo que necesita tener.
//  - Alquiler: primer mes + depósito + honorarios + otros gastos (informe de garantía, sellado) = lo que paga para entrar.
// Los porcentajes son los habituales y se cambian en cada presupuesto: dependen de la provincia y de lo que pacte cada uno.

export type MonedaPres = "USD" | "ARS";
export type OperacionPres = "venta" | "alquiler";
export const ESTADOS_PRESUPUESTO = ["borrador", "enviado", "aceptado", "rechazado"] as const;
export type EstadoPresupuesto = (typeof ESTADOS_PRESUPUESTO)[number];
export const ESTADO_PRESUPUESTO_LABEL: Record<EstadoPresupuesto, string> = { borrador: "Borrador", enviado: "Enviado", aceptado: "Aceptado", rechazado: "No avanzó" };

/** Valores habituales en AMBA (se pueden cambiar en cada presupuesto). */
export const GASTOS_HABITUALES = {
  venta: { honorariosPct: 4, escrituraPct: 2, sellosPct: 1.75 },
  alquiler: { honorariosPct: 4.15, depositoMeses: 1, meses: 24 },
} as const;

export interface DatosPresupuesto {
  operacion: OperacionPres;
  /** Venta: precio de la propiedad. Alquiler: alquiler del primer mes. */
  precio: number;
  moneda: MonedaPres;
  honorarios_pct: number | null;
  escritura_pct?: number | null;
  sellos_pct?: number | null;
  deposito_meses?: number | null;
  meses_contrato?: number | null;
  otros_gastos?: number | null;
  otros_detalle?: string | null;
}

export interface LineaPresupuesto { concepto: string; detalle: string | null; monto: number }
export interface Calculo { lineas: LineaPresupuesto[]; gastos: number; total: number }

const r = (n: number) => Math.round(n);
const num = (v: number | null | undefined, def: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : def);
const pct = (n: number) => `${String(n).replace(".", ",")} %`;

/** Las cuentas del presupuesto. En alquiler los honorarios son un % del total del contrato (alquiler × meses). */
export function calcularPresupuesto(d: DatosPresupuesto): Calculo {
  const precio = Math.max(0, Number(d.precio) || 0);
  const otros = num(d.otros_gastos, 0);
  const lineas: LineaPresupuesto[] = [];
  if (d.operacion === "venta") {
    const h = num(d.honorarios_pct, GASTOS_HABITUALES.venta.honorariosPct);
    const e = num(d.escritura_pct, GASTOS_HABITUALES.venta.escrituraPct);
    const s = num(d.sellos_pct, GASTOS_HABITUALES.venta.sellosPct);
    lineas.push({ concepto: "Precio de la propiedad", detalle: null, monto: r(precio) });
    if (h > 0) lineas.push({ concepto: "Honorarios de la inmobiliaria", detalle: pct(h), monto: r((precio * h) / 100) });
    if (e > 0) lineas.push({ concepto: "Escribano", detalle: pct(e), monto: r((precio * e) / 100) });
    if (s > 0) lineas.push({ concepto: "Impuesto de sellos", detalle: pct(s), monto: r((precio * s) / 100) });
  } else {
    const meses = Math.max(1, Math.round(num(d.meses_contrato, GASTOS_HABITUALES.alquiler.meses)));
    const dep = num(d.deposito_meses, GASTOS_HABITUALES.alquiler.depositoMeses);
    const h = num(d.honorarios_pct, GASTOS_HABITUALES.alquiler.honorariosPct);
    lineas.push({ concepto: "Primer mes de alquiler", detalle: null, monto: r(precio) });
    if (dep > 0) lineas.push({ concepto: "Depósito en garantía", detalle: dep === 1 ? "1 mes" : `${String(dep).replace(".", ",")} meses`, monto: r(precio * dep) });
    if (h > 0) lineas.push({ concepto: "Honorarios de la inmobiliaria", detalle: `${pct(h)} de ${meses} meses`, monto: r((precio * meses * h) / 100) });
  }
  if (otros > 0) lineas.push({ concepto: d.otros_detalle?.trim() || "Otros gastos", detalle: null, monto: r(otros) });
  const total = lineas.reduce((a, l) => a + l.monto, 0);
  return { lineas, gastos: total - lineas[0].monto, total };
}

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
export const plata = (n: number, m: MonedaPres) => (m === "USD" ? `USD ${miles.format(n)}` : `$ ${miles.format(n)}`);

/** Texto para mandar por WhatsApp (sin emojis de más, como lo escribiría el asesor). */
export function mensajePresupuesto(d: DatosPresupuesto & { cliente_nombre?: string | null; propiedad_descripcion?: string | null; valido_hasta?: string | null; empresa?: string | null }): string {
  const c = calcularPresupuesto(d);
  const nombre = d.cliente_nombre?.trim().split(/\s+/)[0];
  const que = d.propiedad_descripcion?.trim() || (d.operacion === "venta" ? "la propiedad" : "el alquiler");
  const out = [
    `Hola${nombre ? ` ${nombre}` : ""}, te paso el presupuesto de ${que}:`,
    "",
    ...c.lineas.map((l) => `• ${l.concepto}${l.detalle ? ` (${l.detalle})` : ""}: ${plata(l.monto, d.moneda)}`),
    "",
    d.operacion === "venta" ? `*Total a tener para comprar: ${plata(c.total, d.moneda)}*` : `*Total para entrar: ${plata(c.total, d.moneda)}*`,
  ];
  if (d.operacion === "venta") out.push("Los gastos de escritura y sellos son aproximados: los confirma el escribano.");
  if (d.valido_hasta && /^\d{4}-\d{2}-\d{2}$/.test(d.valido_hasta)) out.push(`Vale hasta el ${d.valido_hasta.slice(8, 10)}/${d.valido_hasta.slice(5, 7)}.`);
  out.push("Cualquier duda me decís.");
  if (d.empresa) out.push(d.empresa);
  return out.join("\n");
}
