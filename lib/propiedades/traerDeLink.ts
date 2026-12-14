// "Traer los datos de un link" (13/12/2026, como en Stock de Automotora): el asesor pega el link de un aviso (Mercado Libre,
// Zonaprop, Argenprop o la web de otra inmobiliaria) y el formulario de la propiedad se completa: título, tipo, operación,
// precio, ambientes, m², barrio, descripción y fotos. No guarda nada: el asesor revisa antes. Funciones puras con test.
//  - Mercado Libre: por su API pública (/items/MLA...).
//  - Los demás: lo que la página publica para buscadores y redes (JSON-LD y etiquetas og:).
import type { Moneda, Operacion, TipoPropiedad } from "./propiedades";

export interface DatosLink {
  titulo: string | null;
  tipo: TipoPropiedad | null;
  operacion: Operacion | null;
  precio: number | null;
  moneda: Moneda | null;
  expensas: number | null;
  ambientes: number | null;
  dormitorios: number | null;
  banos: number | null;
  cocheras: number | null;
  superficie_total: number | null;
  superficie_cubierta: number | null;
  direccion: string | null;
  barrio: string | null;
  ciudad: string | null;
  descripcion: string | null;
  fotos: string[];
  origen: string;
}

const VACIO: Omit<DatosLink, "origen"> = {
  titulo: null, tipo: null, operacion: null, precio: null, moneda: null, expensas: null, ambientes: null, dormitorios: null, banos: null, cocheras: null,
  superficie_total: null, superficie_cubierta: null, direccion: null, barrio: null, ciudad: null, descripcion: null, fotos: [],
};

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "MLA-1500100001" dentro de un link o suelto. */
export function idMercadoLibre(texto: string): string | null {
  const m = texto.trim().match(/\bMLA[-\s]?(\d{6,13})\b/i);
  return m ? `MLA${m[1]}` : null;
}

/** Link http(s) válido y que no apunte a la red interna. */
export function linkValido(texto: string): URL | null {
  try {
    const u = new URL(texto.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[)/.test(u.hostname) || !u.hostname.includes(".")) return null;
    return u;
  } catch {
    return null;
  }
}

export function tipoDeTexto(t: string | null | undefined): TipoPropiedad | null {
  const s = sinTildes(t ?? "");
  if (!s) return null;
  if (/\bph\b|propiedad horizontal/.test(s)) return "ph";
  if (/departamento|depto|monoambiente|loft|duplex|semipiso|piso\b/.test(s)) return "departamento";
  if (/casa|chalet|quinta|cabana/.test(s)) return "casa";
  if (/terreno|lote/.test(s)) return "terreno";
  if (/local|fondo de comercio/.test(s)) return "local";
  if (/oficina|consultorio/.test(s)) return "oficina";
  if (/cochera|garage|garaje/.test(s)) return "cochera";
  return null;
}

export function operacionDeTexto(t: string | null | undefined): Operacion | null {
  const s = sinTildes(t ?? "");
  if (/temporar/.test(s)) return "temporario";
  if (/alquiler|alquila|renta/.test(s)) return "alquiler";
  if (/venta|vende/.test(s)) return "venta";
  return null;
}

/** Primer número de un texto ("3 ambientes", "52 m²", "52,5"). */
export function numeroDe(t: string | number | null | undefined): number | null {
  if (typeof t === "number") return Number.isFinite(t) && t >= 0 ? t : null;
  const m = String(t ?? "").replace(/\.(?=\d{3}\b)/g, "").match(/\d+(?:,\d+)?/);
  return m ? Number(m[0].replace(",", ".")) : null;
}
const entero = (t: string | number | null | undefined) => {
  const n = numeroDe(t);
  return n === null ? null : Math.round(n);
};

// ---------- Mercado Libre ----------
type AtributoML = { id: string; value_name?: string | null; value_struct?: { number?: number } | null };
export interface ItemML {
  id: string; title?: string; price?: number | null; currency_id?: string; category_id?: string;
  pictures?: { secure_url?: string; url?: string }[]; attributes?: AtributoML[];
  location?: { address_line?: string; neighborhood?: { name?: string }; city?: { name?: string } } | null;
}

export function datosDesdeItemML(item: ItemML, descripcion?: string | null): DatosLink {
  const attr = (id: string) => item.attributes?.find((a) => a.id === id);
  const txt = (id: string) => attr(id)?.value_name?.trim() || null;
  const num = (id: string) => attr(id)?.value_struct?.number ?? numeroDe(txt(id));
  return {
    ...VACIO,
    titulo: item.title?.trim() || null,
    tipo: tipoDeTexto(txt("PROPERTY_TYPE")) ?? tipoDeTexto(item.title),
    operacion: operacionDeTexto(txt("OPERATION")) ?? operacionDeTexto(item.title),
    precio: item.price && item.price > 0 ? item.price : null,
    moneda: item.currency_id === "ARS" ? "ARS" : item.currency_id === "USD" ? "USD" : null,
    expensas: num("MAINTENANCE_FEE"),
    ambientes: entero(num("ROOMS")),
    dormitorios: entero(num("BEDROOMS")),
    banos: entero(num("FULL_BATHROOMS")),
    cocheras: entero(num("PARKING_LOTS")),
    superficie_total: num("TOTAL_AREA"),
    superficie_cubierta: num("COVERED_AREA"),
    direccion: item.location?.address_line?.trim() || null,
    barrio: item.location?.neighborhood?.name?.trim() || null,
    ciudad: item.location?.city?.name?.trim() || null,
    descripcion: descripcion?.trim().slice(0, 3000) || null,
    fotos: (item.pictures ?? []).map((p) => p.secure_url || p.url || "").filter((u) => /^https:\/\//.test(u)).slice(0, 20),
    origen: "Mercado Libre",
  };
}

// ---------- Otras páginas (JSON-LD y og:) ----------
const decodificar = (s: string) => s.replace(/&quot;/g, "\"").replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

function meta(html: string, prop: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  const c = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return c ? decodificar(c).trim() : null;
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- el JSON-LD de cada sitio tiene forma libre */
type Libre = Record<string, any>;
function bloquesJsonLd(html: string): Libre[] {
  const out: Libre[] = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1].trim());
      const lista = Array.isArray(j) ? j : j?.["@graph"] ? j["@graph"] : [j];
      for (const x of lista) if (x && typeof x === "object") out.push(x);
    } catch { /* bloque roto: se ignora */ }
  }
  return out;
}

const imagenes = (v: unknown): string[] => (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === "string" ? x : (x as Libre)?.url ?? (x as Libre)?.contentUrl ?? "")).filter((u: string) => /^https:\/\//.test(u));

/** Datos de una página cualquiera. Lo que no encuentra queda vacío. */
export function datosDesdeHtml(html: string, url: string): DatosLink {
  const ld = bloquesJsonLd(html);
  const con = (k: string) => ld.find((x) => x[k] !== undefined)?.[k];
  const oferta = (() => { const o = con("offers"); return Array.isArray(o) ? o[0] : o; })() as Libre | undefined;
  const dir = con("address") as Libre | string | undefined;
  const titulo = (typeof con("name") === "string" ? con("name") : null) ?? meta(html, "og:title") ?? html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() ?? null;
  const descripcion = (typeof con("description") === "string" ? con("description") : null) ?? meta(html, "og:description") ?? meta(html, "description");
  const texto = `${titulo ?? ""} ${descripcion ?? ""}`;
  const precio = numeroDe(oferta?.price ?? meta(html, "product:price:amount") ?? meta(html, "og:price:amount"));
  const mon = String(oferta?.priceCurrency ?? meta(html, "product:price:currency") ?? "").toUpperCase();
  const moneda: Moneda | null = mon === "USD" || /\bUSD|U\$S/i.test(String(oferta?.price ?? "")) ? "USD" : mon === "ARS" ? "ARS" : /\bUSD\b|U\$S/i.test(texto) ? "USD" : null;
  const fotos = [...imagenes(con("image")), ...imagenes(con("photo")), ...[meta(html, "og:image")].filter((u): u is string => !!u && /^https:\/\//.test(u))];
  const area = con("floorSize") as Libre | undefined;
  const busca = (re: RegExp) => { const m = texto.match(re); return m ? numeroDe(m[1]) : null; };
  const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "la página"; } })();
  return {
    ...VACIO,
    titulo: titulo ? decodificar(titulo).slice(0, 140) : null,
    tipo: tipoDeTexto(String(con("@type") ?? "")) ?? tipoDeTexto(texto),
    operacion: operacionDeTexto(texto),
    precio: precio && precio > 0 ? precio : null,
    moneda,
    ambientes: entero(con("numberOfRooms")) ?? entero(busca(/(\d+)\s*amb/i)) ?? (/monoambiente/i.test(texto) ? 1 : null),
    dormitorios: entero(con("numberOfBedrooms")) ?? entero(busca(/(\d+)\s*dorm/i)),
    banos: entero(con("numberOfBathroomsTotal")) ?? entero(busca(/(\d+)\s*bañ/i)),
    cocheras: entero(busca(/(\d+)\s*cochera/i)),
    superficie_cubierta: numeroDe(area?.value) ?? busca(/(\d+(?:[.,]\d+)?)\s*m(?:²|2|ts)\s*cub/i),
    superficie_total: busca(/(\d+(?:[.,]\d+)?)\s*m(?:²|2|ts)\s*tot/i) ?? busca(/(\d+(?:[.,]\d+)?)\s*m(?:²|2)\b/i),
    direccion: typeof dir === "string" ? dir : dir?.streetAddress ?? null,
    barrio: typeof dir === "object" ? dir?.addressLocality ?? null : null,
    ciudad: typeof dir === "object" ? dir?.addressRegion ?? null : null,
    descripcion: descripcion ? decodificar(descripcion).slice(0, 3000) : null,
    fotos: [...new Set(fotos)].slice(0, 20),
    origen: host,
  };
}

/** Qué campos completó, para mostrarle al asesor. */
export function camposCompletados(d: DatosLink): string[] {
  const out: string[] = [];
  if (d.titulo) out.push("título");
  if (d.tipo) out.push("tipo");
  if (d.operacion) out.push("operación");
  if (d.precio) out.push("precio");
  if (d.ambientes || d.dormitorios || d.banos) out.push("ambientes");
  if (d.superficie_total || d.superficie_cubierta) out.push("m²");
  if (d.barrio || d.ciudad || d.direccion) out.push("ubicación");
  if (d.descripcion) out.push("descripción");
  if (d.fotos.length) out.push(d.fotos.length === 1 ? "1 foto" : `${d.fotos.length} fotos`);
  return out;
}
