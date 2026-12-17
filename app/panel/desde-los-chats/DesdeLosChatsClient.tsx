"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import { Cifra, FONDOS, Pill, Vacio } from "@/components/inmo/PlataUI";
import { CANAL_LABEL, TIPOS_ITEM, TIPO_ITEM_LABEL, resumenItems, type ItemChat, type TipoItem } from "@/lib/chats/desdeLosChats";
import IconoPanel from "@/components/panel/IconoPanel";
import { linkWhatsapp } from "@/lib/presupuestos/presupuesto";

const ICONO_CANAL: Record<string, string> = {
  whatsapp: "/icons/panel/whatsapp.png", instagram: "/icons/panel/instagram.png", messenger: "/icons/panel/messenger.png", rodi: "/icons/panel/rodi.png", web: "/icons/panel/contenido-sitio.png",
};
const ICONO_TIPO: Record<TipoItem, string> = {
  visita: "/icons/panel/visitas.png", tasacion: "/icons/panel/peritajes.png", busqueda: "/icons/panel/oportunidades.png", presupuesto: "/icons/panel/cotizaciones.png", solicitud: "/icons/panel/contenido-sitio.png",
};
const COLOR_ESTADO: Record<string, "verde" | "ambar" | "rojo" | "azul" | "gris"> = {
  nueva: "azul", Pendiente: "ambar", pendiente: "ambar", borrador: "ambar", activa: "azul", visita: "azul", tasada: "ambar",
  Confirmada: "verde", confirmada: "verde", Realizada: "verde", realizada: "verde", captada: "verde", aceptado: "verde", enviado: "azul", contactada: "verde", convertida: "verde",
  perdida: "gris", perdido: "gris", descartada: "gris", Cancelada: "gris", cancelada: "gris", vencido: "gris",
};
const ESTADO_TEXTO: Record<string, string> = { nueva: "Nueva", borrador: "Borrador", activa: "Buscando", tasada: "Tasada", captada: "Captada", aceptado: "Aceptado", enviado: "Enviado", contactada: "Contactada", descartada: "Descartada", perdida: "Perdida", visita: "Visita agendada" };
const hace = (iso: string) => {
  const h = Math.floor((Date.now() - Date.parse(iso)) / 3_600_000);
  return h < 1 ? "recién" : h < 24 ? `hace ${h} h` : h < 48 ? "ayer" : `hace ${Math.floor(h / 24)} días`;
};

export default function DesdeLosChatsClient({ items: iniciales, aviso }: { items: ItemChat[]; aviso: string | null }) {
  const [items, setItems] = useState(iniciales);
  const [filtro, setFiltro] = useState<TipoItem | "todo">("todo");
  const r = useMemo(() => resumenItems(items), [items]);
  const lista = filtro === "todo" ? items : items.filter((i) => i.tipo === filtro);

  const marcarSolicitud = async (it: ItemChat, estado: "contactada" | "descartada") => {
    const { error } = await supabase2.from("solicitudes_web").update({ estado, updated_at: new Date().toISOString() }).eq("id", it.id);
    if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
    setItems((prev) => prev.map((x) => (x.id === it.id && x.tipo === "solicitud" ? { ...x, estado } : x)));
    toast(estado === "contactada" ? "Marcada como contactada" : "Descartada", "success");
  };

  return (
    <div className="im-page">
      <p className="text-[13.5px] text-slate-600 dark:text-slate-400 max-w-2xl mb-4">Lo que el bot dejó armado cuando le pasó la charla a un asesor, y los pedidos que llegan por el formulario de la web. Entrá a cada uno para seguirlo, o mirá la charla completa.</p>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Cifra icono="/icons/panel/mensajes.png" fondo={FONDOS.azul} titulo="Últimos 7 días" valor={r.recientes} detalle={`${r.total} en los últimos 60 días`} />
        <Cifra icono="/icons/panel/visitas.png" fondo={FONDOS.violeta} titulo="Visitas que agendó" valor={r.porTipo.visita} detalle="Ya están en la agenda" />
        <Cifra icono="/icons/panel/peritajes.png" fondo={FONDOS.ambar} titulo="Dueños para tasar" valor={r.porTipo.tasacion + items.filter((i) => i.tipo === "solicitud" && i.titulo.startsWith("Quiere tasar")).length} detalle="Cartera nueva" />
        <Cifra icono="/icons/panel/oportunidades.png" fondo={FONDOS.verde} titulo="Búsquedas guardadas" valor={r.porTipo.busqueda} detalle="Te avisa si entra algo que sirve" />
      </div>

      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] mb-3" role="tablist">
        {(["todo", ...TIPOS_ITEM] as const).map((t) => {
          const n = t === "todo" ? r.total : r.porTipo[t];
          return <button key={t} type="button" role="tab" aria-selected={filtro === t} onClick={() => setFiltro(t)} className={`shrink-0 h-8 px-3 rounded-full text-[12.5px] font-semibold border ${filtro === t ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900" : "bg-white dark:bg-[#111] border-[#E4E6EB] dark:border-white/10 text-slate-600 dark:text-slate-300"}`}>{t === "todo" ? "Todo" : TIPO_ITEM_LABEL[t]} <span className="tabular-nums opacity-60">{n}</span></button>;
        })}
      </div>

      <div className="rounded-xl bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08] overflow-hidden">
        {lista.length === 0 ? <Vacio titulo="Nada por acá todavía" texto="Cuando el bot derive una charla con una visita, una tasación o una búsqueda, aparece en esta lista." /> : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {lista.map((it) => {
              const wa = it.telefono ? linkWhatsapp(it.telefono, `Hola ${it.cliente.split(" ")[0]}, te escribo de la inmobiliaria.`) : null;
              return (
                <li key={`${it.tipo}-${it.id}`} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3.5">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="relative shrink-0 w-10 h-10 rounded-xl bg-[#F3F5F8] dark:bg-white/[0.06] grid place-items-center">
                      <IconoPanel src={ICONO_TIPO[it.tipo]} alt="" className="w-6 h-6" />
                      {ICONO_CANAL[it.canal] && <IconoPanel src={ICONO_CANAL[it.canal]} alt={CANAL_LABEL[it.canal] ?? it.canal} className="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full ring-2 ring-white dark:ring-[#131316]" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">{it.titulo}</p>
                      <p className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate">{it.cliente}{it.detalle ? ` · ${it.detalle}` : ""}</p>
                      <p className="mt-0.5 text-[11.5px] text-slate-400">{CANAL_LABEL[it.canal] ?? it.canal} · {hace(it.fecha)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end pl-[52px] sm:pl-0">
                    <Pill color={COLOR_ESTADO[it.estado] ?? "gris"}>{ESTADO_TEXTO[it.estado] ?? it.estado}</Pill>
                    {it.tipo === "solicitud" && it.estado === "nueva" && <>
                      <button type="button" className="im-btn !py-1.5 !text-[12px]" onClick={() => void marcarSolicitud(it, "contactada")}>Ya lo contacté</button>
                      <button type="button" className="im-btn !py-1.5 !text-[12px]" onClick={() => void marcarSolicitud(it, "descartada")}>Descartar</button>
                    </>}
                    {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="im-btn !py-1.5 !text-[12px]"><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />Escribir</a>}
                    {it.hrefCharla && <Link href={it.hrefCharla} className="im-btn !py-1.5 !text-[12px]">Ver la charla</Link>}
                    {it.tipo !== "solicitud" && it.tipo !== "busqueda" && <Link href={it.href} className="im-btn primary !py-1.5 !text-[12px]">Abrir</Link>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
