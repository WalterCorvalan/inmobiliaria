"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import FotoPropiedad from "@/components/inmo/FotoPropiedad";
import Segmento from "@/components/inmo/Segmento";
import { Cifra, FONDOS, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import AvisoPropiedad from "@/components/panel/AvisoPropiedad";
import { costoPorLead, embudo, faltantesAviso, masConsultadas, porCanal, sinConsultas } from "@/lib/marketing/marketing";
import { PORTAL_LABEL, costoPorConsulta, tasaConsulta, type Portal } from "@/lib/marketing/avisosPortal";
import { SelloPortal } from "@/components/panel/ficha/ExtrasFicha";
import { formatearPrecio, type Propiedad } from "@/lib/propiedades/propiedades";

export interface DatosMarketing {
  canales: string[]; charlas: number; visitas: number; reservas: number; operaciones: number;
  propiedades: Propiedad[]; consultas: Record<string, number>;
  /** Avisos en cada portal (sql_019), para "Cuánto rinde cada portal". */
  avisos: { portal: Portal; estado: string; visitas: number; consultas: number; contactos: number; costo_mensual: number | null }[];
}
export interface Campana {
  id: string; nombre: string; canal: string; inversion: number; desde: string; hasta: string | null; leads: number; operaciones: number; estado: "planificada" | "activa" | "pausada" | "terminada"; notas: string | null;
}

const PESTANAS = [["resumen", "Resumen"], ["campanas", "Campañas"], ["avisos", "Avisos"]] as const;
type Pestana = (typeof PESTANAS)[number][0];
const CANALES_CAMPANA: [string, string][] = [["instagram", "Instagram"], ["facebook", "Facebook"], ["google", "Google"], ["portales", "Portales"], ["mercadolibre", "Mercado Libre"], ["whatsapp", "WhatsApp"], ["otro", "Otro"]];
const ESTADO_CAMPANA: Record<Campana["estado"], [string, "gris" | "verde" | "ambar" | "azul"]> = { planificada: ["Planificada", "gris"], activa: ["Activa", "verde"], pausada: ["Pausada", "ambar"], terminada: ["Terminada", "azul"] };
const COLOR_CANAL: Record<string, string> = { WhatsApp: "#25D366", Instagram: "#E1306C", Messenger: "#0084FF", "Chat de la web": "#6366F1", "Cargado a mano": "#94A3B8" };
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const pesos = (n: number) => `$ ${miles.format(n)}`;
const fecha = (f: string | null) => (f ? new Date(`${f}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "") : "");

export default function MarketingClient({ datos, campanas, hoy, aviso, empresa }: { datos: DatosMarketing; campanas: Campana[]; hoy: string; aviso: string | null; empresa: string | null }) {
  const [pestana, setPestana] = useState<Pestana>("resumen");
  return (
    <div className="im-page">
      <div className="im-head">
        <div><h1>Marketing</h1><p>De dónde vienen tus clientes, cuánto te cuesta cada uno y el aviso de cada propiedad listo para publicar.</p></div>
      </div>
      <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] border-b border-[#E6E7EE] dark:border-white/10" role="tablist" aria-label="Secciones de marketing">
        {PESTANAS.map(([k, t]) => {
          const activa = pestana === k;
          return (
            <button key={k} type="button" role="tab" aria-selected={activa} onClick={() => setPestana(k)}
              className={`relative shrink-0 px-3 pb-2.5 pt-1 text-[14px] font-semibold whitespace-nowrap ${activa ? "text-slate-900 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"}`}>
              {t}{activa && <span className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full bg-[var(--im-brand,#2563eb)]" />}
            </button>
          );
        })}
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}
      {pestana === "resumen" && <Resumen datos={datos} campanas={campanas} onAvisos={() => setPestana("avisos")} />}
      {pestana === "campanas" && <Campanas iniciales={campanas} hoy={hoy} />}
      {pestana === "avisos" && <Avisos propiedades={datos.propiedades} empresa={empresa} />}
    </div>
  );
}

function Resumen({ datos, campanas, onAvisos }: { datos: DatosMarketing; campanas: Campana[]; onAvisos: () => void }) {
  const canales = porCanal(datos.canales);
  const pasos = embudo([
    { clave: "charlas", texto: "Charlas", cantidad: datos.charlas },
    { clave: "visitas", texto: "Visitas", cantidad: datos.visitas },
    { clave: "reservas", texto: "Reservas", cantidad: datos.reservas },
    { clave: "operaciones", texto: "Operaciones", cantidad: datos.operaciones },
  ]);
  const inversion = campanas.reduce((a, c) => a + Number(c.inversion || 0), 0);
  const leadsCamp = campanas.reduce((a, c) => a + Number(c.leads || 0), 0);
  const cpl = costoPorLead(inversion, leadsCamp);
  const [ahora] = useState(() => new Date());
  const top = masConsultadas(datos.propiedades, datos.consultas);
  const frias = sinConsultas(datos.propiedades, datos.consultas, ahora).slice(0, 5);
  const max = Math.max(1, ...pasos.map((p) => p.cantidad));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/mensajes.png" fondo={FONDOS.azul} titulo="Charlas (90 días)" valor={datos.charlas} detalle={canales[0] ? `La mayoría por ${canales[0].canal}` : "Todavía ninguna"} />
        <Cifra icono="/icons/panel/calendario.png" fondo={FONDOS.violeta} titulo="Visitas" valor={datos.visitas} detalle={datos.charlas ? `${Math.round((datos.visitas / datos.charlas) * 100)} % de las charlas` : "—"} />
        <Cifra icono="/icons/panel/ventas.png" fondo={FONDOS.verde} titulo="Operaciones" valor={datos.operaciones} detalle={`${datos.reservas} reservas en el camino`} />
        <Cifra icono="/icons/panel/marketing.png" fondo={FONDOS.rosa} titulo="Costo por lead" valor={cpl === null ? "—" : pesos(cpl)} detalle={inversion ? `${pesos(inversion)} invertidos` : "Cargá tus campañas"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta titulo="De dónde vienen" icono="/icons/panel/leads.png">
          {canales.length === 0 ? <Vacio titulo="Sin charlas todavía" texto="Cuando entren mensajes por WhatsApp, Instagram, Messenger o el chat de la web, vas a ver de dónde viene cada uno." /> : (
            <ul className="space-y-3 px-4 py-4 md:px-5">
              {canales.map((c) => (
                <li key={c.canal}>
                  <div className="flex justify-between text-[13px]"><span className="font-medium text-slate-800 dark:text-slate-100">{c.canal}</span><span className="tabular-nums text-slate-500 dark:text-slate-400">{c.cantidad} · {String(c.pct).replace(".", ",")} %</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-white/[0.06]"><div className="h-2 rounded-full" style={{ width: `${c.pct}%`, background: COLOR_CANAL[c.canal] ?? "#64748B" }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
        <Tarjeta titulo="De la charla a la operación" icono="/icons/panel/oportunidades.png">
          <ul className="space-y-3 px-4 py-4 md:px-5">
            {pasos.map((p) => (
              <li key={p.clave}>
                <div className="flex justify-between text-[13px]"><span className="font-medium text-slate-800 dark:text-slate-100">{p.texto}</span><span className="tabular-nums text-slate-500 dark:text-slate-400">{p.cantidad}{p.conversion !== null ? ` · ${String(p.conversion).replace(".", ",")} % del paso anterior` : ""}</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-white/[0.06]"><div className="h-2 rounded-full bg-[var(--im-brand,#2563eb)]" style={{ width: `${(p.cantidad / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Tarjeta>
        <RindePortal avisos={datos.avisos} />
        <Tarjeta titulo="Las más consultadas" icono="/icons/panel/reportes.png">
          {top.length === 0 ? <p className="px-4 py-4 md:px-5 text-[13px] text-slate-500 dark:text-slate-400">Cuando pidan visitas o reserven, vas a ver qué propiedades llaman más.</p> : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {top.map((p) => <FilaPropiedad key={p.id} p={p} extra={`${p.consultas} ${p.consultas === 1 ? "consulta" : "consultas"}`} />)}
            </ul>
          )}
        </Tarjeta>
        <Tarjeta titulo="Sin consultas hace más de 30 días" icono="/icons/panel/alertas.png" extra={frias.length > 0 && <button type="button" onClick={onAvisos} className="text-[12.5px] font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300">Mejorar avisos →</button>}>
          {frias.length === 0 ? <p className="px-4 py-4 md:px-5 text-[13px] text-slate-500 dark:text-slate-400">Bien: todas las propiedades publicadas tuvieron movimiento en el último mes.</p> : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {frias.map((p) => { const f = faltantesAviso(p); return <FilaPropiedad key={p.id} p={p} extra={f.length ? f[0] : "Revisá el precio"} tono="ambar" />; })}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}

/** Por portal: avisos, vistas, consultas y lo que cuesta cada consulta (con lo que se paga por mes en los avisos activos). */
function RindePortal({ avisos }: { avisos: DatosMarketing["avisos"] }) {
  const m = new Map<Portal, { avisos: number; vistas: number; consultas: number; gasto: number }>();
  for (const a of avisos) {
    const x = m.get(a.portal) ?? { avisos: 0, vistas: 0, consultas: 0, gasto: 0 };
    x.avisos++; x.vistas += a.visitas; x.consultas += a.consultas + a.contactos; if (a.estado === "publicado") x.gasto += Number(a.costo_mensual ?? 0);
    m.set(a.portal, x);
  }
  const filas = [...m.entries()].map(([portal, x]) => ({ portal, ...x, cpc: costoPorConsulta(x.gasto, x.consultas), tasa: tasaConsulta({ visitas: x.vistas, preguntas: x.consultas, contactos: 0 }) })).sort((a, b) => b.consultas - a.consultas);
  const gasto = filas.reduce((s, f) => s + f.gasto, 0);
  return (
    <Tarjeta className="lg:col-span-2" titulo="Cuánto rinde cada portal" icono="/icons/panel/marketing.png" extra={gasto > 0 ? <span className="text-[12px] text-slate-500 dark:text-slate-400">{pesos(gasto)} por mes</span> : undefined}>
      {filas.length === 0 ? <p className="px-4 py-4 md:px-5 text-[13px] text-slate-500 dark:text-slate-400">Entrá a una propiedad y en Avisos en portales sumá dónde está publicada, con sus vistas y consultas.</p> : (
        <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
          {filas.map((f) => (
            <li key={f.portal} className="flex items-center gap-3 px-4 py-2.5 md:px-5">
              <SelloPortal sitio={f.portal} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-slate-900 dark:text-white">{PORTAL_LABEL[f.portal]}</span>
                <span className="block truncate text-[12px] text-slate-500 dark:text-slate-400">{f.avisos} {f.avisos === 1 ? "aviso" : "avisos"} · {miles.format(f.vistas)} vistas · {String(f.tasa).replace(".", ",")} consultas c/100</span>
              </span>
              <span className="text-right">
                <span className="block text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{miles.format(f.consultas)}</span>
                <span className="block text-[11.5px] text-slate-500 dark:text-slate-400">{f.cpc !== null ? `${pesos(f.cpc)} c/u` : "consultas"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}

function FilaPropiedad({ p, extra, tono }: { p: Propiedad; extra: string; tono?: "ambar" }) {
  const { monto, sufijo } = formatearPrecio(p);
  return (
    <li>
      <Link href={`/panel/propiedades/${p.id}`} className="flex items-center gap-3 px-4 py-2.5 md:px-5 hover:bg-slate-50 dark:hover:bg-white/[0.03]">
        <span className="w-[56px] shrink-0 overflow-hidden rounded-md [&_.im-photo]:aspect-[4/3]"><FotoPropiedad propiedad={p} sinCartel /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-slate-900 dark:text-white">{p.titulo}</span>
          <span className="block truncate text-[12px] text-slate-500 dark:text-slate-400">{[p.barrio, `${monto}${sufijo}`].filter(Boolean).join(" · ")}</span>
        </span>
        <span className={`shrink-0 text-[12px] font-semibold ${tono === "ambar" ? "text-amber-700 dark:text-amber-400" : "text-slate-700 dark:text-slate-200"}`}>{extra}</span>
      </Link>
    </li>
  );
}

function Avisos({ propiedades, empresa }: { propiedades: Propiedad[]; empresa: string | null }) {
  const [abierta, setAbierta] = useState<string | null>(propiedades[0]?.id ?? null);
  if (!propiedades.length) return <Tarjeta titulo="Avisos" icono="/icons/panel/marketing.png"><Vacio titulo="No hay propiedades publicadas" texto="Cargá una propiedad disponible y acá vas a tener su aviso listo para copiar." /></Tarjeta>;
  return (
    <Tarjeta titulo="Avisos de cada propiedad" icono="/icons/panel/marketing.png">
      <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
        {propiedades.map((p) => {
          const falta = faltantesAviso(p);
          const { monto, sufijo } = formatearPrecio(p);
          const open = abierta === p.id;
          return (
            <li key={p.id}>
              <button type="button" aria-expanded={open} onClick={() => setAbierta(open ? null : p.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left md:px-5 hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                <span className="w-[56px] shrink-0 overflow-hidden rounded-md [&_.im-photo]:aspect-[4/3]"><FotoPropiedad propiedad={p} sinCartel /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-slate-900 dark:text-white">{p.titulo}</span>
                  <span className="block truncate text-[12px] text-slate-500 dark:text-slate-400">{[p.barrio, `${monto}${sufijo}`, p.codigo].filter(Boolean).join(" · ")}</span>
                </span>
                {falta.length === 0 ? <Pill color="verde">Completo</Pill> : <Pill color="ambar">{falta.length === 1 ? falta[0] : `Le faltan ${falta.length} cosas`}</Pill>}
                <span className={`text-slate-400 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>›</span>
              </button>
              {open && <div className="px-4 pb-4 md:px-5"><AvisoPropiedad propiedad={p} empresa={empresa} compacto /></div>}
            </li>
          );
        })}
      </ul>
    </Tarjeta>
  );
}

function Campanas({ iniciales, hoy }: { iniciales: Campana[]; hoy: string }) {
  const [lista, setLista] = useState(iniciales);
  const [modal, setModal] = useState<{ c: Campana | null } | null>(null);
  const totales = useMemo(() => {
    const inv = lista.reduce((a, c) => a + Number(c.inversion || 0), 0);
    const leads = lista.reduce((a, c) => a + Number(c.leads || 0), 0);
    const ops = lista.reduce((a, c) => a + Number(c.operaciones || 0), 0);
    return { inv, leads, ops, cpl: costoPorLead(inv, leads) };
  }, [lista]);
  const canal = (v: string) => CANALES_CAMPANA.find(([k]) => k === v)?.[1] ?? "Otro";
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/marketing.png" fondo={FONDOS.azul} titulo="Invertido" valor={pesos(totales.inv)} detalle={`${lista.filter((c) => c.estado === "activa").length} campañas activas`} />
        <Cifra icono="/icons/panel/leads.png" fondo={FONDOS.violeta} titulo="Leads que trajeron" valor={totales.leads} detalle="Sumando todas" />
        <Cifra icono="/icons/panel/cobros.png" fondo={FONDOS.verde} titulo="Costo por lead" valor={totales.cpl === null ? "—" : pesos(totales.cpl)} detalle="Inversión dividida leads" />
        <Cifra icono="/icons/panel/ventas.png" fondo={FONDOS.rosa} titulo="Operaciones" valor={totales.ops} detalle="Que salieron de campañas" />
      </div>
      <Tarjeta titulo="Campañas" icono="/icons/panel/marketing.png" extra={<button type="button" className="im-btn primary" style={{ height: 30, fontSize: 12.5 }} onClick={() => setModal({ c: null })}>+ Nueva campaña</button>}>
        {lista.length === 0 ? <Vacio titulo="Sin campañas cargadas" texto="Cargá lo que invertís en Instagram, Google o los portales y cuántos leads trajo cada uno: el panel te dice cuánto te cuesta cada cliente." /> : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {lista.map((c) => {
              const cpl = costoPorLead(Number(c.inversion), Number(c.leads));
              const [txt, color] = ESTADO_CAMPANA[c.estado];
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => setModal({ c })} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left md:px-5 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <span className="min-w-0 flex-1 basis-[200px]">
                      <span className="block truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{c.nombre}</span>
                      <span className="block text-[12.5px] text-slate-500 dark:text-slate-400">{canal(c.canal)} · {fecha(c.desde)}{c.hasta ? ` al ${fecha(c.hasta)}` : ""}</span>
                    </span>
                    <span className="w-[120px] shrink-0 text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{pesos(Number(c.inversion))}</span>
                    <span className="w-[150px] shrink-0 text-[12.5px] text-slate-600 dark:text-slate-300">{c.leads} leads · {cpl === null ? "—" : `${pesos(cpl)} c/u`}</span>
                    <span className="w-[100px] shrink-0"><Pill color={color}>{txt}</Pill></span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>
      {modal && <CampanaModal inicial={modal.c} hoy={hoy} onClose={() => setModal(null)} onGuardada={(c) => { setLista((prev) => (prev.some((x) => x.id === c.id) ? prev.map((x) => (x.id === c.id ? c : x)) : [c, ...prev])); setModal(null); }} />}
    </>
  );
}

function CampanaModal({ inicial, hoy, onClose, onGuardada }: { inicial: Campana | null; hoy: string; onClose: () => void; onGuardada: (c: Campana) => void }) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [canal, setCanal] = useState(inicial?.canal ?? "instagram");
  const [inversion, setInversion] = useState(inicial ? String(inicial.inversion) : "");
  const [desde, setDesde] = useState(inicial?.desde ?? hoy);
  const [hasta, setHasta] = useState(inicial?.hasta ?? "");
  const [leads, setLeads] = useState(inicial ? String(inicial.leads) : "0");
  const [ops, setOps] = useState(inicial ? String(inicial.operaciones) : "0");
  const [estado, setEstado] = useState<Campana["estado"]>(inicial?.estado ?? "activa");
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const n = (v: string) => Math.max(0, Number(v.replace(/\./g, "").replace(",", ".")) || 0);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) { setError("Ponele un nombre a la campaña."); return; }
    setGuardando(true);
    setError("");
    const fila = { nombre: nombre.trim().slice(0, 120), canal, inversion: n(inversion), desde, hasta: hasta || null, leads: Math.round(n(leads)), operaciones: Math.round(n(ops)), estado, notas: notas.trim() || null, updated_at: new Date().toISOString() };
    const r = inicial ? await supabase2.from("campanas").update(fila).eq("id", inicial.id).select("*").single() : await supabase2.from("campanas").insert(fila).select("*").single();
    if (r.error) { setGuardando(false); setError(`No se pudo guardar: ${r.error.message}`); return; }
    onGuardada(r.data as Campana);
  };
  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label="Campaña" onClick={() => !guardando && onClose()}>
      <form className="im-modal" onSubmit={guardar} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h"><div><h2>{inicial ? "Campaña" : "Nueva campaña"}</h2><p className="im-modal-sub">Lo que invertiste y lo que trajo, para saber cuánto te cuesta cada cliente.</p></div><button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button></div>
        <div className="im-modal-b">
          <div className="im-field full"><label htmlFor="ca-nom">Nombre *</label><input id="ca-nom" className="im-input" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Departamentos Belgrano · diciembre" autoFocus /></div>
          <div className="im-field"><label htmlFor="ca-canal">Canal</label><select id="ca-canal" className="im-input" value={canal} onChange={(e) => setCanal(e.target.value)}>{CANALES_CAMPANA.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
          <div className="im-field"><label htmlFor="ca-inv">Inversión (pesos)</label><input id="ca-inv" className="im-input" inputMode="decimal" value={inversion} onChange={(e) => setInversion(e.target.value)} placeholder="300000" /></div>
          <div className="im-field"><label htmlFor="ca-desde">Desde</label><input id="ca-desde" type="date" className="im-input" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ca-hasta">Hasta</label><input id="ca-hasta" type="date" className="im-input" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ca-leads">Leads que trajo</label><input id="ca-leads" className="im-input" inputMode="numeric" value={leads} onChange={(e) => setLeads(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ca-ops">Operaciones que salieron</label><input id="ca-ops" className="im-input" inputMode="numeric" value={ops} onChange={(e) => setOps(e.target.value)} /></div>
          <div className="im-field full"><span className="im-label">Estado</span><Segmento valor={estado} opciones={Object.entries(ESTADO_CAMPANA).map(([k, [t]]) => [k, t])} onCambio={(v) => setEstado(v as Campana["estado"])} etiqueta="Estado" /></div>
          <div className="im-field full"><label htmlFor="ca-notas">Notas</label><input id="ca-notas" className="im-input" value={notas} onChange={(e) => setNotas(e.target.value)} /></div>
          {error && <div className="im-error full" role="alert">{error}</div>}
        </div>
        <div className="im-modal-f"><button type="button" className="im-btn" onClick={onClose} disabled={guardando}>Cancelar</button><button type="submit" className="im-btn primary" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button></div>
      </form>
    </div>
  );
}
