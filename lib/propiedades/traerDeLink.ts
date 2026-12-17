// "Traer los datos y las fotos con un botón" desde el aviso de un portal (13/12/2026; en Automotora es el "aviso a stock"
// de Mercado Libre del CRM de Pfaffen). El asesor pega el link y el formulario de la propiedad se completa: título, tipo,
// operación, precio, metros, ambientes, barrio, descripción y fotos. Mercado Libre por su API; Zonaprop, Argenprop y
// Properati leyendo los datos que la página comparte (título, foto y descripción). Funciones puras con test.
import type { Moneda, Operacion, TipoPropiedad } from "./propiedades";

export type SitioAviso = "mercadolibre" | "zonaprop" | "argenprop" | "properati";
export const SITIO_LABEL: Record<SitioAviso, string> = { mercadolibre: "Mercado Libre", zonaprop: "Zonaprop", argenprop: "Argenprop", properati: "Properati" };

/** De qué portal es el link (solo estos: no se lee cualquier página de internet). */
export function sitioDelLink(texto: string): SitioAviso | null {
  const t = texto.trim();
  if (/\bMLA[-\s]?\d{6,13}\b/i.test(t) && !/^https?:\/\//i.test(t)) return "mercadolibre";
  let host = "";
  try { host = new URL(t).hostname.toLowerCase(); } catch { return null; }
  if (/(^|\.)mercadolibre\.com\.ar$/.test(host)) return "mercadolibre";
  if (/(^|\.)zonaprop\.com\.ar$/.test(host)) return "zonaprop";
  if (/(^|\.)argenprop\.com$/.test(host)) return "argenprop";
  if (/(^|\.)properati\.com\.ar$/.test(host)) return "properati";
  return null;
}

/** "https://departamento.mercadolibre.com.ar/MLA-1500100001-depto..." / "MLA1500100001" -> "MLA1500100001". */
export function idDePublicacion(texto: string): string | null {
  const m = texto.trim().match(/\bMLA[-\s]?(\d{6,13})\b/i);
  return m ? `MLA${m[1]}` : null;
}

export interface DatosTraidos {
  titulo: string; tipo: TipoPropiedad; operacion: Operacion; precio: number | null; moneda: Moneda; expensas: number | null;
  direccion: string | null; barrio: string | null; ciudad: string | null;
  ambientes: number | null; dormitorios: number | null; banos: number | null; cocheras: number | null;
  superficie_total: number | null; superficie_cubierta: number | null;
  descripcion: string | null; fotos: string[]; sitio: SitioAviso; publicacion: string;
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function tipoDeTexto(t: string | null | undefined): TipoPropiedad {
  const s = sinTildes(t ?? "");
  if (/\bph\b/.test(s)) return "ph";
  if (/departamento|depto|monoambiente|duplex|loft|semipiso|piso\b/.test(s)) return "departamento";
  if (/casa|chalet|quinta/.test(s)) return "casa";
  if (/local|fondo de comercio/.test(s)) return "local";
  if (/oficina|consultorio/.test(s)) return "oficina";
  if (/terreno|lote/.test(s)) return "terreno";
  if (/cochera|garage/.test(s)) return "cochera";
  return "otro";
}

export function operacionDeTexto(t: string | null | undefined): Operacion {
  const s = sinTildes(t ?? "");
  if (/temporari|por dia|por noche|turistic/.test(s)) return "temporario";
  if (/alquiler|alquila|renta/.test(s)) return "alquiler";
  return "venta";
}

const entero = (v: unknown): number | null => {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};

type AtributoML = { id: string; value_name?: string | null; value_struct?: { number?: number } | null };
export interface ItemML {
  id: string; title?: string; price?: number | null; currency_id?: string;
  pictures?: { secure_url?: string; url?: string }[]; attributes?: AtributoML[];
  location?: { address_line?: string | null; neighborhood?: { name?: string } | null; city?: { name?: string } | null } | null;
}

/** Arma los datos del formulario con el ítem de la API de Mercado Libre (/items/{id}) y su descripción. */
export function datosDesdeItemML(item: ItemML, descripcion?: string | null): DatosTraidos {
  const attr = (id: string) => item.attributes?.find((a) => a.id === id);
  const num = (id: string) => entero(attr(id)?.value_struct?.number ?? attr(id)?.value_name);
  const txt = (id: string) => attr(id)?.value_name?.trim() || null;
  const fotos = (item.pictures ?? []).map((p) => p.secure_url || p.url || "").filter((u) => /^https:\/\//.test(u)).slice(0, 20);
  return {
    titulo: (item.title ?? "").trim().slice(0, 140),
    tipo: tipoDeTexto(txt("PROPERTY_TYPE") ?? item.title),
    operacion: operacionDeTexto(txt("OPERATION") ?? item.title),
    precio: item.price && item.price > 0 ? item.price : null,
    moneda: item.currency_id === "USD" ? "USD" : "ARS",
    expensas: num("MAINTENANCE_FEE"),
    direccion: item.location?.address_line?.trim() || null,
    barrio: item.location?.neighborhood?.name?.trim() || null,
    ciudad: item.location?.city?.name?.trim() || null,
    ambientes: num("ROOMS"), dormitorios: num("BEDROOMS"), banos: num("FULL_BATHROOMS"), cocheras: num("PARKING_LOTS"),
    superficie_total: num("TOTAL_AREA"), superficie_cubierta: num("COVERED_AREA"),
    descripcion: descripcion?.trim().slice(0, 3000) || null,
    fotos, sitio: "mercadolibre", publicacion: item.id,
  };
}

const decodificar = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/** Lee las etiquetas que la página comparte (og:title, og:image, og:description) de Zonaprop, Argenprop o Properati. */
export function datosDesdeHtml(html: string, sitio: SitioAviso, link: string): DatosTraidos | null {
  const meta = (prop: string) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "gi");
    const out: string[] = [];
    for (const m of html.matchAll(re)) out.push(decodificar((m[1] ?? m[2] ?? "").trim()));
    return out.filter(Boolean);
  };
  const titulo = meta("og:title")[0] ?? html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() ?? "";
  if (!titulo) return null;
  const descripcion = meta("og:description")[0] ?? meta("description")[0] ?? null;
  const todo = `${titulo} ${descripcion ?? ""}`;
  const precio = todo.match(/(USD|U\$S|US\$|\$)\s?([\d.]{3,})/i);
  const m2 = todo.match(/(\d{2,5})\s?m(?:²|2|ts)?\s?(?:cub|tot)?/i);
  const amb = todo.match(/(\d{1,2})\s?amb/i);
  const dorm = todo.match(/(\d{1,2})\s?dorm/i);
  const banos = todo.match(/(\d{1,2})\s?baños?/i);
  // "Departamento en venta en Belgrano" / "... - Palermo, Capital Federal"
  const barrio = todo.match(/\ben (?:venta|alquiler)(?: temporario)? en ([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ. ]{2,40}?)(?:,|\.|\s-|$)/)?.[1]?.trim()
    ?? titulo.split(/[-,|]/).map((x) => x.trim()).find((x, i) => i > 0 && /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?: [A-ZÁÉÍÓÚÑ]?[a-záéíóúñ]+)*$/.test(x)) ?? null;
  const fotos = meta("og:image").filter((u) => /^https:\/\//.test(u)).slice(0, 20);
  const enDolares = precio ? /usd|u\$s|us\$/i.test(precio[1]) : true;
  return {
    titulo: titulo.replace(/\s*[-|]\s*(Zonaprop|Argenprop|Properati).*$/i, "").slice(0, 140),
    tipo: tipoDeTexto(titulo), operacion: operacionDeTexto(todo),
    precio: precio ? entero(precio[2]) : null, moneda: enDolares ? "USD" : "ARS", expensas: null,
    direccion: null, barrio, ciudad: null,
    ambientes: amb ? Number(amb[1]) : null, dormitorios: dorm ? Number(dorm[1]) : null, banos: banos ? Number(banos[1]) : null, cocheras: null,
    superficie_total: m2 ? Number(m2[1]) : null, superficie_cubierta: m2 ? Number(m2[1]) : null,
    descripcion: descripcion?.slice(0, 3000) || null, fotos, sitio, publicacion: link.slice(0, 300),
  };
}

/** Qué campos completó (para mostrarle al asesor "Se completó: precio, metros, 12 fotos..."). */
export function camposCompletados(d: DatosTraidos): string[] {
  const out: string[] = [];
  if (d.titulo) out.push("título");
  if (d.tipo !== "otro") out.push("tipo");
  if (d.precio) out.push("precio");
  if (d.superficie_cubierta || d.superficie_total) out.push("metros");
  if (d.ambientes) out.push("ambientes");
  if (d.barrio || d.direccion) out.push("ubicación");
  if (d.descripcion) out.push("descripción");
  if (d.fotos.length) out.push(d.fotos.length === 1 ? "1 foto" : `${d.fotos.length} fotos`);
  return out;
}
