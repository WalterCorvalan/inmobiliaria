"use client";

import { useState } from "react";
import { mostrarToast as toast } from "@/lib/toast";
import type { DatosTraidos } from "@/lib/propiedades/traerDeLink";

// Traer los datos y las fotos de un aviso con un botón (13/12/2026; en Automotora es el "aviso a stock" del CRM de Pfaffen).
// El asesor pega el link del aviso (Mercado Libre, Zonaprop, Argenprop o Properati) y el formulario se completa solo.
// No guarda nada: el asesor revisa y después toca "Crear propiedad".

/** Cuadraditos con el color de cada portal (letras, no logos copiados). */
export function SelloPortal({ sitio, chico }: { sitio: string; chico?: boolean }) {
  const SELLOS: Record<string, [string, string]> = {
    mercadolibre: ["ML", "bg-[#FFE600] text-[#2D3277]"], zonaprop: ["ZP", "bg-[#FF6B00] text-white"], argenprop: ["AP", "bg-[#0E6CC4] text-white"],
    properati: ["PR", "bg-[#7B3FE4] text-white"], instagram: ["IG", "bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white"],
    facebook: ["FB", "bg-[#1877F2] text-white"], web: ["W", "bg-slate-800 text-white"], otro: ["•", "bg-slate-200 text-slate-600"],
  };
  const [txt, cls] = SELLOS[sitio] ?? SELLOS.otro;
  return <span aria-hidden="true" className={`${chico ? "w-6 h-6 text-[9px] rounded-md" : "w-8 h-8 text-[10.5px] rounded-lg"} shrink-0 grid place-items-center font-extrabold tracking-tight shadow-[inset_0_-2px_0_rgba(0,0,0,.08)] ${cls}`}>{txt}</span>;
}

export default function TraerDeAviso({ onTraidos }: { onTraidos: (d: DatosTraidos) => void }) {
  const [link, setLink] = useState("");
  const [trayendo, setTrayendo] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState<string[] | null>(null);

  const traer = async () => {
    if (!link.trim()) { setError("Pegá el link del aviso."); return; }
    setTrayendo(true);
    setError("");
    setListo(null);
    try {
      const res = await fetch("/api/panel/propiedades/traer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link: link.trim() }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.datos) throw new Error(json?.error || "No se pudo traer el aviso.");
      onTraidos(json.datos as DatosTraidos);
      setListo(json.completados ?? []);
      toast("Listo: revisá los datos y guardá", "success");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTrayendo(false);
    }
  };

  return (
    <div className="im-field full rounded-xl border border-dashed border-[#D9DCE3] dark:border-white/15 bg-[#F8F9FB] dark:bg-white/[0.03] p-3">
      <div className="flex items-center gap-2.5">
        <span className="flex -space-x-1.5">{["mercadolibre", "zonaprop", "argenprop"].map((s) => <SelloPortal key={s} sitio={s} chico />)}</span>
        <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 leading-tight">¿Ya está publicada en un portal?<span className="block text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Pegá el link y traemos los datos y las fotos.</span></p>
      </div>
      <div className="mt-2.5 flex gap-2">
        <input className="im-input" style={{ flex: 1, minWidth: 0 }} inputMode="url" aria-label="Link del aviso" placeholder="https://www.zonaprop.com.ar/propiedades/..." value={link}
          onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void traer(); } }} />
        <button type="button" className="im-btn primary shrink-0" onClick={traer} disabled={trayendo}>{trayendo ? "Trayendo..." : "Traer"}</button>
      </div>
      {error && <p className="mt-2 text-[12px] font-medium text-rose-600 dark:text-rose-400" role="alert">{error}</p>}
      {listo && listo.length > 0 && <p className="mt-2 text-[12px] font-medium text-emerald-700 dark:text-emerald-400">Se completó: {listo.join(", ")}.</p>}
    </div>
  );
}
