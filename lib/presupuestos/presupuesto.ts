// Presupuestos para un cliente (13/12/2026; en Automotora son las "cotizaciones" del CRM de Pfaffen, acá llevadas al rubro).
// - Compra: el precio, la contraoferta, los honorarios, la escribanía, los sellos y otros gastos; con crédito hipotecario,
//   cuánto pone el cliente de su bolsillo.
// - Alquiler: lo que hay que tener para entrar (primer mes, expensas, depósito, honorarios, sellado y seguro de caución).
// Sale el total y el mensaje listo para WhatsApp. Funciones puras con test; la pantalla es app/panel/presupuestos.

export const TIPOS_PRESUPUESTO = ["compra", "alquiler"] as const;
export type TipoPresupuesto = (typeof TIPOS_PRESUPUESTO)[number];
export const ESTADOS_PRESUPUESTO = ["borrador", "enviado", "aceptado", "perdido", "vencido"] as const;
export type EstadoPresupuesto = (typeof ESTADOS_PRESUPUESTO)[number];
export const ESTADO_PRESUPUESTO_LABEL: Record<EstadoPresupuesto, string> = { borrador: "Borrador", enviado: "Enviado", aceptado: "Aceptado", perdido: "Perdido", vencido: "Vencido" };

/** Valores de costumbre (el asesor los cambia en cada presupuesto). */
export const POR_DEFECTO = {
  compra: { honorarios_pct: 3, escribania_pct: 2, sellos_pct: 0 },
  alquiler: { honorarios_pct: 100, deposito_meses: 1, contrato_meses: 24, sellos_pct: 0 },
} as const;

export interface Presupuesto {
  tipo: TipoPresupuesto;
  cliente_nombre: string;
  propiedad_descripcion: string;
  precio: number;
  moneda: "USD" | "ARS";
  /** Compra: lo que se baja del precio (contraoferta aceptada). */
  descuento?: number | null;
  /** Compra: % del precio. Alquiler: % de UN mes (100 = un mes). */
  honorarios_pct?: number | null;
  escribania_pct?: number | null;
  /** Compra: % del precio. Alquiler: % del total del contrato. */
  sellos_pct?: number | null;
  otros_gastos?: number | null;
  credito_monto?: number | null;
  deposito_meses?: number | null;
  contrato_meses?: number | null;
  expensas?: number | null;
  seguro_caucion?: number | null;
  valido_hasta?: string | null;
}

export interface LineaPresupuesto { concepto: string; monto: number }
export interface CuentaPresupuesto {
  /** Precio que se paga (compra) o alquiler del primer mes. */
  base: number;
  lineas: LineaPresupuesto[];
  gastos: number;
  total: number;
  /** Compra con crédito: lo que pone el cliente. */
  deSuBolsillo: number | null;
}

const pos = (n: unknown) => Math.max(0, Number(n ?? 0) || 0);
const pct = (n: unknown, def: number) => (n == null || n === "" || !Number.isFinite(Number(n)) ? def : Math.max(0, Number(n)));
const r = (n: number) => Math.round(n);
const pctTexto = (n: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(n);

export function cuentaPresupuesto(p: Presupuesto): CuentaPresupuesto {
  const lineas: LineaPresupuesto[] = [];
  const sumar = (concepto: string, monto: number) => { if (monto > 0) lineas.push({ concepto, monto: r(monto) }); };
  if (p.tipo === "compra") {
    const base = Math.max(0, pos(p.precio) - pos(p.descuento));
    const h = pct(p.honorarios_pct, POR_DEFECTO.compra.honorarios_pct);
    const e = pct(p.escribania_pct, POR_DEFECTO.compra.escribania_pct);
    const s = pct(p.sellos_pct, POR_DEFECTO.compra.sellos_pct);
    sumar(`Honorarios inmobiliaria (${pctTexto(h)} %)`, (base * h) / 100);
    sumar(`Escribanía (${pctTexto(e)} %)`, (base * e) / 100);
    sumar(`Sellos (${pctTexto(s)} %)`, (base * s) / 100);
    sumar("Otros gastos", pos(p.otros_gastos));
    const gastos = lineas.reduce((a, l) => a + l.monto, 0);
    const total = r(base) + gastos;
    const credito = Math.min(pos(p.credito_monto), base);
    return { base: r(base), lineas, gastos, total, deSuBolsillo: credito > 0 ? total - r(credito) : null };
  }
  const base = pos(p.precio);
  const meses = pct(p.contrato_meses, POR_DEFECTO.alquiler.contrato_meses);
  sumar("Expensas del primer mes", pos(p.expensas));
  sumar(`Depósito (${pctTexto(pct(p.deposito_meses, POR_DEFECTO.alquiler.deposito_meses))} ${pct(p.deposito_meses, 1) === 1 ? "mes" : "meses"})`, base * pct(p.deposito_meses, POR_DEFECTO.alquiler.deposito_meses));
  const h = pct(p.honorarios_pct, POR_DEFECTO.alquiler.honorarios_pct);
  sumar(h === 100 ? "Honorarios (un mes)" : `Honorarios (${pctTexto(h)} % de un mes)`, (base * h) / 100);
  sumar(`Sellado (${pctTexto(pct(p.sellos_pct, 0))} % del contrato)`, (base * meses * pct(p.sellos_pct, 0)) / 100);
  sumar("Seguro de caución", pos(p.seguro_caucion));
  sumar("Otros gastos", pos(p.otros_gastos));
  const gastos = lineas.reduce((a, l) => a + l.monto, 0);
  return { base: r(base), lineas, gastos, total: r(base) + gastos, deSuBolsillo: null };
}

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
/** "USD 118.000" / "$690.000" (el signo pegado: WhatsApp toma "$ 690.000" como un teléfono, lo vio Walter en Pfaffen). */
export function monto(n: number, moneda: "USD" | "ARS"): string {
  return moneda === "USD" ? `USD ${miles.format(n)}` : `$${miles.format(n)}`;
}

const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};

/** Mensaje de WhatsApp con el presupuesto, corto y claro. */
export function textoPresupuesto(p: Presupuesto, inmobiliaria: string): string {
  const k = cuentaPresupuesto(p);
  const nombre = p.cliente_nombre.trim().split(/\s+/)[0] || "";
  const lineas = [`¡Hola${nombre ? ` ${nombre}` : ""}! Te paso el presupuesto de ${inmobiliaria}:`, "", `🏠 ${p.propiedad_descripcion}`];
  if (p.tipo === "compra") {
    lineas.push(`Precio: ${monto(pos(p.precio), p.moneda)}`);
    if (pos(p.descuento) > 0) lineas.push(`Precio acordado: ${monto(k.base, p.moneda)}`);
  } else {
    lineas.push(`Alquiler: ${monto(k.base, p.moneda)} por mes`);
  }
  for (const l of k.lineas) lineas.push(`${l.concepto}: ${monto(l.monto, p.moneda)}`);
  lineas.push("", p.tipo === "compra" ? `Total con gastos: ${monto(k.total, p.moneda)}` : `Para entrar necesitás: ${monto(k.total, p.moneda)}`);
  if (k.deSuBolsillo != null) lineas.push(`Con el crédito de ${monto(Math.min(pos(p.credito_monto), k.base), p.moneda)}, ponés ${monto(k.deSuBolsillo, p.moneda)}.`);
  lineas.push("Los gastos son aproximados.");
  if (p.valido_hasta) lineas.push(`Válido hasta el ${fechaCorta(p.valido_hasta)}.`);
  lineas.push("¿Lo charlamos?");
  return lineas.join("\n");
}

/** Link de WhatsApp con el mensaje listo (null si no hay teléfono). */
export function linkWhatsapp(telefono: string | null | undefined, texto: string): string | null {
  const d = (telefono ?? "").replace(/\D/g, "");
  if (d.length < 8) return null;
  const numero = d.startsWith("54") ? d : `549${d.replace(/^0/, "")}`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/** Un presupuesto enviado o en borrador cuya validez ya pasó. */
export function estaVencido(p: { estado: string; valido_hasta?: string | null }, hoy: string): boolean {
  return (p.estado === "enviado" || p.estado === "borrador") && !!p.valido_hasta && p.valido_hasta < hoy;
}
