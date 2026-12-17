// Consultas a portales para el valor de mercado y para traer un aviso a Propiedades (13/12/2026). Solo servidor.
// Mercado Libre: API pública (si hay token en ML_ACCESS_TOKEN lo usa; sin token, Mercado Libre a veces limita y se avisa).
// Zonaprop, Argenprop y Properati: se leen los datos que la página comparte (título, foto y descripción). Solo esos sitios.
import { comparableDesdeML, textoBusqueda, type BusquedaMercado, type Comparable } from "./precioMercado";
import { datosDesdeHtml, datosDesdeItemML, sitioDelLink, idDePublicacion, type DatosTraidos, type ItemML } from "@/lib/propiedades/traerDeLink";

const API = "https://api.mercadolibre.com";
/** Categoría "Inmuebles" de Mercado Libre Argentina. */
export const CATEGORIA_INMUEBLES_ML = "MLA1459";

export class ErrorPortal extends Error {}

async function pedirML<T>(ruta: string): Promise<T> {
  const t = process.env.ML_ACCESS_TOKEN;
  const r = await fetch(`${API}${ruta}`, { headers: t ? { Authorization: `Bearer ${t}` } : {}, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (r.status === 401 || r.status === 403) throw new ErrorPortal("Mercado Libre no dejó hacer la consulta sin una cuenta conectada. Probá de nuevo en un rato.");
  if (r.status === 404) throw new ErrorPortal("No encontramos esa publicación en Mercado Libre.");
  if (!r.ok) throw new ErrorPortal("Mercado Libre no respondió. Probá de nuevo en un rato.");
  return (await r.json()) as T;
}

/** Publicaciones parecidas en Mercado Libre (hasta 50). */
export async function buscarComparablesML(b: BusquedaMercado): Promise<Comparable[]> {
  const q = encodeURIComponent(textoBusqueda(b));
  const json = await pedirML<{ results?: Parameters<typeof comparableDesdeML>[0][] }>(`/sites/MLA/search?category=${CATEGORIA_INMUEBLES_ML}&q=${q}&limit=50`);
  return (json.results ?? []).map(comparableDesdeML).filter((c): c is Comparable => c !== null);
}

/** Trae el aviso de un portal con sus fotos y su descripción, listo para el formulario de la propiedad. */
export async function traerAviso(link: string): Promise<DatosTraidos> {
  const sitio = sitioDelLink(link);
  if (!sitio) throw new ErrorPortal("Pegá el link de un aviso de Mercado Libre, Zonaprop, Argenprop o Properati.");
  if (sitio === "mercadolibre") {
    const id = idDePublicacion(link);
    if (!id) throw new ErrorPortal("No encontramos el número de la publicación (empieza con MLA).");
    const item = await pedirML<ItemML>(`/items/${id}`);
    const desc = await pedirML<{ plain_text?: string }>(`/items/${id}/description`).catch(() => ({ plain_text: "" }));
    return datosDesdeItemML(item, desc.plain_text);
  }
  const r = await fetch(link, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; InmobiliariaCRM/1.0)", Accept: "text/html" }, redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  // Después de las redirecciones, tiene que seguir siendo el mismo portal.
  if (!r || !r.ok || sitioDelLink(r.url || link) !== sitio) throw new ErrorPortal("El portal no dejó leer el aviso. Copiá los datos a mano o probá con el link de Mercado Libre.");
  const html = (await r.text()).slice(0, 600_000);
  const datos = datosDesdeHtml(html, sitio, link);
  if (!datos) throw new ErrorPortal("No pudimos leer los datos de ese aviso.");
  return datos;
}
