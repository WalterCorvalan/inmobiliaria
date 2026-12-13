"use client";

// "Clientes que la buscan" en la ficha de una propiedad (cruce automático, 7/12/2026): las búsquedas de los leads a las que
// esta propiedad les sirve, con su puntaje y un botón para avisarle a cada uno por WhatsApp.
// Cuentas en lib/propiedades/cruce.ts; tabla busquedas_lead (migraciones/sql_014_busquedas_lead.sql).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase2 } from "@/lib/supabase/client";
import IconoPanel from "@/components/panel/IconoPanel";
import { IconoWhatsapp } from "@/components/ui/IconosCanales";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import { interesadosEnPropiedad, mensajeOpciones, resumenBusqueda, tonoPuntaje, type BusquedaLead } from "@/lib/propiedades/cruce";

type Fila = BusquedaLead & { id: string; lead_origen: string; lead_id: string; lead_nombre: string | null; lead_telefono: string | null };
const COLOR = { alto: "#0E9F6E", medio: "#2563EB", bajo: "#D97706" } as const;

export default function InteresadosPropiedad({ propiedad }: { propiedad: Propiedad }) {
  const [busquedas, setBusquedas] = useState<Fila[] | null>(null);

  useEffect(() => {
    let vivo = true;
    supabase2.from("busquedas_lead").select("*").eq("activa", true).eq("operacion", propiedad.operacion).limit(2000)
      .then(({ data }) => { if (vivo) setBusquedas((data as Fila[] | null) ?? []); });
    return () => { vivo = false; };
  }, [propiedad.operacion]);

  const interesados = useMemo(() => (busquedas ? interesadosEnPropiedad(propiedad, busquedas) : []), [busquedas, propiedad]);
  if (!busquedas || interesados.length === 0) return null;

  return (
    <div className="im-field full rounded-2xl border border-[#E8E9ED] dark:border-white/10 bg-[#FAFAFB] dark:bg-white/[0.03] p-3">
      <p className="flex items-center gap-2 text-[13px] font-bold text-slate-900 dark:text-white">
        <IconoPanel nombre="oportunidades" medida="sm" />
        {interesados.length === 1 ? "1 cliente la está buscando" : `${interesados.length} clientes la están buscando`}
      </p>
      <ul className="mt-2 divide-y divide-[#EEEFF2] dark:divide-white/[0.07]">
        {interesados.slice(0, 5).map(({ busqueda: b, coincidencia: c }) => {
          const tel = (b.lead_telefono || "").replace(/\D/g, "");
          const wa = tel ? `https://wa.me/${tel}?text=${encodeURIComponent(mensajeOpciones(b.lead_nombre, [propiedad]))}` : null;
          const color = COLOR[tonoPuntaje(c.puntaje)];
          return (
            <li key={b.id} className="flex items-center gap-2.5 py-2">
              <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full text-[11px] font-extrabold tabular-nums" style={{ color, background: `${color}14`, boxShadow: `inset 0 0 0 2px ${color}` }}>{c.puntaje}</span>
              <Link href={`/panel/leads?lead=${b.lead_id}&origen=${b.lead_origen}`} className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-slate-900 dark:text-white truncate">{b.lead_nombre || "Cliente sin nombre"}</span>
                <span className="block text-[11.5px] text-slate-500 dark:text-slate-400 truncate">{resumenBusqueda(b).slice(1).join(" · ")}</span>
              </Link>
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" aria-label={`Avisarle a ${b.lead_nombre || "el cliente"} por WhatsApp`}
                  className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-[#25D366] text-white hover:bg-[#1ebe5a]"><IconoWhatsapp className="w-4 h-4" /></a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
