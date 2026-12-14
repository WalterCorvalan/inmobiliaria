// Lado servidor de "Traer los datos de un link" (13/12/2026). Mercado Libre por su API pública; las demás páginas se bajan
// (hasta 1,5 MB, 10 segundos) y se leen con lib/propiedades/traerDeLink.ts. Algunos portales bloquean a los servidores:
// en ese caso se avisa y el asesor carga a mano.
import { datosDesdeHtml, datosDesdeItemML, idMercadoLibre, linkValido, type DatosLink, type ItemML } from "./traerDeLink";

export class ErrorTraer extends Error {}

const TOPE_BYTES = 1_500_000;

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000), headers: process.env.ML_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.ML_ACCESS_TOKEN}` } : {} });
  if (r.status === 404) throw new ErrorTraer("No encontramos esa publicación en Mercado Libre.");
  if (!r.ok) throw new ErrorTraer("Mercado Libre no respondió. Probá de nuevo en un rato o cargala a mano.");
  return (await r.json()) as T;
}

export async function traerDeLink(texto: string): Promise<DatosLink> {
  const ml = idMercadoLibre(texto);
  if (ml) {
    const item = await json<ItemML>(`https://api.mercadolibre.com/items/${ml}`);
    const desc = await json<{ plain_text?: string }>(`https://api.mercadolibre.com/items/${ml}/description`).catch(() => ({ plain_text: "" }));
    return datosDesdeItemML(item, desc.plain_text);
  }
  const url = linkValido(texto);
  if (!url) throw new ErrorTraer("Pegá el link completo del aviso (empieza con https://).");
  let r: Response;
  try {
    r = await fetch(url, { redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "Mozilla/5.0 (compatible; InmobiliariaCRM/1.0)", Accept: "text/html" } });
  } catch {
    throw new ErrorTraer("No pudimos abrir esa página. Probá de nuevo o cargala a mano.");
  }
  if (r.status === 403 || r.status === 429) throw new ErrorTraer("Esa página no deja leer sus avisos desde afuera. Cargala a mano o pegá el link de Mercado Libre.");
  if (!r.ok) throw new ErrorTraer("Esa página no respondió bien. Revisá el link.");
  const tipo = r.headers.get("content-type") ?? "";
  if (!tipo.includes("html")) throw new ErrorTraer("Ese link no es una página de un aviso.");
  const html = (await r.text()).slice(0, TOPE_BYTES);
  const d = datosDesdeHtml(html, r.url || url.toString());
  if (!d.titulo && !d.precio && !d.fotos.length) throw new ErrorTraer("No encontramos datos del aviso en esa página. Cargala a mano.");
  return d;
}
