"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Cifra, FONDOS, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { SelloPortal } from "../propiedades/TraerDeAviso";
import { ALERTA_AVISO_LABEL, PORTAL_LABEL, alertaAviso, costoPorLead, masConsultadas, tasaConsulta, type PasoEmbudo, type Portal } from "@/lib/marketing/marketing";

export interface AvisoFila {
  id: string; propiedad_id: string; portal: Portal; url: string | null; estado: "publicado" | "pausado" | "finalizado";
  costo_mensual: number | null; visitas: number; consultas: number; contactos: number; publicado_at: string;
}
interface Prop { id: string; codigo: string | null; titulo: string; barrio: string | null; estado: string; precio: number | null; moneda: string; operacion: string }

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const COLORES = ["#0145F2", "#7C5CFC", "#12B886", "#F59F00", "#E8590C", "#94A3B8", "#0EA5E9", "#D6336C"];
const dias = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
type Pest = "resumen" | "avisos";

export default function MarketingClient({ pasos, vistas, canales, avisos, propiedades, visitasPorPropiedad, aviso }: {
  pasos: PasoEmbudo[]; vistas: number; canales: { canal: string; cantidad: number; pct: number }[]; avisos: AvisoFila[]; propiedades: Prop[]; visitasPorPropiedad: Record<string, number>; aviso: string | null;
}) {
  const [pest, setPest] = useState<Pest>("resumen");
  const prop = useMemo(() => new Map(propiedades.map((p) => [p.id, p])), [propiedades]);
  const activos = avisos.filter((a) => a.estado === "publicado");
  const gastoMes = activos.reduce((s, a) => s + (a.costo_mensual ?? 0), 0);
  const consultasAvisos = avisos.reduce((s, a) => s + a.consultas + a.contactos, 0);
  const alertas = activos.map((a) => ({ a, al: alertaAviso({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos, dias: dias(a.publicado_at) }) }));
  const conProblema = alertas.filter((x) => x.al === "sin_visitas" || x.al === "mirado_sin_consultas").length;

  const porPortal = useMemo(() => {
    const m = new Map<Portal, { avisos: number; vistas: number; consultas: number; gasto: number }>();
    for (const a of avisos) {
      const x = m.get(a.portal) ?? { avisos: 0, vistas: 0, consultas: 0, gasto: 0 };
      x.avisos++; x.vistas += a.visitas; x.consultas += a.consultas + a.contactos; if (a.estado === "publicado") x.gasto += a.costo_mensual ?? 0;
      m.set(a.portal, x);
    }
    return [...m.entries()].map(([portal, x]) => ({ portal, ...x, cpl: costoPorLead(x.gasto, x.consultas), tasa: tasaConsulta({ visitas: x.vistas, preguntas: x.consultas, contactos: 0 }) })).sort((a, b) => b.consultas - a.consultas);
  }, [avisos]);

  const consultasPorProp: Record<string, number> = {};
  for (const a of avisos) consultasPorProp[a.propiedad_id] = (consultasPorProp[a.propiedad_id] ?? 0) + a.consultas + a.contactos;
  const top = masConsultadas(propiedades.filter((p) => p.estado !== "vendida" && p.estado !== "alquilada"), consultasPorProp, 5);
  const maxPaso = Math.max(1, ...pasos.map((p) => p.cantidad));
  const totalCanales = canales.reduce((s, c) => s + c.cantidad, 0);

  return (
    <div className="im-page">
      {aviso && <div className="im-error" role="alert">{aviso}</div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Cifra icono="/icons/panel/leads.png" fondo={FONDOS.azul} titulo="Interesados en 30 días" valor={miles.format(totalCanales)} detalle={canales[0] ? `La mayoría por ${canales[0].canal}` : "Todavía ninguno"} />
        <Cifra icono="/icons/panel/marketing.png" fondo={FONDOS.violeta} titulo="Avisos publicados" valor={activos.length} detalle={`${miles.format(consultasAvisos)} consultas en total`} />
        <Cifra icono="/icons/panel/finanzas.png" fondo={FONDOS.verde} titulo="Gasto en portales por mes" valor={`$ ${miles.format(gastoMes)}`} detalle={consultasAvisos && gastoMes ? `$ ${miles.format(Math.round(gastoMes / consultasAvisos))} por consulta` : "Cargalo en cada aviso"} />
        <Cifra icono="/icons/panel/alertas.png" fondo={FONDOS.ambar} titulo="Avisos para revisar" valor={conProblema} detalle={conProblema ? "Poca gente o pocas consultas" : "Todos andan bien"} tono={conProblema ? "mal" : "ok"} />
      </div>

      <div className="mb-4 flex gap-1 border-b border-[#E6E7EE] dark:border-white/10" role="tablist" aria-label="Marketing">
        {([["resumen", "Resumen"], ["avisos", "Avisos"]] as const).map(([v, t]) => {
          const activa = pest === v;
          return (
            <button key={v} type="button" role="tab" aria-selected={activa} onClick={() => setPest(v)} className={`relative flex items-center gap-2 px-3 pb-2.5 pt-1 text-[13.5px] font-semibold ${activa ? "text-slate-900 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"}`}>
              {t}{v === "avisos" && <span className={`rounded-full px-2 py-px text-[11px] tabular-nums ${activa ? "bg-[var(--marca,#0145F2)] text-white" : "bg-slate-100 text-slate-500 dark:bg-white/10"}`}>{avisos.length}</span>}
              {activa && <span className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full bg-[var(--marca,#0145F2)]" />}
            </button>
          );
        })}
      </div>

      {pest === "resumen" ? (
        <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4">
          <Tarjeta titulo="De la consulta a la firma · 30 días" icono="/icons/panel/reportes.png">
            <div className="p-4 md:p-5 space-y-3.5">
              {vistas > 0 && <p className="text-[12.5px] text-slate-500 dark:text-slate-400 -mt-0.5">Tus avisos suman <b className="text-slate-800 dark:text-slate-100">{miles.format(vistas)}</b> vistas en los portales.</p>}
              {pasos.map((p, i) => (
                <div key={p.clave}>
                  <div className="flex items-baseline justify-between gap-2 text-[13px]"><span className="font-medium text-slate-700 dark:text-slate-200">{p.texto}</span>
                    <span className="tabular-nums"><b className="text-slate-900 dark:text-white text-[15px]">{miles.format(p.cantidad)}</b>{p.conversion != null && <span className="ml-2 text-[11.5px] text-slate-500">{String(p.conversion).replace(".", ",")} %</span>}</span></div>
                  <div className="mt-1.5 h-3 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(2, (p.cantidad / maxPaso) * 100)}%`, background: `linear-gradient(90deg, var(--marca,#0145F2), color-mix(in srgb, var(--marca,#0145F2) ${100 - i * 15}%, #7C5CFC))` }} /></div>
                </div>
              ))}
            </div>
          </Tarjeta>
          <Tarjeta titulo="De dónde vienen" icono="/icons/panel/mensajes.png">
            <div className="p-4 md:p-5">{canales.length === 0 ? <p className="text-[13px] text-slate-500">Todavía no entraron interesados en estos 30 días.</p> : <>
              <div className="flex h-3 rounded-full overflow-hidden mb-3">{canales.map((c, i) => <span key={c.canal} style={{ width: `${c.pct}%`, background: COLORES[i % COLORES.length] }} />)}</div>
              <ul className="space-y-2">{canales.map((c, i) => <li key={c.canal} className="flex items-center justify-between gap-2 text-[13px]"><span className="flex items-center gap-2 text-slate-700 dark:text-slate-200"><span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORES[i % COLORES.length] }} />{c.canal}</span><span className="tabular-nums text-slate-500"><b className="text-slate-900 dark:text-white">{c.cantidad}</b> · {String(c.pct).replace(".", ",")} %</span></li>)}</ul>
            </>}</div>
          </Tarjeta>
          <Tarjeta titulo="Cuánto rinde cada portal" icono="/icons/panel/marketing.png">
            <div className="px-4 md:px-5 py-2">{porPortal.length === 0 ? <p className="py-2 text-[13px] text-slate-500">Sumá los avisos desde la ficha de cada propiedad, en la pestaña Avisos.</p> : (
              <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">{porPortal.map((x) => (
                <li key={x.portal} className="flex items-center gap-3 py-2.5">
                  <SelloPortal sitio={x.portal} />
                  <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-slate-900 dark:text-white">{PORTAL_LABEL[x.portal]}</p><p className="text-[12px] text-slate-500">{x.avisos} avisos · {miles.format(x.vistas)} vistas · {String(x.tasa).replace(".", ",")} consultas c/100</p></div>
                  <div className="text-right"><p className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{miles.format(x.consultas)}</p><p className="text-[11.5px] text-slate-500">{x.cpl != null ? `$ ${miles.format(x.cpl)} c/u` : "consultas"}</p></div>
                </li>))}</ul>
            )}</div>
          </Tarjeta>
          <Tarjeta titulo="Las más consultadas" icono="/icons/panel/oportunidades.png">
            <div className="p-4 md:p-5">{top.length === 0 ? <p className="text-[13px] text-slate-500">Cuando tus avisos tengan consultas, acá ves cuáles atraen más.</p> : (
              <ol className="space-y-2.5">{top.map((p, i) => (
                <li key={p.id}><Link href={`/panel/propiedades/${p.id}`} className="flex items-center gap-3 group">
                  <span className="w-6 h-6 shrink-0 rounded-full bg-slate-100 dark:bg-white/10 grid place-items-center text-[11.5px] font-bold text-slate-600 dark:text-slate-300">{i + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-semibold text-slate-900 dark:text-white truncate group-hover:underline">{p.titulo}</span><span className="block text-[12px] text-slate-500 truncate">{[p.codigo, p.barrio].filter(Boolean).join(" · ")}{visitasPorPropiedad[p.id] ? ` · ${visitasPorPropiedad[p.id]} ${visitasPorPropiedad[p.id] === 1 ? "visita" : "visitas"}` : ""}</span></span>
                  <span className="text-right"><span className="block text-[13.5px] font-semibold tabular-nums text-slate-900 dark:text-white">{p.consultas}</span><span className="block text-[11px] text-slate-500">consultas</span></span>
                </Link></li>))}</ol>
            )}</div>
          </Tarjeta>
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08] overflow-hidden">
          {avisos.length === 0 ? <Vacio titulo="Sin avisos cargados" texto="Entrá a una propiedad y en la pestaña Avisos sumá dónde está publicada, con sus vistas y consultas." /> : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {[...alertas, ...avisos.filter((a) => a.estado !== "publicado").map((a) => ({ a, al: null }))].map(({ a, al }) => {
                const p = prop.get(a.propiedad_id);
                return (
                  <li key={a.id}><Link href={`/panel/propiedades/${a.propiedad_id}`} className="flex flex-wrap sm:flex-nowrap items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                    <SelloPortal sitio={a.portal} />
                    <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">{p?.titulo ?? "Propiedad"}</p><p className="text-[12px] text-slate-500 truncate">{PORTAL_LABEL[a.portal]} · {dias(a.publicado_at)} días{p?.codigo ? ` · ${p.codigo}` : ""}</p></div>
                    <div className="flex items-center gap-4 text-[12px] text-slate-500 tabular-nums"><span><b className="text-slate-900 dark:text-white text-[13.5px]">{miles.format(a.visitas)}</b> vistas</span><span><b className="text-slate-900 dark:text-white text-[13.5px]">{a.consultas + a.contactos}</b> consultas</span></div>
                    <span className="w-full sm:w-auto sm:min-w-[170px] sm:text-right">
                      {a.estado !== "publicado" ? <Pill color="gris">{a.estado === "pausado" ? "Pausado" : "Finalizado"}</Pill>
                        : al === "rinde_bien" ? <Pill color="verde">{ALERTA_AVISO_LABEL.rinde_bien}</Pill>
                        : al ? <span className="text-[12px] font-medium text-amber-700 dark:text-amber-300">{ALERTA_AVISO_LABEL[al]}</span>
                        : <Pill color="azul">Publicado</Pill>}
                    </span>
                  </Link></li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
