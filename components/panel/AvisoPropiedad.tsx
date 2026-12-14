"use client";

// Los textos del aviso de una propiedad para copiar (13/12/2026): portales, Instagram y WhatsApp. Cuentas en lib/marketing.
import { useState } from "react";
import CopiarTexto from "@/components/panel/CopiarTexto";
import Segmento from "@/components/inmo/Segmento";
import { armarAviso, faltantesAviso } from "@/lib/marketing/marketing";
import type { Propiedad } from "@/lib/propiedades/propiedades";

const CANALES = [["portal", "Portales"], ["instagram", "Instagram"], ["whatsapp", "WhatsApp"]] as const;

export default function AvisoPropiedad({ propiedad, empresa, compacto = false }: { propiedad: Propiedad; empresa?: string | null; compacto?: boolean }) {
  const [canal, setCanal] = useState<(typeof CANALES)[number][0]>("portal");
  const aviso = armarAviso(propiedad, { nombre: empresa });
  const texto = aviso[canal];
  const faltan = faltantesAviso(propiedad);
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmento valor={canal} opciones={CANALES.map(([k, t]) => [k, t])} onCambio={(v) => setCanal(v as typeof canal)} etiqueta="Dónde se publica" />
        <CopiarTexto texto={canal === "portal" ? `${aviso.titulo}\n\n${texto}` : texto} etiqueta="Copiar texto" />
      </div>
      {canal === "portal" && <p className="text-[13px] font-semibold text-slate-900 dark:text-white">{aviso.titulo}</p>}
      <pre className={`whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-sans text-[12.5px] leading-relaxed text-slate-700 dark:bg-white/[0.04] dark:text-slate-200 ${compacto ? "max-h-40 overflow-auto" : ""}`}>{texto}</pre>
      {faltan.length > 0 && <p className="text-[12px] text-amber-700 dark:text-amber-400">Para que rinda mejor: {faltan.join(", ")}.</p>}
    </div>
  );
}
