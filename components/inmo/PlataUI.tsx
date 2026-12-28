import Link from "next/link";
import type { ReactNode } from "react";

// Piezas de las pantallas de plata y de equipo (Reservas, Operaciones, Finanzas, Comisiones, Papeles, Reportes...).
// 28/12/2026: con la identidad propia de Inmobiliaria, minimalista como el Inicio: tarjeta marfil con borde arena, título en
// Urbanist, números grandes y sin cuadraditos de color. `icono` y `fondo` se aceptan por compatibilidad pero ya no se dibujan.

export const CAJA = "rounded-[20px] bg-white border border-[#EDE7DD] dark:bg-[#18211D] dark:border-white/[0.06]";

export function Tarjeta({ titulo, extra, href, verTodo, className = "", children }: { titulo: string; icono?: string; extra?: ReactNode; href?: string; verTodo?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`overflow-hidden ${CAJA} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 md:px-5">
        <h2 className="inmo-display text-[17px] md:text-[18px] text-slate-900 dark:text-white">{titulo}</h2>
        <div className="flex items-center gap-3">
          {extra}
          {href && verTodo && <Link href={href} className="shrink-0 text-[12.5px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">{verTodo}</Link>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Número grande con su nombre arriba y una línea de detalle abajo. */
export function Cifra({ titulo, valor, detalle, tono, extra }: { icono?: string; fondo?: string; titulo: string; valor: ReactNode; detalle?: ReactNode; tono?: "ok" | "mal"; extra?: ReactNode }) {
  return (
    <div className={`${CAJA} p-4 md:p-5 min-w-0`}>
      <p className="text-[12.5px] font-medium leading-snug text-slate-500 dark:text-slate-400 line-clamp-2">{titulo}</p>
      <p className={`inmo-cifra mt-2 text-[22px] sm:text-[28px] leading-none tabular-nums whitespace-nowrap ${tono === "mal" ? "text-rose-600 dark:text-rose-400" : tono === "ok" ? "text-[#1F6B57] dark:text-emerald-300" : "text-slate-900 dark:text-white"}`}>{valor}</p>
      {(detalle || extra) && (
        <div className="mt-2.5 flex items-end justify-between gap-2 min-h-[20px]">
          <p className="line-clamp-2 sm:truncate text-[12px] text-slate-500 dark:text-slate-400">{detalle}</p>
          {extra && <span className="hidden sm:block">{extra}</span>}
        </div>
      )}
    </div>
  );
}

const PILL: Record<string, string> = {
  verde: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
  ambar: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
  rojo: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30",
  azul: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30",
  gris: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/10",
  violeta: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30",
};
export function Pill({ color, children }: { color: keyof typeof PILL; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${PILL[color]}`}>{children}</span>;
}

export function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="inmo-display text-[16px] text-slate-800 dark:text-slate-100">{titulo}</p>
      <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{texto}</p>
    </div>
  );
}

/** Pestañas subrayadas con su número. */
export function Pestanas<T extends string>({ valor, opciones, onCambio, etiqueta }: { valor: T; opciones: { id: T; texto: string; n?: number }[]; onCambio: (v: T) => void; etiqueta: string }) {
  return (
    <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] border-b border-[#F0EBE2] dark:border-white/[0.06] px-3 md:px-4" role="tablist" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={valor === o.id} onClick={() => onCambio(o.id)}
          className={`shrink-0 -mb-px px-3 py-2.5 text-[13px] font-semibold border-b-2 transition-colors ${valor === o.id ? "border-[var(--marca)] text-slate-900 dark:text-white" : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"}`}>
          {o.texto}{o.n !== undefined && <span className="ml-1.5 text-[11px] font-medium tabular-nums text-slate-400">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

export const FONDOS = {
  azul: "bg-sky-50 dark:bg-sky-500/15",
  verde: "bg-emerald-50 dark:bg-emerald-500/15",
  ambar: "bg-amber-50 dark:bg-amber-500/15",
  rosa: "bg-rose-50 dark:bg-rose-500/15",
  violeta: "bg-violet-50 dark:bg-violet-500/15",
  gris: "bg-slate-100 dark:bg-white/10",
};
