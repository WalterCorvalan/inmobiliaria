// Marketing (13/12/2026, como la sección de Automotora): de qué canal vienen los leads, el embudo de charlas a operaciones,
// cuánto cuesta cada lead de cada campaña, las propiedades más consultadas y el texto del aviso de cada propiedad para los
// portales, Instagram y WhatsApp. Funciones puras con test; la pantalla es app/panel/marketing.
import { especificaciones, formatearPrecio, OPERACION_LABEL, TIPO_LABEL, type Propiedad } from "@/lib/propiedades/propiedades";

export interface PasoEmbudo { clave: string; texto: string; cantidad: number; /** % sobre el paso anterior. */ conversion: number | null }

export function embudo(pasos: { clave: string; texto: string; cantidad: number }[]): PasoEmbudo[] {
  return pasos.map((p, i) => {
    const anterior = i > 0 ? pasos[i - 1].cantidad : null;
    // Si el paso trae más que el anterior (operaciones de charlas viejas), el porcentaje no dice nada: no se muestra.
    return { ...p, conversion: anterior && p.cantidad <= anterior ? Math.round((p.cantidad / anterior) * 1000) / 10 : null };
  });
}

/** Leads por canal de entrada, de mayor a menor, con su porcentaje. */
export function porCanal(canales: string[]): { canal: string; cantidad: number; pct: number }[] {
  const m = new Map<string, number>();
  for (const c of canales) m.set(c, (m.get(c) ?? 0) + 1);
  const total = canales.length || 1;
  return [...m.entries()].map(([canal, cantidad]) => ({ canal, cantidad, pct: Math.round((cantidad / total) * 1000) / 10 })).sort((a, b) => b.cantidad - a.cantidad);
}

/** Costo por lead de una campaña (null si no trajo leads). */
export const costoPorLead = (inversion: number, leads: number): number | null => (leads > 0 ? Math.round(inversion / leads) : null);

/** Ranking de propiedades por consultas (visitas pedidas + charlas que la nombran). */
export function masConsultadas<T extends { id: string }>(props: T[], consultas: Record<string, number>, n = 5): (T & { consultas: number })[] {
  return props.map((p) => ({ ...p, consultas: consultas[p.id] ?? 0 })).filter((p) => p.consultas > 0).sort((a, b) => b.consultas - a.consultas).slice(0, n);
}

/** Propiedades disponibles sin ninguna consulta hace tiempo (para revisar precio o fotos). */
export function sinConsultas<T extends { id: string; estado: string; created_at: string }>(props: T[], consultas: Record<string, number>, hoy: Date, dias = 30): T[] {
  const tope = hoy.getTime() - dias * 86_400_000;
  return props.filter((p) => p.estado === "disponible" && !(consultas[p.id] > 0) && Date.parse(p.created_at) < tope);
}

// ---------- Avisos ----------
export interface Aviso { titulo: string; portal: string; instagram: string; whatsapp: string }
type ParaAviso = Pick<Propiedad, "titulo" | "tipo" | "operacion" | "precio" | "moneda" | "expensas" | "barrio" | "ciudad" | "ambientes" | "dormitorios" | "banos" | "cocheras" | "superficie_total" | "superficie_cubierta" | "descripcion" | "codigo"> & { precio_periodo?: Propiedad["precio_periodo"] };

const hashtag = (s: string) => `#${s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]/g, "")}`;
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** Título de portal (hasta 60 letras): "Departamento 3 ambientes en venta · Belgrano". */
export function tituloAviso(p: ParaAviso): string {
  const partes = [TIPO_LABEL[p.tipo], p.ambientes ? (p.ambientes === 1 ? "monoambiente" : `${p.ambientes} ambientes`) : null, `en ${OPERACION_LABEL[p.operacion].toLowerCase()}`].filter(Boolean).join(" ");
  const t = p.barrio ? `${partes} · ${p.barrio}` : partes;
  return t.length <= 60 ? t : t.slice(0, 59).trimEnd() + "…";
}

/** Los textos del aviso de una propiedad, listos para copiar. */
export function armarAviso(p: ParaAviso, empresa?: { nombre?: string | null; whatsapp?: string | null } | null): Aviso {
  const { monto, sufijo } = formatearPrecio(p);
  const specs = especificaciones(p);
  const lugar = [p.barrio, p.ciudad].filter(Boolean).join(", ");
  const datos = [
    p.ambientes ? `${p.ambientes === 1 ? "Monoambiente" : `${p.ambientes} ambientes`}` : null,
    p.dormitorios ? `${p.dormitorios} ${p.dormitorios === 1 ? "dormitorio" : "dormitorios"}` : null,
    p.banos ? `${p.banos} ${p.banos === 1 ? "baño" : "baños"}` : null,
    p.cocheras ? `${p.cocheras} ${p.cocheras === 1 ? "cochera" : "cocheras"}` : null,
    p.superficie_cubierta ? `${miles.format(Number(p.superficie_cubierta))} m² cubiertos` : null,
    p.superficie_total && p.superficie_total !== p.superficie_cubierta ? `${miles.format(Number(p.superficie_total))} m² totales` : null,
    p.expensas ? `Expensas: $ ${miles.format(Number(p.expensas))}` : null,
  ].filter(Boolean) as string[];
  const desc = p.descripcion?.trim();
  const portal = [
    `${p.titulo}${lugar ? ` en ${lugar}` : ""}.`,
    "",
    ...datos.map((d) => `• ${d}`),
    "",
    desc && desc !== p.titulo ? desc : null,
    "",
    `Precio: ${monto}${sufijo}.`,
    p.codigo ? `Código: ${p.codigo}.` : null,
    "Coordiná tu visita: te respondemos en el día.",
  ].filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n");
  const tags = [hashtag(TIPO_LABEL[p.tipo]), p.barrio ? hashtag(p.barrio) : null, hashtag(p.operacion === "venta" ? "venta" : "alquiler"), "#inmobiliaria", "#propiedades"].filter(Boolean).join(" ");
  const instagram = [
    `${p.operacion === "venta" ? "EN VENTA" : p.operacion === "temporario" ? "ALQUILER TEMPORARIO" : "EN ALQUILER"} · ${lugar || TIPO_LABEL[p.tipo]}`,
    "",
    p.titulo,
    specs.length ? specs.join(" · ") : null,
    `${monto}${sufijo}`,
    "",
    "Escribinos por mensaje directo y coordinamos la visita.",
    "",
    tags,
  ].filter((l) => l !== null).join("\n");
  const whatsapp = [
    `*${p.titulo}*${lugar ? ` · ${lugar}` : ""}`,
    specs.length ? specs.join(" · ") : null,
    `*${monto}${sufijo}*`,
    p.codigo ? `Código ${p.codigo}` : null,
    "¿Te interesa verla? Decime qué día te queda bien.",
    empresa?.nombre ? `_${empresa.nombre}_` : null,
  ].filter(Boolean).join("\n");
  return { titulo: tituloAviso(p), portal, instagram, whatsapp };
}

/** Qué le falta al aviso para rendir (fotos, precio, m², descripción). */
export function faltantesAviso(p: Pick<Propiedad, "precio" | "superficie_total" | "superficie_cubierta" | "descripcion" | "propiedad_fotos" | "barrio">): string[] {
  const out: string[] = [];
  const fotos = p.propiedad_fotos?.length ?? 0;
  if (fotos < 5) out.push(fotos === 0 ? "sin fotos" : `solo ${fotos} ${fotos === 1 ? "foto" : "fotos"} (mejor 10 o más)`);
  if (!(Number(p.precio) > 0)) out.push("sin precio");
  if (!p.superficie_cubierta && !p.superficie_total) out.push("sin m²");
  if (!p.barrio) out.push("sin barrio");
  if ((p.descripcion?.trim().length ?? 0) < 80) out.push("descripción corta");
  return out;
}
