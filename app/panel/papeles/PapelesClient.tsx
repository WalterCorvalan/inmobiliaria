"use client";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { supabase2 } from "@/lib/supabase/client";
import { sumarDiasISO } from "@/lib/panel/inicio";
import { montoTexto, type MonedaFin } from "@/lib/finanzas/finanzas";
import type { OperacionCerrada } from "@/lib/finanzas/operaciones";
import { avancePapeles, costoPapeles, ESTADO_PAPEL_TEXTO, PAPELES_SUGERIDOS, papelesPorVencer, papelesVencidos, siguienteEstado, type EstadoPapel, type Papel } from "@/lib/operaciones/papeles";
import { CAJA, Cifra, Vacio } from "@/components/inmo/PlataUI";
import { AvisoDeshacer, Chip } from "@/components/inmo/Comun";

type Filtro = "curso" | "listas" | "todas";
const ESTILO: Record<EstadoPapel, string> = {
  pendiente: "bg-white text-slate-600 border-[#E2DACB] dark:bg-transparent dark:text-slate-300 dark:border-white/15",
  en_curso: "bg-[#FBF3E4] text-[#8A6420] border-[#EBD9B4] dark:bg-[#E2C48C]/10 dark:text-[#E2C48C] dark:border-[#E2C48C]/25",
  listo: "bg-[#E8F1EC] text-[#1F6B57] border-[#CFE2D8] dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/25",
};
const fechaCorta = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });

export default function PapelesClient({ operaciones, iniciales, equipo, hoy, abierta, aviso: avisoBase, veTodo }: {
  operaciones: OperacionCerrada[]; iniciales: Papel[]; equipo: { id: string; nombre: string }[]; hoy: string; abierta: string | null; aviso: string | null; veTodo: boolean;
}) {
  const [papeles, setPapeles] = useState(iniciales);
  const [filtro, setFiltro] = useState<Filtro>("curso");
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set(abierta ? [abierta] : []));
  const [editando, setEditando] = useState<Papel | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => void } | null>(null);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  const dePorOp = useMemo(() => {
    const m = new Map<string, Papel[]>();
    for (const p of papeles) m.set(p.operacion_id, [...(m.get(p.operacion_id) ?? []), p]);
    for (const l of m.values()) l.sort((a, b) => a.orden - b.orden);
    return m;
  }, [papeles]);
  const terminada = (o: OperacionCerrada) => { const l = dePorOp.get(o.id) ?? []; return l.length > 0 && l.every((p) => p.estado === "listo"); };
  // En curso: las que tienen papeles por hacer, y las de los últimos 60 días que todavía no tienen lista.
  const hace60 = sumarDiasISO(hoy, -60);
  const enCurso = (o: OperacionCerrada) => { const l = dePorOp.get(o.id) ?? []; return l.length ? !terminada(o) : o.fecha >= hace60; };
  const visibles = operaciones.filter((o) => filtro === "todas" || (filtro === "listas" ? terminada(o) : enCurso(o)));
  const vencidos = papelesVencidos(papeles, hoy);
  const semana = papelesPorVencer(papeles, hoy, sumarDiasISO(hoy, 7));
  const gastos = costoPapeles(papeles);
  const nombreDe = (id: string | null) => equipo.find((p) => p.id === id)?.nombre ?? "Sin asesor";

  async function armarLista(o: OperacionCerrada) {
    const filas = PAPELES_SUGERIDOS[o.tipo].map((nombre, i) => ({ operacion_id: o.id, nombre, orden: i, estado: "pendiente", moneda: o.moneda === "USD" ? "USD" : "ARS" }));
    const { data, error } = await supabase2.from("operacion_papeles").insert(filas).select("*");
    if (error) { setAviso({ texto: "No se pudo armar la lista. Probá de nuevo." }); return; }
    setPapeles((p) => [...p, ...((data as Papel[]) ?? [])]);
    setAbiertas((s) => new Set(s).add(o.id));
  }

  async function cambiarEstado(p: Papel) {
    const nuevo = siguienteEstado(p.estado);
    setPapeles((l) => l.map((x) => (x.id === p.id ? { ...x, estado: nuevo } : x)));
    const { error } = await supabase2.from("operacion_papeles").update({ estado: nuevo, updated_at: new Date().toISOString() }).eq("id", p.id);
    if (error) { setPapeles((l) => l.map((x) => (x.id === p.id ? p : x))); setAviso({ texto: "No se pudo guardar el cambio." }); }
  }

  async function agregar(o: OperacionCerrada, nombre: string) {
    const orden = Math.max(-1, ...(dePorOp.get(o.id) ?? []).map((p) => p.orden)) + 1;
    const { data, error } = await supabase2.from("operacion_papeles").insert({ operacion_id: o.id, nombre, orden, estado: "pendiente", moneda: o.moneda }).select("*").single();
    if (error) { setAviso({ texto: "No se pudo agregar el papel." }); return; }
    setPapeles((l) => [...l, data as Papel]);
  }

  async function guardar(p: Papel) {
    const anterior = papeles.find((x) => x.id === p.id);
    setPapeles((l) => l.map((x) => (x.id === p.id ? p : x)));
    setEditando(null);
    const { error } = await supabase2.from("operacion_papeles").update({ nombre: p.nombre, estado: p.estado, vence: p.vence, costo: p.costo, moneda: p.moneda, nota: p.nota, updated_at: new Date().toISOString() }).eq("id", p.id);
    if (error && anterior) { setPapeles((l) => l.map((x) => (x.id === p.id ? anterior : x))); setAviso({ texto: "No se pudo guardar el papel." }); }
  }

  async function borrar(p: Papel) {
    setEditando(null);
    setPapeles((l) => l.filter((x) => x.id !== p.id));
    const { error } = await supabase2.from("operacion_papeles").delete().eq("id", p.id);
    if (error) { setPapeles((l) => [...l, p]); setAviso({ texto: "No se pudo borrar." }); return; }
    setAviso({ texto: `Se sacó "${p.nombre}".`, deshacer: async () => {
      setAviso(null);
      const { data } = await supabase2.from("operacion_papeles").insert({ operacion_id: p.operacion_id, nombre: p.nombre, estado: p.estado, vence: p.vence, costo: p.costo, moneda: p.moneda, nota: p.nota, orden: p.orden }).select("*").single();
      if (data) setPapeles((l) => [...l, data as Papel]);
    } });
  }

  const alternar = (id: string) => setAbiertas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-4 md:px-8 md:py-6 space-y-5">
      <header>
        <h1 className="inmo-display text-[24px] md:text-[30px] leading-tight text-slate-900 dark:text-white">Papeles de la operación</h1>
        <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400 max-w-[640px]">Qué falta para firmar cada venta o alquiler: informes, certificados, boleto, escritura o contrato. Tocá el estado de un papel para avanzarlo.</p>
      </header>
      {avisoBase && <div className="im-error" role="alert">{avisoBase}</div>}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Resumen">
        <Cifra titulo="Operaciones en curso" valor={operaciones.filter(enCurso).length} detalle={`${operaciones.filter(terminada).length} con todo listo`} />
        <Cifra titulo="Vencidos o por vencer" valor={vencidos.length + semana.length} tono={vencidos.length ? "mal" : undefined} detalle={vencidos.length ? `${vencidos.length} ya ${vencidos.length === 1 ? "vencido" : "vencidos"}` : "Próximos 7 días"} />
        <Cifra titulo="Gastos en papeles" valor={gastos.USD > 0 && gastos.ARS === 0 ? montoTexto(gastos.USD, "USD") : montoTexto(gastos.ARS, "ARS")} detalle={gastos.USD > 0 && gastos.ARS > 0 ? `y ${montoTexto(gastos.USD, "USD")}` : "Informes, certificados, sellados"} />
      </section>

      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Filtrar operaciones">
        <Chip activo={filtro === "curso"} onClick={() => setFiltro("curso")}>En curso</Chip>
        <Chip activo={filtro === "listas"} onClick={() => setFiltro("listas")}>Con todo listo</Chip>
        <Chip activo={filtro === "todas"} onClick={() => setFiltro("todas")}>Todas</Chip>
      </div>

      {operaciones.length === 0 ? (
        <section className={CAJA}><Vacio titulo="Todavía no hay operaciones" texto="Cuando cierres una venta o un alquiler en Operaciones, acá armás la lista de papeles para llegar a la firma." /></section>
      ) : visibles.length === 0 ? (
        <section className={CAJA}><Vacio titulo="Nada por acá" texto={filtro === "listas" ? "Ninguna operación tiene todos los papeles listos todavía." : "No hay operaciones en curso: las recientes tienen todo listo."} /></section>
      ) : (
        <div className="space-y-3">
          {visibles.map((o) => {
            const lista = dePorOp.get(o.id) ?? [];
            const av = avancePapeles(lista);
            const abierto = abiertas.has(o.id);
            const venc = papelesVencidos(lista, hoy).length;
            return (
              <section key={o.id} className={`${CAJA} overflow-hidden`}>
                <button type="button" onClick={() => alternar(o.id)} aria-expanded={abierto} className="flex w-full items-center gap-4 px-4 py-4 text-left md:px-5 transition active:bg-[#FAF8F4] dark:active:bg-white/[0.03]">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#A87B2F]">{o.tipo === "venta" ? "Venta" : "Alquiler"} · {fechaCorta(o.fecha)}{veTodo ? ` · ${nombreDe(o.asesor_id)}` : ""}</p>
                    <h2 className="inmo-display mt-0.5 truncate text-[17px] text-slate-900 dark:text-white">{o.propiedad_descripcion || "Propiedad"}</h2>
                    <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{o.cliente_nombre}{venc ? <span className="text-rose-600 dark:text-rose-400"> · {venc} vencido{venc > 1 ? "s" : ""}</span> : null}</p>
                  </div>
                  <div className="w-[120px] shrink-0 text-right">
                    {lista.length ? (<>
                      <p className="inmo-cifra text-[18px] text-slate-900 dark:text-white">{av.listos}<span className="text-slate-400">/{av.total}</span></p>
                      <div className="mt-1.5 h-1.5 rounded-full bg-[#F0EBE2] dark:bg-white/10"><div className="h-full rounded-full bg-[var(--marca)] transition-all" style={{ width: `${av.pct}%` }} /></div>
                    </>) : <p className="text-[12.5px] text-slate-500">Sin lista</p>}
                  </div>
                  <span aria-hidden className={`text-slate-400 transition-transform ${abierto ? "rotate-90" : ""}`}>›</span>
                </button>
                {abierto && (
                  <div className="border-t border-[#F0EBE2] px-4 pb-4 pt-2 md:px-5 dark:border-white/[0.06]">
                    {lista.length === 0 ? (
                      <div className="flex flex-col items-start gap-3 py-3">
                        <p className="text-[13px] text-slate-500 dark:text-slate-400">Armamos la lista típica de {o.tipo === "venta" ? "una venta" : "un alquiler"} ({PAPELES_SUGERIDOS[o.tipo].length} papeles). Después sacás o sumás lo que haga falta.</p>
                        <button type="button" className="im-btn primary active:scale-95" onClick={() => armarLista(o)}>Armar la lista</button>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">
                        {lista.map((p) => {
                          const vencido = p.estado !== "listo" && !!p.vence && p.vence < hoy;
                          return (
                            <li key={p.id} className="flex items-center gap-3 py-2.5">
                              <button type="button" onClick={() => cambiarEstado(p)} title="Tocá para avanzar" className={`w-[92px] shrink-0 rounded-full border px-2 py-1 text-[11.5px] font-semibold transition active:scale-95 ${ESTILO[p.estado]}`}>{ESTADO_PAPEL_TEXTO[p.estado]}</button>
                              <button type="button" onClick={() => setEditando(p)} className="min-w-0 flex-1 text-left">
                                <p className={`truncate text-[14px] ${p.estado === "listo" ? "text-slate-400 line-through decoration-slate-300" : "text-slate-900 dark:text-white"}`}>{p.nombre}</p>
                                {(p.vence || p.costo || p.nota) && (
                                  <p className="truncate text-[12px] text-slate-500 dark:text-slate-400">
                                    {p.vence && <span className={vencido ? "font-semibold text-rose-600 dark:text-rose-400" : ""}>{vencido ? "Venció" : "Vence"} {fechaCorta(p.vence)}</span>}
                                    {p.vence && (p.costo || p.nota) ? " · " : ""}{p.costo ? montoTexto(p.costo, p.moneda) : ""}{p.costo && p.nota ? " · " : ""}{p.nota}
                                  </p>
                                )}
                              </button>
                              <button type="button" onClick={() => setEditando(p)} className="shrink-0 rounded-lg px-2 py-1 text-[12px] font-medium text-slate-500 hover:bg-[#F3EFE8] active:scale-95 dark:hover:bg-white/[0.06]">Editar</button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {lista.length > 0 && <NuevoPapel onAgregar={(n) => agregar(o, n)} />}
                    <div className="mt-3 flex flex-wrap gap-3 text-[12.5px]">
                      <Link href="/panel/operaciones" className="font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white">Ver la operación</Link>
                      {lista.length > 0 && (() => { const c = costoPapeles(lista); return (c.USD || c.ARS) ? <span className="text-slate-500">Gastos: {[c.USD ? montoTexto(c.USD, "USD") : "", c.ARS ? montoTexto(c.ARS, "ARS") : ""].filter(Boolean).join(" · ")}</span> : null; })()}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
      {editando && <EditarPapel papel={editando} onGuardar={guardar} onBorrar={borrar} onCerrar={() => setEditando(null)} />}
      {aviso && <AvisoDeshacer texto={aviso.texto} onDeshacer={aviso.deshacer} onCerrar={cerrarAviso} />}
    </div>
  );
}

function NuevoPapel({ onAgregar }: { onAgregar: (nombre: string) => void }) {
  const [texto, setTexto] = useState("");
  return (
    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = texto.trim(); if (t) { onAgregar(t.slice(0, 120)); setTexto(""); } }}>
      <input className="im-input flex-1 min-w-0" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Sumar otro papel (ej: Plano aprobado)" aria-label="Nombre del papel nuevo" />
      <button type="submit" className="im-btn active:scale-95" disabled={!texto.trim()}>Sumar</button>
    </form>
  );
}

function EditarPapel({ papel, onGuardar, onBorrar, onCerrar }: { papel: Papel; onGuardar: (p: Papel) => void; onBorrar: (p: Papel) => void; onCerrar: () => void }) {
  const [p, setP] = useState(papel);
  const [costo, setCosto] = useState(papel.costo ? String(papel.costo) : "");
  const set = <K extends keyof Papel>(k: K, v: Papel[K]) => setP((x) => ({ ...x, [k]: v }));
  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label="Editar papel" onClick={onCerrar}>
      <form className="im-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
        e.preventDefault();
        const n = Number(costo.replace(/\./g, "").replace(",", "."));
        onGuardar({ ...p, nombre: p.nombre.trim().slice(0, 120) || papel.nombre, costo: costo.trim() && Number.isFinite(n) && n >= 0 ? n : null, nota: p.nota?.trim().slice(0, 500) || null });
      }}>
        <div className="im-modal-h"><div><h2>Editar papel</h2></div><button type="button" className="im-btn" onClick={onCerrar} aria-label="Cerrar">✕</button></div>
        <div className="im-modal-b">
          <div className="im-field full"><label htmlFor="pp-n">Papel</label><input id="pp-n" className="im-input" value={p.nombre} onChange={(e) => set("nombre", e.target.value)} /></div>
          <div className="im-field full"><span className="im-label">Estado</span>
            <div className="flex gap-2">{(["pendiente", "en_curso", "listo"] as const).map((e) => <Chip key={e} activo={p.estado === e} onClick={() => set("estado", e)}>{ESTADO_PAPEL_TEXTO[e]}</Chip>)}</div>
          </div>
          <div className="im-field"><label htmlFor="pp-v">Fecha límite</label><input id="pp-v" type="date" className="im-input" value={p.vence ?? ""} onChange={(e) => set("vence", e.target.value || null)} /></div>
          <div className="im-field"><label htmlFor="pp-c">Costo</label>
            <div className="flex gap-2"><select className="im-input" style={{ width: 84 }} value={p.moneda} onChange={(e) => set("moneda", e.target.value as MonedaFin)} aria-label="Moneda"><option value="ARS">$</option><option value="USD">USD</option></select>
              <input id="pp-c" className="im-input" style={{ flex: 1, minWidth: 0 }} inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value)} placeholder="0" /></div>
          </div>
          <div className="im-field full"><label htmlFor="pp-nota">Nota</label><input id="pp-nota" className="im-input" value={p.nota ?? ""} onChange={(e) => set("nota", e.target.value)} placeholder="Lo pidió el escribano Pérez" /></div>
        </div>
        <div className="im-modal-f" style={{ justifyContent: "space-between" }}>
          <button type="button" className="im-btn active:scale-95" onClick={() => onBorrar(papel)}>Sacar de la lista</button>
          <button type="submit" className="im-btn primary active:scale-95">Guardar</button>
        </div>
      </form>
    </div>
  );
}
