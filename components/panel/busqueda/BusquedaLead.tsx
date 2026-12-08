"use client";

// "Qué busca" en la ficha del lead (7/12/2026): el asesor anota qué busca el cliente y el panel lo cruza solo con la cartera.
// Muestra cada propiedad que le sirve con su puntaje y el porqué, y arma el mensaje de WhatsApp con las que elija.
// Las cuentas están en lib/propiedades/cruce.ts (con test); la tabla es busquedas_lead (migraciones/sql_014_busquedas_lead.sql).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Pencil, Send, TriangleAlert } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import { TituloSeccion, BTN } from "@/components/panel/detalle/DetalleUIMaterial";
import FotoPropiedad from "@/components/inmo/FotoPropiedad";
import { IconoWhatsapp } from "@/components/ui/IconosCanales";
import { TIPOS, TIPO_LABEL, formatearPrecio, type Moneda, type Operacion, type Propiedad, type TipoPropiedad } from "@/lib/propiedades/propiedades";
import { mensajeOpciones, partirZonas, propiedadesParaBusqueda, resumenBusqueda, tonoPuntaje, type BusquedaLead as Busqueda } from "@/lib/propiedades/cruce";

type FilaBusqueda = Busqueda & { id: string };
type PropiedadLista = Propiedad;

const TIPOS_FORM: TipoPropiedad[] = TIPOS.filter((t) => t !== "otro" && t !== "cochera");
const VACIA: Busqueda = { operacion: "venta", tipos: [], zonas: [], presupuesto_max: null, moneda: "USD", ambientes_min: null, dormitorios_min: null, notas: null };

const COLOR_PUNTAJE = { alto: "#0E9F6E", medio: "#2563EB", bajo: "#D97706" } as const;
const chip = (activo: boolean) => `h-8 px-3 rounded-full text-[12.5px] font-semibold border transition-colors ${activo ? "bg-[#0145F2] border-[#0145F2] text-white" : "bg-white dark:bg-white/[0.04] border-[#DCDFE6] dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#0145F2]/50"}`;
const campo = "w-full h-10 bg-white dark:bg-white/[0.03] border border-[#CBD2DD] dark:border-white/25 rounded-xl px-3 text-sm outline-none focus:border-[#0145F2]";
const etiqueta = "block text-[11.5px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5";

/** Anillo con el puntaje (0 a 100), del color según qué tan bien coincide. */
function AnilloPuntaje({ puntaje }: { puntaje: number }) {
  const color = COLOR_PUNTAJE[tonoPuntaje(puntaje)];
  return (
    <span className="relative grid place-items-center w-11 h-11 shrink-0 rounded-full" style={{ background: `conic-gradient(${color} ${puntaje * 3.6}deg, ${color}1f 0deg)` }} aria-label={`Coincide ${puntaje} %`}>
      <span className="grid place-items-center w-[34px] h-[34px] rounded-full bg-white dark:bg-[#111] text-[12px] font-extrabold tabular-nums" style={{ color }}>{puntaje}</span>
    </span>
  );
}

export default function BusquedaLead({ origen, leadId, nombre, telefono, linkWhatsApp, asesorId }: {
  origen: string; leadId: string; nombre: string | null; telefono: string | null; linkWhatsApp: string | null; asesorId: string | null;
}) {
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState<FilaBusqueda | null>(null);
  const [propiedades, setPropiedades] = useState<PropiedadLista[]>([]);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState<Busqueda>(VACIA);
  const [zonasTexto, setZonasTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [elegidas, setElegidas] = useState<Set<string>>(new Set());
  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    let vivo = true;
    Promise.all([
      supabase2.from("busquedas_lead").select("*").eq("lead_origen", origen).eq("lead_id", leadId).maybeSingle(),
      supabase2.from("propiedades").select("*, propiedad_fotos ( id, url, orden, es_portada )").in("estado", ["disponible", "reservada"]).limit(2000),
    ]).then(([b, p]) => {
      if (!vivo) return;
      setBusqueda((b.data as FilaBusqueda | null) ?? null);
      setPropiedades((p.data as PropiedadLista[] | null) ?? []);
      setCargando(false);
    });
    return () => { vivo = false; };
  }, [origen, leadId]);

  const coincidencias = useMemo(() => (busqueda ? propiedadesParaBusqueda(busqueda, propiedades) : []), [busqueda, propiedades]);
  const mostradas = verTodas ? coincidencias : coincidencias.slice(0, 3);

  const abrirEdicion = () => {
    const base = busqueda ?? VACIA;
    setForm({ ...base, tipos: base.tipos ?? [], zonas: base.zonas ?? [] });
    setZonasTexto((base.zonas ?? []).join(", "));
    setEditando(true);
  };

  const guardar = async () => {
    setGuardando(true);
    const datos = {
      operacion: form.operacion, tipos: form.tipos ?? [], zonas: partirZonas(zonasTexto), moneda: form.moneda,
      presupuesto_max: form.presupuesto_max && form.presupuesto_max > 0 ? form.presupuesto_max : null,
      ambientes_min: form.ambientes_min || null, dormitorios_min: form.dormitorios_min || null, notas: form.notas?.trim() || null,
      lead_nombre: nombre, lead_telefono: telefono, asesor_id: asesorId, activa: true, updated_at: new Date().toISOString(),
    };
    const res = busqueda
      ? await supabase2.from("busquedas_lead").update(datos).eq("id", busqueda.id).select("*").single()
      : await supabase2.from("busquedas_lead").insert({ ...datos, lead_origen: origen, lead_id: leadId }).select("*").single();
    setGuardando(false);
    if (res.error) { toast("No se pudo guardar la búsqueda. Probá de nuevo.", "error"); return; }
    setBusqueda(res.data as FilaBusqueda);
    setElegidas(new Set());
    setEditando(false);
    toast("Búsqueda guardada", "success");
  };

  const alternarTipo = (t: TipoPropiedad) => setForm((f) => {
    const tipos = f.tipos ?? [];
    return { ...f, tipos: tipos.includes(t) ? tipos.filter((x) => x !== t) : [...tipos, t] };
  });
  const alternarElegida = (id: string) => setElegidas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const linkEnviar = useMemo(() => {
    if (!linkWhatsApp || !elegidas.size) return null;
    const props = coincidencias.filter((c) => elegidas.has(c.propiedad.id)).map((c) => c.propiedad);
    const sep = linkWhatsApp.includes("?") ? "&" : "?";
    return `${linkWhatsApp.replace(/[?&]text=[^&]*/, "")}${sep}text=${encodeURIComponent(mensajeOpciones(nombre, props))}`;
  }, [linkWhatsApp, elegidas, coincidencias, nombre]);

  const accion = !editando && busqueda ? (
    <button onClick={abrirEdicion} className="flex items-center gap-1 text-xs font-bold text-[#0145F2] dark:text-sky-400"><Pencil className="w-3.5 h-3.5" /> Editar</button>
  ) : null;

  return (
    <div>
      <TituloSeccion icono="oportunidades" accion={accion}>Qué busca</TituloSeccion>
      <div className="mt-3">
        {cargando ? (
          <div className="space-y-2" aria-busy="true"><div className="h-6 w-3/4 rounded-full bg-slate-100 dark:bg-white/5 animate-pulse" /><div className="h-16 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse" /></div>
        ) : editando ? (
          <div className="space-y-4">
            <div>
              <span className={etiqueta}>Quiere</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F1F2F5] dark:bg-white/[0.06]">
                {(["venta", "alquiler"] as Operacion[]).map((o) => (
                  <button key={o} type="button" onClick={() => setForm((f) => ({ ...f, operacion: o, moneda: o === "alquiler" ? "ARS" : "USD" }))}
                    className={`h-9 rounded-lg text-[13px] font-bold transition-colors ${form.operacion === o ? "bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm" : "text-slate-500"}`}>
                    {o === "venta" ? "Comprar" : "Alquilar"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className={etiqueta}>Tipo (si no elegís ninguno, sirve cualquiera)</span>
              <div className="flex flex-wrap gap-1.5">{TIPOS_FORM.map((t) => <button key={t} type="button" onClick={() => alternarTipo(t)} className={chip(!!form.tipos?.includes(t))}>{TIPO_LABEL[t]}</button>)}</div>
            </div>
            <label className="block">
              <span className={etiqueta}>Zonas o barrios</span>
              <input value={zonasTexto} onChange={(e) => setZonasTexto(e.target.value)} placeholder="Belgrano, Núñez, Villa Urquiza" className={campo} />
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2">
              <label className="block">
                <span className={etiqueta}>Presupuesto máximo{form.operacion === "alquiler" ? " por mes" : ""}</span>
                <input inputMode="numeric" value={form.presupuesto_max ? new Intl.NumberFormat("es-AR").format(form.presupuesto_max) : ""}
                  onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, "")); setForm((f) => ({ ...f, presupuesto_max: n || null })); }} placeholder="Sin tope" className={campo} />
              </label>
              <label className="block">
                <span className={etiqueta}>Moneda</span>
                <select value={form.moneda} onChange={(e) => setForm((f) => ({ ...f, moneda: e.target.value as Moneda }))} className={campo}>
                  <option value="USD">USD</option><option value="ARS">$</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([["ambientes_min", "Ambientes (mínimo)"], ["dormitorios_min", "Dormitorios (mínimo)"]] as const).map(([k, t]) => (
                <div key={k}>
                  <span className={etiqueta}>{t}</span>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3, 4].map((n) => (
                      <button key={n} type="button" onClick={() => setForm((f) => ({ ...f, [k]: n || null }))} className={`flex-1 h-9 rounded-lg text-[13px] font-bold border ${(form[k] || 0) === n ? "bg-[#0145F2] border-[#0145F2] text-white" : "border-[#DCDFE6] dark:border-white/15 text-slate-600 dark:text-slate-300"}`}>
                        {n === 0 ? "—" : n === 4 ? "4+" : n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <label className="block">
              <span className={etiqueta}>Algo más (opcional)</span>
              <input value={form.notas || ""} onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))} placeholder="Con balcón, apto crédito, acepta mascotas…" className={campo} />
            </label>
            <div className="flex gap-2">
              <button onClick={guardar} disabled={guardando} className={BTN.primario}>{guardando ? "Guardando…" : "Guardar y buscar"}</button>
              <button onClick={() => setEditando(false)} disabled={guardando} className={BTN.secundario}>Cancelar</button>
            </div>
          </div>
        ) : !busqueda ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 px-4 py-4">
            <p className="text-sm font-bold text-slate-800 dark:text-white">Todavía no sabemos qué busca</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Anotá zona, presupuesto y ambientes, y te mostramos las propiedades que le sirven.</p>
            <button onClick={abrirEdicion} className={`${BTN.primario} mt-3 w-full h-11 text-sm`}>Anotar qué busca</button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {resumenBusqueda(busqueda).map((t) => <span key={t} className="inline-flex items-center h-7 px-2.5 rounded-full bg-[#0145F2]/10 text-[12px] font-semibold text-[#0145F2] dark:text-sky-200">{t}</span>)}
            </div>
            {busqueda.notas && <p className="text-xs text-slate-500 dark:text-slate-400">“{busqueda.notas}”</p>}

            {coincidencias.length === 0 ? (
              <div className="rounded-2xl bg-[#F7F7F8] dark:bg-white/[0.04] px-4 py-3">
                <p className="text-sm font-semibold text-slate-800 dark:text-white">Ninguna propiedad le sirve por ahora</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Cuando cargues una que coincida, va a aparecer en la ficha de la propiedad como interesado.</p>
              </div>
            ) : (
              <>
                <p className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">
                  {coincidencias.length === 1 ? "1 propiedad le sirve" : `${coincidencias.length} propiedades le sirven`}
                  {linkWhatsApp && <span className="font-normal text-slate-400"> · marcá las que quieras mandarle</span>}
                </p>
                <ul className="space-y-2">
                  {mostradas.map(({ propiedad: p, puntaje, motivos, avisos }) => {
                    const { monto, sufijo } = formatearPrecio(p);
                    const marcada = elegidas.has(p.id);
                    return (
                      <li key={p.id} className={`rounded-2xl border p-2.5 transition-colors ${marcada ? "border-[#0145F2] bg-[#0145F2]/5" : "border-[#E8E9ED] dark:border-white/10"}`}>
                        <div className="flex items-center gap-3">
                          {linkWhatsApp && (
                            <button type="button" onClick={() => alternarElegida(p.id)} aria-pressed={marcada} aria-label={marcada ? "Sacar de las elegidas" : "Elegir para mandar"}
                              className={`grid place-items-center w-5 h-5 shrink-0 rounded-md border-2 ${marcada ? "bg-[#0145F2] border-[#0145F2] text-white" : "border-slate-300 dark:border-white/30"}`}>
                              {marcada && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                            </button>
                          )}
                          <Link href={`/panel/propiedades?ver=${p.id}`} className="w-14 h-14 shrink-0 overflow-hidden rounded-xl [&_.im-photo]:h-full [&_.im-photo]:aspect-auto">
                            <FotoPropiedad propiedad={p} sinCartel />
                          </Link>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">{p.titulo}</p>
                            <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate">{[p.barrio || p.ciudad, p.codigo].filter(Boolean).join(" · ")}</p>
                            <p className="text-[13px] font-extrabold text-slate-900 dark:text-white tabular-nums">{monto}<span className="font-medium text-slate-400">{sufijo}</span></p>
                          </div>
                          <AnilloPuntaje puntaje={puntaje} />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 pl-0.5">
                          {motivos.slice(0, 3).map((m) => <span key={m} className="inline-flex items-center gap-1 text-[11.5px] text-emerald-700 dark:text-emerald-300"><Check className="w-3 h-3" strokeWidth={3} />{m}</span>)}
                          {avisos.slice(0, 2).map((a) => <span key={a} className="inline-flex items-center gap-1 text-[11.5px] text-amber-700 dark:text-amber-300"><TriangleAlert className="w-3 h-3" />{a}</span>)}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {coincidencias.length > 3 && (
                  <button onClick={() => setVerTodas((v) => !v)} className="text-xs font-bold text-[#0145F2] dark:text-sky-400">{verTodas ? "Ver menos" : `Ver las ${coincidencias.length}`}</button>
                )}
                {linkWhatsApp && (
                  linkEnviar
                    ? <a href={linkEnviar} target="_blank" rel="noreferrer" className={`${BTN.whatsapp} w-full h-11 text-sm`}><IconoWhatsapp className="w-4 h-4" /> Mandar {elegidas.size === 1 ? "1 opción" : `${elegidas.size} opciones`} por WhatsApp</a>
                    : <p className="flex items-center gap-1.5 text-[11.5px] text-slate-400"><Send className="w-3.5 h-3.5" /> Elegí opciones y te armamos el mensaje para WhatsApp.</p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
