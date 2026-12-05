"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_FOTOS, MAX_MB_FOTO, TIPOS_FOTO, errorUrlFoto, lugarParaFotos, moverFoto, type FotoEnEdicion } from "@/lib/propiedades/propiedades";

// Fotos de la propiedad (hasta 20): se suben desde la compu o el celular, o se pega la dirección de una foto publicada.
// La primera es la portada (la que se ve en la lista y la que manda el bot). Las flechas cambian el orden.
// Cada foto se achica en el navegador antes de subirla (lado mayor 1920 px), así sube rápido y ocupa poco.

const LADO_MAXIMO = 1920;

/** Achica la foto a JPG. Si el navegador no la puede leer, devuelve el error para mostrar. */
async function achicar(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo).catch(() => null);
  if (!imagen) throw new Error(`No se pudo leer "${archivo.name}". Probá con una foto JPG o PNG.`);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error(`No se pudo preparar "${archivo.name}".`);
  return blob;
}

/** Pide la dirección firmada y sube la foto. En la demo no se sube: la foto queda solo en esta pantalla. */
async function subir(blob: Blob): Promise<string> {
  const res = await fetch("/api/panel/propiedades/foto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: "image/jpeg" }) });
  const datos = await res.json().catch(() => ({}));
  if (datos?.demo) return URL.createObjectURL(blob);
  if (!res.ok || !datos?.uploadUrl) throw new Error(datos?.error || "No se pudo subir la foto.");
  const put = await fetch(datos.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
  if (!put.ok) throw new Error("La foto no se pudo guardar. Probá de nuevo.");
  return datos.publicUrl as string;
}

function IconoSubir() {
  return (
    <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
      <rect x="5" y="11" width="38" height="29" rx="7" fill="var(--im-brand)" opacity=".16" />
      <path d="M13 33l7.5-8.5a2 2 0 0 1 3 0L28 29.5l3.3-3.4a2 2 0 0 1 2.9 0L39 31v2a3 3 0 0 1-3 3H12a3 3 0 0 1-2-.8z" fill="var(--im-brand)" opacity=".55" />
      <circle cx="31" cy="19" r="3.2" fill="#F59E0B" />
      <circle cx="38" cy="10" r="8" fill="var(--im-brand)" />
      <path d="M38 6.2v7.6M34.2 10H41.8" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function FotosEditor({ fotos, onCambio, onOcupado }: { fotos: FotoEnEdicion[]; onCambio: (f: FotoEnEdicion[]) => void; onOcupado: (ocupado: boolean) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(0);
  const [error, setError] = useState("");
  const [pegando, setPegando] = useState(false);
  const [url, setUrl] = useState("");
  const lugar = lugarParaFotos(fotos.length);
  // La lista "viva" para que las fotos que terminan de subir no pisen las que se movieron o borraron mientras tanto.
  const actual = useRef(fotos);
  useEffect(() => { actual.current = fotos; }, [fotos]);

  const elegir = async (lista: FileList | null) => {
    if (!lista?.length) return;
    setError("");
    const archivos = Array.from(lista);
    const entran = archivos.slice(0, lugarParaFotos(actual.current.length));
    const avisos: string[] = [];
    if (archivos.length > entran.length) avisos.push(`Entran hasta ${MAX_FOTOS} fotos: se agregaron ${entran.length}.`);
    setSubiendo((n) => n + entran.length);
    onOcupado(true);
    for (const archivo of entran) {
      try {
        if (!TIPOS_FOTO[archivo.type]) throw new Error(`"${archivo.name}" no es una foto JPG, PNG o WebP.`);
        if (archivo.size > MAX_MB_FOTO * 1024 * 1024) throw new Error(`"${archivo.name}" pesa más de ${MAX_MB_FOTO} MB.`);
        const nueva = await subir(await achicar(archivo));
        actual.current = [...actual.current, { url: nueva }];
        onCambio(actual.current);
      } catch (e) {
        avisos.push((e as Error).message);
      } finally {
        setSubiendo((n) => n - 1);
      }
    }
    onOcupado(false);
    if (entrada.current) entrada.current.value = "";
    if (avisos.length) setError(avisos.join(" "));
  };

  const agregarUrl = () => {
    const problema = errorUrlFoto(url);
    if (problema) { setError(problema); return; }
    if (!lugar) { setError(`Ya tenés ${MAX_FOTOS} fotos. Borrá alguna para sumar otra.`); return; }
    onCambio([...fotos, { url: url.trim() }]);
    setUrl("");
    setPegando(false);
    setError("");
  };

  return (
    <div className="im-fotos">
      <div className="im-fotos-h">
        <span className="im-label">Fotos <b>{fotos.length}/{MAX_FOTOS}</b></span>
        <span className="im-fotos-ayuda">La primera es la portada. Ordenalas con las flechas o tocá ★.</span>
      </div>
      <div className="im-fotos-grilla">
        {fotos.map((f, i) => (
          <figure key={f.id ?? f.url} className={i === 0 ? "portada" : ""}>
            {/* eslint-disable-next-line @next/next/no-img-element -- fotos de R2 o pegadas: sin optimizador de imágenes */}
            <img src={f.url} alt={i === 0 ? "Portada" : `Foto ${i + 1}`} loading="lazy" />
            {i === 0 && <span className="im-fotos-badge">Portada</span>}
            <button type="button" className="im-fotos-sacar" aria-label={`Sacar la foto ${i + 1}`} onClick={() => onCambio(fotos.filter((_, j) => j !== i))}>×</button>
            <figcaption>
              <button type="button" aria-label={`Mover la foto ${i + 1} antes`} disabled={i === 0} onClick={() => onCambio(moverFoto(fotos, i, i - 1))}>‹</button>
              {i > 0 && <button type="button" className="estrella" aria-label={`Usar la foto ${i + 1} de portada`} title="Usar de portada" onClick={() => onCambio(moverFoto(fotos, i, 0))}>★</button>}
              <button type="button" aria-label={`Mover la foto ${i + 1} después`} disabled={i === fotos.length - 1} onClick={() => onCambio(moverFoto(fotos, i, i + 1))}>›</button>
            </figcaption>
          </figure>
        ))}
        {Array.from({ length: subiendo }, (_, i) => <div key={`s${i}`} className="im-fotos-cargando" aria-label="Subiendo foto"><span /></div>)}
        {lugar > subiendo && (
          <button type="button" className="im-fotos-subir" onClick={() => entrada.current?.click()}>
            <IconoSubir />
            <strong>{fotos.length ? "Sumar fotos" : "Subir fotos"}</strong>
            <small>Hasta {lugar - subiendo} más</small>
          </button>
        )}
      </div>
      <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => elegir(e.target.files)} />
      {pegando ? (
        <div className="im-fotos-pegar">
          <input className="im-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." aria-label="Dirección de la foto" autoFocus
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregarUrl(); } }} />
          <button type="button" className="im-btn" onClick={agregarUrl}>Agregar</button>
        </div>
      ) : lugar > 0 && (
        <button type="button" className="im-fotos-link" onClick={() => setPegando(true)}>O pegá la dirección de una foto ya publicada</button>
      )}
      {error && <div className="im-error" role="alert">{error}</div>}
    </div>
  );
}
