"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import IconoPanel from "@/components/panel/IconoPanel";
import { Cifra, FONDOS, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { CANAL_LABEL, resumenDesdeChats, type ItemDesdeChat, type TipoDesdeChat } from "@/lib/desdeChats/desdeChats";
import { haceCuanto } from "@/lib/panel/inicio";

const PLURAL: Record<TipoDesdeChat, string> = { visita: "Visitas", tasacion: "Tasaciones", busqueda: "Búsquedas", presupuesto: "Presupuestos" };
const ICONO: Record<TipoDesdeChat, string> = { visita: "/icons/panel/calendario.png", tasacion: "/icons/panel/peritajes.png", busqueda: "/icons/panel/oportunidades.png", presupuesto: "/icons/panel/cotizaciones.png" };
const ICONO_CANAL: Record<string, string> = { whatsapp: "/icons/panel/whatsapp.png", instagram: "/icons/panel/instagram.png", messenger: "/icons/panel/messenger.png", rodi: "/icons/panel/contenido-sitio.png" };
const COLOR_ESTADO = (e: string): "verde" | "ambar" | "azul" | "gris" | "violeta" => {
  const s = e.toLowerCase();
  if (["confirmada", "asistió", "captada", "aceptado", "activa"].includes(s)) return "verde";
  if (["cancelada", "perdida", "rechazado", "pausada"].includes(s)) return "gris";
  if (["enviado", "visitada"].includes(s)) return "azul";
  if (s === "entregada") return "violeta";
  return "ambar";
};
const ESTADO_TXT: Record<string, string> = { pendiente: "Para visitar", borrador: "Borrador", enviado: "Enviado", aceptado: "Aceptado", rechazado: "No avanzó", activa: "Buscando", pausada: "Pausada", visitada: "Visitada", entregada: "Entregada", captada: "La tomamos", perdida: "No la tomamos" };

export default function DesdeChatsClient({ items }: { items: ItemDesdeChat[] }) {
  const [tipo, setTipo] = useState<TipoDesdeChat | "todos">("todos");
  const [canal, setCanal] = useState<string>("todos");
  const [ahora] = useState(() => new Date());
  const r = useMemo(() => resumenDesdeChats(items, ahora), [items, ahora]);
  const canales = useMemo(() => [...new Set(items.map((i) => i.canal))], [items]);
  const visibles = items.filter((i) => (tipo === "todos" || i.tipo === tipo) && (canal === "todos" || i.canal === canal));

  return (
    <div className="im-page">
      <div className="im-head">
        <div><h1>Desde los chats</h1><p>Lo que el bot dejó armado en las charlas: visitas, tasaciones, búsquedas y presupuestos. Cada uno con su charla y la pantalla donde se sigue.</p></div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/calendario.png" fondo={FONDOS.azul} titulo="Visitas" valor={r.porTipo.visita} detalle="Agendadas por el bot" />
        <Cifra icono="/icons/panel/peritajes.png" fondo={FONDOS.violeta} titulo="Tasaciones" valor={r.porTipo.tasacion} detalle="Dueños que quieren vender o alquilar" />
        <Cifra icono="/icons/panel/oportunidades.png" fondo={FONDOS.verde} titulo="Búsquedas" valor={r.porTipo.busqueda} detalle="Entran solas al cruce con la cartera" />
        <Cifra icono="/icons/panel/cotizaciones.png" fondo={FONDOS.rosa} titulo="Presupuestos" valor={r.porTipo.presupuesto} detalle={`${r.recientes} cosas nuevas en 7 días`} />
      </div>

      <Tarjeta titulo="Todo lo que entró" icono="/icons/panel/mensajes.png">
        <div className="flex flex-wrap items-center gap-2 px-4 pt-3 md:px-5">
          <div className="im-chips" role="group" aria-label="Qué mostrar">
            {(["todos", "visita", "tasacion", "busqueda", "presupuesto"] as const).map((t) => (
              <button key={t} type="button" className="im-chip" aria-pressed={tipo === t} onClick={() => setTipo(t)}>{t === "todos" ? `Todo (${items.length})` : `${PLURAL[t]} (${r.porTipo[t]})`}</button>
            ))}
          </div>
          {canales.length > 1 && (
            <select className="im-input ml-auto" style={{ width: "auto", padding: "6px 10px" }} value={canal} onChange={(e) => setCanal(e.target.value)} aria-label="Canal">
              <option value="todos">Todos los canales</option>
              {canales.map((c) => <option key={c} value={c}>{CANAL_LABEL[c] ?? c}</option>)}
            </select>
          )}
        </div>
        {visibles.length === 0 ? (
          <Vacio titulo="Todavía no entró nada por acá" texto="Cuando el bot pasa una charla a un asesor, deja armada la visita, la tasación, la búsqueda o el presupuesto. Va a aparecer en esta lista." />
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibles.map((i) => {
              const tel = (i.telefono || "").replace(/\D/g, "");
              return (
                <li key={`${i.tipo}-${i.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-5">
                  <span className="relative flex w-10 h-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 dark:bg-white/[0.05]">
                    <IconoPanel src={ICONO[i.tipo]} alt="" className="w-5 h-5" />
                    {ICONO_CANAL[i.canal] && <span className="absolute -right-1 -bottom-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-white shadow ring-1 ring-slate-100 dark:bg-[#1c1c20] dark:ring-white/10"><IconoPanel src={ICONO_CANAL[i.canal]} alt="" className="w-3 h-3" /></span>}
                  </span>
                  <Link href={i.href} className="min-w-0 flex-1 basis-[220px]">
                    <span className="block truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{i.titulo}</span>
                    <span className="block truncate text-[12.5px] text-slate-500 dark:text-slate-400">{i.cliente} · {CANAL_LABEL[i.canal] ?? i.canal}{i.detalle ? ` · ${i.detalle}` : ""}</span>
                  </Link>
                  <span className="w-[86px] shrink-0 text-[12px] text-slate-500 dark:text-slate-400">{haceCuanto(i.fecha, ahora)}</span>
                  <span className="w-[110px] shrink-0"><Pill color={COLOR_ESTADO(i.estado)}>{ESTADO_TXT[i.estado] ?? i.estado}</Pill></span>
                  <div className="flex flex-wrap gap-1.5 md:ml-auto">
                    {i.hrefCharla && <Link href={i.hrefCharla} className="im-btn" style={{ height: 30, fontSize: 12.5 }}>Ver la charla</Link>}
                    {tel && <a href={`https://wa.me/${tel}`} target="_blank" rel="noopener noreferrer" className="im-btn" style={{ height: 30, fontSize: 12.5 }}><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-3.5 h-3.5" />WhatsApp</a>}
                    <Link href={i.href} className="im-btn primary" style={{ height: 30, fontSize: 12.5 }}>Seguir</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}
