"use client";

// Tarjeta "Valor de mercado" (13/12/2026, como el precio de mercado de Automotora): la propiedad contra las parecidas de la
// cartera por precio por m². Cuentas en lib/mercado/valorMercado.ts.
import { ALCANCE_LABEL, POSICION_LABEL, type ValorMercado as Valor } from "@/lib/mercado/valorMercado";
import { Tarjeta } from "@/components/inmo/PlataUI";

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number, m: string) => (m === "USD" ? `USD ${miles.format(n)}` : `$ ${miles.format(n)}`);
const COLOR = {
  barata: "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  en_precio: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  cara: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
} as const;

export default function ValorMercado({ valor, moneda, precio, onAbrir }: { valor: Valor | null; moneda: string; precio: number | null; onAbrir?: (id: string) => void }) {
  if (!valor) {
    return (
      <Tarjeta titulo="Valor de mercado" icono="/icons/panel/reportes.png">
        <p className="px-4 py-4 md:px-5 text-[13px] text-slate-500 dark:text-slate-400">Todavía no hay propiedades parecidas con precio y metros para comparar. Cargá los m² y el barrio de tu cartera y aparece solo.</p>
      </Tarjeta>
    );
  }
  // Barra: dónde cae el precio entre el mínimo y el máximo por m² de las parecidas.
  const m2Propio = valor.estimado && valor.m2Mediana ? (precio ?? 0) / (valor.estimado / valor.m2Mediana) : null;
  const rango = Math.max(1, valor.m2Max - valor.m2Min);
  const pos = (n: number) => Math.min(100, Math.max(0, ((n - valor.m2Min) / rango) * 100));
  return (
    <Tarjeta titulo="Valor de mercado" icono="/icons/panel/reportes.png" extra={valor.posicion && <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${COLOR[valor.posicion]}`}>{POSICION_LABEL[valor.posicion]}</span>}>
      <div className="px-4 py-4 md:px-5 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Valor estimado</p>
            <p className="text-[20px] font-bold tabular-nums text-slate-900 dark:text-white">{valor.estimado ? plata(valor.estimado, moneda) : "—"}</p>
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Precio por m²</p>
            <p className="text-[20px] font-bold tabular-nums text-slate-900 dark:text-white">{plata(valor.m2Mediana, moneda)}</p>
          </div>
        </div>
        {valor.m2Max > valor.m2Min && (
          <div aria-hidden>
            <div className="relative h-2 rounded-full bg-gradient-to-r from-sky-200 via-emerald-200 to-amber-200 dark:from-sky-500/30 dark:via-emerald-500/30 dark:to-amber-500/30">
              <span className="absolute -top-1 h-4 w-0.5 rounded bg-slate-400" style={{ left: `${pos(valor.m2Mediana)}%` }} />
              {m2Propio !== null && <span className="absolute -top-1.5 h-5 w-5 -translate-x-1/2 rounded-full border-2 border-white bg-slate-900 shadow dark:border-[#131316] dark:bg-white" style={{ left: `${pos(m2Propio)}%` }} />}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400"><span>{plata(valor.m2Min, moneda)}/m²</span><span>{plata(valor.m2Max, moneda)}/m²</span></div>
          </div>
        )}
        <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
          {valor.diferenciaPct !== null
            ? `Su precio está ${Math.abs(valor.diferenciaPct).toLocaleString("es-AR")} % ${valor.diferenciaPct >= 0 ? "arriba" : "abajo"} del valor de ${valor.cantidad} ${valor.cantidad === 1 ? "propiedad parecida" : "propiedades parecidas"} ${ALCANCE_LABEL[valor.alcance]}${valor.zona ? ` (${valor.zona})` : ""}.`
            : `Comparada con ${valor.cantidad} ${valor.cantidad === 1 ? "propiedad parecida" : "propiedades parecidas"} ${ALCANCE_LABEL[valor.alcance]}. Cargá los m² para ver el valor estimado.`}
        </p>
        {valor.comparables.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100 dark:divide-white/[0.06] dark:border-white/[0.08]">
            {valor.comparables.slice(0, 5).map((c, i) => (
              <li key={c.id ?? i}>
                <button type="button" disabled={!onAbrir || !c.id} onClick={() => c.id && onAbrir?.(c.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left enabled:hover:bg-slate-50 dark:enabled:hover:bg-white/[0.03]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-slate-800 dark:text-slate-100">{c.titulo ?? "Propiedad"}</span>
                    <span className="block text-[11.5px] text-slate-500 dark:text-slate-400">{[c.barrio, `${miles.format(c.m2)} m²`, c.estado && c.estado !== "disponible" ? c.estado : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-[12.5px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(Number(c.precio), moneda)}</span>
                    <span className="block text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{plata(Math.round(c.precioM2), moneda)}/m²</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Tarjeta>
  );
}
