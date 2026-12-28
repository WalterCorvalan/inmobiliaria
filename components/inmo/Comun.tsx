"use client";
import { useEffect } from "react";
export { CANAL_TEXTO } from "@/lib/panel/dormidos";

// Piezas chicas que comparten Clientes, Recontactos, Mi día y Papeles (28/12/2026).

/** Iniciales en un círculo arena (sin fotos de perfil: no las tenemos de todos los canales). */
export function Iniciales({ nombre, className = "" }: { nombre: string; className?: string }) {
  const ini = nombre.replace(/^@/, "").split(/[\s._]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
  return <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#F0EBE2] text-[#5A5249] text-[12px] font-semibold dark:bg-white/[0.07] dark:text-slate-300 ${className || "w-9 h-9"}`}>{ini}</span>;
}

/** Aviso abajo de la pantalla, con "Deshacer" (nunca alert ni confirm). Se va solo a los 6 segundos. */
export function AvisoDeshacer({ texto, onDeshacer, onCerrar }: { texto: string; onDeshacer?: () => void; onCerrar: () => void }) {
  useEffect(() => { const t = setTimeout(onCerrar, 6000); return () => clearTimeout(t); }, [texto, onCerrar]);
  return (
    <div role="status" className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+92px)] md:bottom-6 z-[70] flex justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-[#15231F] px-4 py-3 text-[13.5px] text-[#F5F1EA] shadow-[0_12px_32px_-12px_rgba(21,35,31,.6)]">
        <span>{texto}</span>
        {onDeshacer && <button type="button" onClick={onDeshacer} className="font-semibold text-[#E2C48C] hover:text-white active:scale-95 transition">Deshacer</button>}
      </div>
    </div>
  );
}

/** Píldora de selección (filtros). */
export function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition active:scale-95 ${activo ? "bg-[#15231F] text-[#F5F1EA] dark:bg-[#F5F1EA] dark:text-[#15231F]" : "bg-white text-slate-600 border border-[#EDE7DD] hover:text-slate-900 dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300"}`}>
      {children}
    </button>
  );
}
