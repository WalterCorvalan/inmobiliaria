"use client";

// "Traer los datos de un link" (13/12/2026, como en Stock de Automotora): se pega el link de un aviso y se completa el
// formulario. Solo completa lo que está vacío, salvo las fotos, que se suman hasta el tope. El asesor revisa antes de guardar.
import { useState } from "react";
import IconoPanel from "@/components/panel/IconoPanel";
import type { DatosLink } from "@/lib/propiedades/traerDeLink";

export default function TraerDatos({ onTraidos }: { onTraidos: (d: DatosLink) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [link, setLink] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState("");

  const traer = async () => {
    if (!link.trim()) { setError("Pegá el link del aviso."); return; }
    setCargando(true);
    setError("");
    setListo("");
    try {
      const r = await fetch("/api/panel/propiedades/traer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.datos) { setError(j.error || "No se pudo traer el aviso."); return; }
      onTraidos(j.datos as DatosLink);
      setListo(j.completados?.length ? `Listo. Se completó: ${j.completados.join(", ")}. Revisá antes de guardar.` : "No encontramos datos en ese aviso.");
    } catch {
      setError("No se pudo traer el aviso. Revisá la conexión.");
    } finally {
      setCargando(false);
    }
  };

  if (!abierto) {
    return (
      <div className="im-field full">
        <button type="button" onClick={() => setAbierto(true)} className="flex w-full items-center gap-2.5 rounded-lg border border-dashed border-slate-200 dark:border-white/[0.12] px-3 py-2.5 text-left text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
          <IconoPanel src="/icons/panel/contenido-sitio.png" alt="" className="w-5 h-5" />
          Traer los datos de un aviso
          <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">(Mercado Libre, Zonaprop, Argenprop…)</span>
        </button>
      </div>
    );
  }
  return (
    <div className="im-field full rounded-lg border border-slate-100 dark:border-white/[0.08] p-3">
      <label htmlFor="pr-link">Link del aviso</label>
      <div style={{ display: "flex", gap: 8 }}>
        <input id="pr-link" className="im-input" style={{ flex: 1, minWidth: 0 }} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." inputMode="url" autoFocus
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); traer(); } }} />
        <button type="button" className="im-btn primary" onClick={traer} disabled={cargando}>{cargando ? "Trayendo..." : "Traer"}</button>
      </div>
      {error && <p className="mt-2 text-[12.5px] text-rose-600 dark:text-rose-400" role="alert">{error}</p>}
      {listo && <p className="mt-2 text-[12.5px] text-emerald-700 dark:text-emerald-400">{listo}</p>}
    </div>
  );
}
