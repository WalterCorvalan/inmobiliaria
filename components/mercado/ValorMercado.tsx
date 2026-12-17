"use client";

import { useCallback, useEffect, useState } from "react";
import IconoPanel from "@/components/panel/IconoPanel";
import { SelloPortal } from "@/app/panel/propiedades/TraerDeAviso";
import { POSICION_LABEL, posicionPrecio, type BusquedaMercado, type Comparable, type ResumenMercado } from "@/lib/mercado/precioMercado";

// Valor de mercado de una propiedad (13/12/2026; en Automotora es el "precio de mercado" del CRM de Pfaffen). Busca avisos
// parecidos (mismo tipo, operación y barrio), saca el valor por m² del medio y lo lleva a los metros de esta propiedad.
// Lo usan la ficha de la propiedad, Tasaciones y Presupuestos.

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number, m: string) => (m === "USD" ? `USD ${miles.format(n)}` : `$ ${miles.format(n)}`);
const SITIO_CLAVE: Record<string, string> = { "Mercado Libre": "mercadolibre", Zonaprop: "zonaprop", Argenprop: "argenprop", Properati: "properati" };

export interface ValorUsado { sugerido: number; desde: number; hasta: number; moneda: "USD" | "ARS" }

export default function ValorMercado({ busqueda, precioActual, monedaActual, onUsar, textoUsar = "Usar este valor", compacto }: {
  busqueda: BusquedaMercado; precioActual?: number | null; monedaActual?: string; onUsar?: (v: ValorUsado) => void; textoUsar?: string; compacto?: boolean;
}) {
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const [resumen, setResumen] = useState<ResumenMercado | null>(null);
  const [comparables, setComparables] = useState<Comparable[]>([]);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState("");
  const [verAvisos, setVerAvisos] = useState(false);
  const { tipo, operacion, barrio, m2, ambientes } = busqueda;

  const consultar = useCallback(async () => {
    if (!barrio?.trim()) { setEstado("error"); setError("Cargá el barrio para buscar avisos parecidos."); return; }
    setEstado("cargando");
    const q = new URLSearchParams({ tipo, operacion, barrio, ...(m2 ? { m2: String(m2) } : {}), ...(ambientes ? { ambientes: String(ambientes) } : {}) });
    try {
      const res = await fetch(`/api/panel/mercado?${q}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No se pudo consultar el valor de mercado.");
      setResumen(json.resumen ?? null);
      setComparables(json.comparables ?? []);
      setDemo(!!json.demo);
      setEstado("listo");
    } catch (e) {
      setError((e as Error).message);
      setEstado("error");
    }
  }, [tipo, operacion, barrio, m2, ambientes]);

  // En un timeout para no cambiar el estado dentro del efecto (y para cancelar si cambia la búsqueda antes).
  useEffect(() => { const t = setTimeout(() => void consultar(), 0); return () => clearTimeout(t); }, [consultar]);

  if (estado === "cargando") {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Buscando avisos parecidos">
        <div className="h-20 rounded-xl bg-slate-100 dark:bg-white/[0.06] animate-pulse" />
        <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-white/[0.06] animate-pulse" />)}</div>
      </div>
    );
  }
  if (estado === "error") {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-4 py-6 text-center">
        <p className="text-[13px] text-slate-600 dark:text-slate-300">{error}</p>
        <button type="button" className="im-btn mt-3" onClick={() => void consultar()}>Probar de nuevo</button>
      </div>
    );
  }
  if (!resumen) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-4 py-6 text-center">
        <p className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">No encontramos avisos parecidos</p>
        <p className="mt-1 text-[12.5px] text-slate-500 dark:text-slate-400">Probá cargando los metros o un barrio más conocido.</p>
      </div>
    );
  }

  const pos = precioActual && monedaActual === resumen.moneda ? posicionPrecio(precioActual, resumen) : null;
  // Ubicación del precio actual en la barra del rango (min a max por m² llevado a los metros).
  const minimo = m2 ? resumen.m2Minimo * m2 : null, maximo = m2 ? resumen.m2Maximo * m2 : null;
  const enBarra = (v: number) => (minimo != null && maximo != null && maximo > minimo ? Math.max(0, Math.min(100, ((v - minimo) / (maximo - minimo)) * 100)) : 50);
  const POS_PILL = { barato: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300", en_precio: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", caro: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" } as const;

  return (
    <div>
      <div className="rounded-xl bg-gradient-to-br from-[#F4F7FF] to-white dark:from-white/[0.06] dark:to-transparent border border-[#E6EBF8] dark:border-white/10 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{resumen.valorSugerido ? (operacion === "venta" ? "Valor sugerido para publicar" : "Alquiler sugerido por mes") : "Valor por m² en la zona"}</p>
            <p className="mt-1 text-[28px] font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">{resumen.valorSugerido ? plata(resumen.valorSugerido, resumen.moneda) : `${plata(resumen.m2Mediana, resumen.moneda)} /m²`}</p>
            {resumen.rango && <p className="mt-1.5 text-[12.5px] text-slate-500 dark:text-slate-400">Rango de tasación: {plata(resumen.rango.desde, resumen.moneda)} a {plata(resumen.rango.hasta, resumen.moneda)}</p>}
          </div>
          {pos && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${POS_PILL[pos.posicion]}`}>{POSICION_LABEL[pos.posicion]} ({pos.diferenciaPct > 0 ? "+" : ""}{pos.diferenciaPct} %)</span>}
        </div>
        {minimo != null && maximo != null && (
          <div className="mt-4">
            <div className="relative h-2 rounded-full bg-gradient-to-r from-sky-200 via-emerald-300 to-rose-200 dark:from-sky-500/40 dark:via-emerald-500/40 dark:to-rose-500/40">
              {resumen.valorSugerido && <span className="absolute -top-1 h-4 w-1 rounded-full bg-slate-900 dark:bg-white" style={{ left: `calc(${enBarra(resumen.valorSugerido)}% - 2px)` }} title="Sugerido" />}
              {pos && precioActual && <span className="absolute -top-1.5 h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-white dark:border-[#131316] bg-[var(--marca,#0145F2)] shadow" style={{ left: `${enBarra(precioActual)}%` }} title="Tu precio" />}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400"><span>{plata(Math.round(minimo / 100) * 100, resumen.moneda)}</span>{pos && <span className="font-semibold text-slate-700 dark:text-slate-200">Tu precio: {plata(precioActual!, resumen.moneda)}</span>}<span>{plata(Math.round(maximo / 100) * 100, resumen.moneda)}</span></div>
          </div>
        )}
      </div>

      <div className={`mt-3 grid gap-2 ${compacto ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
        <Mini titulo="m² del medio" valor={plata(resumen.m2Mediana, resumen.moneda)} />
        <Mini titulo="m² más bajo / alto" valor={`${miles.format(resumen.m2Minimo)} / ${miles.format(resumen.m2Maximo)}`} />
        {resumen.cierreEstimado != null && <Mini titulo={operacion === "venta" ? "Suele cerrar en" : "Cierre estimado"} valor={plata(resumen.cierreEstimado, resumen.moneda)} />}
        <Mini titulo="Avisos comparados" valor={String(resumen.cantidad)} detalle={resumen.descartadas ? `${resumen.descartadas} descartados` : undefined} />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {resumen.sitios.map((s) => <span key={s.sitio} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/10 pl-0.5 pr-2.5 py-0.5 text-[11.5px] font-medium text-slate-600 dark:text-slate-300"><SelloPortal sitio={SITIO_CLAVE[s.sitio] ?? "otro"} chico />{s.sitio} · {s.cantidad}</span>)}
        </div>
        <div className="flex gap-2">
          <button type="button" className="im-btn" onClick={() => setVerAvisos((v) => !v)}>{verAvisos ? "Ocultar avisos" : "Ver avisos"}</button>
          {onUsar && resumen.valorSugerido && resumen.rango && <button type="button" className="im-btn primary" onClick={() => onUsar({ sugerido: resumen.valorSugerido!, desde: resumen.rango!.desde, hasta: resumen.rango!.hasta, moneda: resumen.moneda })}>{textoUsar}</button>}
        </div>
      </div>
      {verAvisos && (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-white/[0.06] rounded-xl border border-slate-100 dark:border-white/[0.08] overflow-hidden">
          {comparables.slice(0, 20).map((c, i) => {
            const fila = (
              <>
                <SelloPortal sitio={SITIO_CLAVE[c.sitio] ?? "otro"} chico />
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">{c.titulo}</span><span className="block text-[11.5px] text-slate-500 dark:text-slate-400">{c.m2 ? `${miles.format(c.m2)} m²` : "Sin metros"}{c.m2 ? ` · ${plata(Math.round(c.precio / c.m2), c.moneda)}/m²` : ""}</span></span>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(c.precio, c.moneda)}</span>
              </>
            );
            return <li key={i}>{c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 dark:hover:bg-white/[0.03]">{fila}</a> : <div className="flex items-center gap-3 px-3 py-2">{fila}</div>}</li>;
          })}
        </ul>
      )}
      <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-slate-400"><IconoPanel nombre="ayuda" medida="xs" />{demo ? "Avisos de ejemplo de la demo. Con tu cuenta, se buscan avisos reales." : "Precios publicados, no de cierre. Es una guía: la tasación final la hace el asesor."}</p>
    </div>
  );
}

function Mini({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="rounded-xl border border-slate-100 dark:border-white/[0.08] px-3 py-2.5 min-w-0">
      <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 truncate">{titulo}</p>
      <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-slate-900 dark:text-white truncate">{valor}</p>
      {detalle && <p className="text-[10.5px] text-slate-400 truncate">{detalle}</p>}
    </div>
  );
}
