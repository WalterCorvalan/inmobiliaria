"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import FotoPropiedad from "@/components/inmo/FotoPropiedad";
import Segmento from "@/components/inmo/Segmento";
import IconoPanel from "@/components/panel/IconoPanel";
import CopiarTexto from "@/components/panel/CopiarTexto";
import { Cifra, FONDOS, Pestanas, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { sumarDiasISO } from "@/lib/panel/inicio";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import {
  ESTADO_PRESUPUESTO_LABEL, GASTOS_HABITUALES, calcularPresupuesto, mensajePresupuesto, plata,
  type EstadoPresupuesto, type MonedaPres, type OperacionPres,
} from "@/lib/presupuestos/presupuesto";

export interface Presupuesto {
  id: string; cliente_nombre: string; cliente_telefono: string | null; propiedad_id: string | null; propiedad_descripcion: string | null;
  operacion: OperacionPres; precio: number; moneda: MonedaPres; honorarios_pct: number | null; escritura_pct: number | null; sellos_pct: number | null;
  deposito_meses: number | null; meses_contrato: number | null; otros_gastos: number | null; otros_detalle: string | null; total: number | null;
  valido_hasta: string | null; estado: EstadoPresupuesto; canal_origen: string | null; conversacion_id: string | null; asesor_id: string | null; notas: string | null; created_at: string;
}
interface Opcion { id: string; nombre: string }
type Pestana = "abiertos" | "aceptado" | "rechazado" | "todos";

const COLOR: Record<EstadoPresupuesto, "ambar" | "azul" | "verde" | "gris"> = { borrador: "ambar", enviado: "azul", aceptado: "verde", rechazado: "gris" };
const fechaCorta = (f: string) => new Date(f.length > 10 ? f : `${f}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" }).replace(".", "");
const telWa = (t: string | null) => (t || "").replace(/\D/g, "");

export default function PresupuestosClient({ iniciales, propiedades, asesores, miId, hoy, aviso, nuevo, abrirId, empresa }: {
  iniciales: Presupuesto[]; propiedades: Propiedad[]; asesores: Opcion[]; miId: string; hoy: string; aviso: string | null;
  nuevo: { propiedadId: string; cliente: string; telefono: string } | null; abrirId: string | null; empresa: string | null;
}) {
  const [lista, setLista] = useState(iniciales);
  const [pestana, setPestana] = useState<Pestana>("abiertos");
  const [modal, setModal] = useState<{ p: Presupuesto | null; prellenar?: typeof nuevo } | null>(() => {
    if (nuevo) return { p: null, prellenar: nuevo };
    const p = abrirId ? iniciales.find((x) => x.id === abrirId) : null;
    return p ? { p } : null;
  });
  const [error, setError] = useState("");
  const prop = (id: string | null) => propiedades.find((v) => v.id === id) ?? null;
  const asesor = (id: string | null) => asesores.find((v) => v.id === id)?.nombre ?? "Sin asesor";

  const abiertos = lista.filter((x) => x.estado === "borrador" || x.estado === "enviado");
  const aceptados = lista.filter((x) => x.estado === "aceptado");
  const rechazados = lista.filter((x) => x.estado === "rechazado");
  const delBot = lista.filter((x) => x.canal_origen && x.estado === "borrador").length;
  const visibles = { abiertos, aceptado: aceptados, rechazado: rechazados, todos: lista }[pestana];
  const tasa = useMemo(() => {
    const cerrados = aceptados.length + rechazados.length;
    return cerrados ? Math.round((aceptados.length / cerrados) * 100) : null;
  }, [aceptados.length, rechazados.length]);

  const cambiarEstado = async (x: Presupuesto, estado: EstadoPresupuesto) => {
    setError("");
    const { error: err } = await supabase2.from("presupuestos").update({ estado, updated_at: new Date().toISOString() }).eq("id", x.id);
    if (err) { setError(`No se pudo cambiar: ${err.message}`); return; }
    setLista((prev) => prev.map((y) => (y.id === x.id ? { ...y, estado } : y)));
  };

  return (
    <div className="im-page">
      <div className="im-head">
        <div><h1>Presupuestos</h1><p>Cuánto necesita el cliente en total para comprar o para entrar a alquilar, listo para mandar por WhatsApp.</p></div>
        <div className="im-actions"><button type="button" className="im-btn primary" onClick={() => { setError(""); setModal({ p: null }); }}>+ Nuevo presupuesto</button></div>
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}
      {error && <div className="im-error" role="alert">{error}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/cotizaciones.png" fondo={FONDOS.azul} titulo="Abiertos" valor={abiertos.length} detalle={`${abiertos.filter((x) => x.estado === "enviado").length} ya enviados`} />
        <Cifra icono="/icons/panel/rodi.png" fondo={FONDOS.violeta} titulo="Los armó el bot" valor={delBot} detalle={delBot ? "Completalos y mandalos" : "Ninguno pendiente"} tono={delBot ? "mal" : undefined} />
        <Cifra icono="/icons/panel/autorizaciones.png" fondo={FONDOS.verde} titulo="Aceptados" valor={aceptados.length} detalle={tasa === null ? "Todavía ninguno cerrado" : `${tasa} % de los que se definieron`} />
        <Cifra icono="/icons/panel/papelera.png" fondo={FONDOS.rosa} titulo="No avanzaron" valor={rechazados.length} detalle="Para ver por qué no" />
      </div>

      <Tarjeta titulo="Presupuestos" icono="/icons/panel/cotizaciones.png">
        <Pestanas<Pestana> valor={pestana} onCambio={setPestana} etiqueta="Estado del presupuesto" opciones={[
          { id: "abiertos", texto: "Abiertos", n: abiertos.length }, { id: "aceptado", texto: "Aceptados", n: aceptados.length },
          { id: "rechazado", texto: "No avanzaron", n: rechazados.length }, { id: "todos", texto: "Todos", n: lista.length },
        ]} />
        {visibles.length === 0 ? (
          <Vacio titulo="No hay presupuestos acá" texto="Armá uno con “Nuevo presupuesto” o desde la ficha de una propiedad. Cuando alguien quiere negociar por el chat, el bot deja uno en borrador." />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibles.map((x) => {
              const a = prop(x.propiedad_id);
              const tel = telWa(x.cliente_telefono);
              const total = x.total ?? calcularPresupuesto(x).total;
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-5">
                  <button type="button" onClick={() => setModal({ p: x })} className="flex min-w-0 flex-1 basis-[240px] items-center gap-3 text-left">
                    <span className="w-[72px] shrink-0 overflow-hidden rounded-lg [&_.im-photo]:aspect-[4/3]">{a ? <FotoPropiedad propiedad={a} sinCartel /> : <span className="block aspect-[4/3] bg-slate-100 dark:bg-white/5" />}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{x.cliente_nombre}</span>
                      <span className="block truncate text-[12.5px] text-slate-500 dark:text-slate-400">{a?.titulo ?? x.propiedad_descripcion ?? "Sin propiedad"} · {x.operacion === "venta" ? "Compra" : "Alquiler"} · {asesor(x.asesor_id)}</span>
                    </span>
                  </button>
                  <div className="w-[140px] shrink-0">
                    <p className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(total, x.moneda)}</p>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{x.canal_origen ? "Lo armó el bot · " : ""}{fechaCorta(x.created_at)}</p>
                  </div>
                  <div className="w-[110px] shrink-0"><Pill color={COLOR[x.estado]}>{ESTADO_PRESUPUESTO_LABEL[x.estado]}</Pill></div>
                  <div className="flex flex-wrap gap-1.5 md:ml-auto">
                    {tel && (
                      <a href={`https://wa.me/${tel}?text=${encodeURIComponent(mensajePresupuesto({ ...x, propiedad_descripcion: a?.titulo ?? x.propiedad_descripcion, empresa }))}`} target="_blank" rel="noopener noreferrer"
                        onClick={() => x.estado === "borrador" && cambiarEstado(x, "enviado")} className="im-btn" style={{ height: 30, fontSize: 12.5 }}>
                        <IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-3.5 h-3.5" />Mandar
                      </a>
                    )}
                    {(x.estado === "borrador" || x.estado === "enviado") && <button type="button" className="im-btn" style={{ height: 30, fontSize: 12.5 }} onClick={() => cambiarEstado(x, "aceptado")}>Aceptó</button>}
                    {(x.estado === "borrador" || x.estado === "enviado") && <button type="button" className="im-btn" style={{ height: 30, fontSize: 12.5 }} onClick={() => cambiarEstado(x, "rechazado")}>No avanzó</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>

      {modal && (
        <PresupuestoModal inicial={modal.p} prellenar={modal.prellenar ?? null} propiedades={propiedades} asesores={asesores} miId={miId} hoy={hoy} empresa={empresa}
          onClose={() => setModal(null)}
          onGuardado={(x) => {
            setLista((prev) => (prev.some((y) => y.id === x.id) ? prev.map((y) => (y.id === x.id ? x : y)) : [x, ...prev]));
            setPestana(x.estado === "aceptado" ? "aceptado" : x.estado === "rechazado" ? "rechazado" : "abiertos");
            setModal(null);
          }} />
      )}
    </div>
  );
}

const num = (v: string): number | null => {
  const n = Number(v.replace(/\./g, "").replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};
const pctTxt = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));

function PresupuestoModal({ inicial, prellenar, propiedades, asesores, miId, hoy, empresa, onClose, onGuardado }: {
  inicial: Presupuesto | null; prellenar: { propiedadId: string; cliente: string; telefono: string } | null; propiedades: Propiedad[]; asesores: Opcion[]; miId: string; hoy: string; empresa: string | null;
  onClose: () => void; onGuardado: (x: Presupuesto) => void;
}) {
  const propInicial = propiedades.find((p) => p.id === (inicial?.propiedad_id ?? prellenar?.propiedadId)) ?? null;
  const opIni: OperacionPres = inicial?.operacion ?? (propInicial && propInicial.operacion !== "venta" ? "alquiler" : "venta");
  const [propiedadId, setPropiedadId] = useState(propInicial?.id ?? "");
  const [operacion, setOperacion] = useState<OperacionPres>(opIni);
  const [cliente, setCliente] = useState(inicial?.cliente_nombre ?? prellenar?.cliente ?? "");
  const [telefono, setTelefono] = useState(inicial?.cliente_telefono ?? prellenar?.telefono ?? "");
  const [precio, setPrecio] = useState(inicial?.precio ? String(inicial.precio) : propInicial?.precio ? String(propInicial.precio) : "");
  const [moneda, setMoneda] = useState<MonedaPres>(inicial?.moneda ?? propInicial?.moneda ?? (opIni === "venta" ? "USD" : "ARS"));
  const [honorarios, setHonorarios] = useState(pctTxt(inicial?.honorarios_pct ?? GASTOS_HABITUALES[opIni].honorariosPct));
  const [escritura, setEscritura] = useState(pctTxt(inicial?.escritura_pct ?? GASTOS_HABITUALES.venta.escrituraPct));
  const [sellos, setSellos] = useState(pctTxt(inicial?.sellos_pct ?? GASTOS_HABITUALES.venta.sellosPct));
  const [deposito, setDeposito] = useState(pctTxt(inicial?.deposito_meses ?? GASTOS_HABITUALES.alquiler.depositoMeses));
  const [meses, setMeses] = useState(String(inicial?.meses_contrato ?? GASTOS_HABITUALES.alquiler.meses));
  const [otros, setOtros] = useState(inicial?.otros_gastos ? String(inicial.otros_gastos) : "");
  const [otrosDetalle, setOtrosDetalle] = useState(inicial?.otros_detalle ?? "");
  const [valido, setValido] = useState(inicial?.valido_hasta ?? sumarDiasISO(hoy, 7));
  const [asesorId, setAsesorId] = useState(inicial?.asesor_id ?? miId);
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const elegirPropiedad = (id: string) => {
    setPropiedadId(id);
    const p = propiedades.find((x) => x.id === id);
    if (!p) return;
    const op: OperacionPres = p.operacion === "venta" ? "venta" : "alquiler";
    setOperacion(op);
    if (p.precio) setPrecio(String(p.precio));
    setMoneda(p.moneda);
    setHonorarios(pctTxt(GASTOS_HABITUALES[op].honorariosPct));
  };
  const cambiarOperacion = (op: OperacionPres) => { setOperacion(op); setHonorarios(pctTxt(GASTOS_HABITUALES[op].honorariosPct)); };

  const datos = {
    operacion, precio: num(precio) ?? 0, moneda, honorarios_pct: num(honorarios), escritura_pct: num(escritura), sellos_pct: num(sellos),
    deposito_meses: num(deposito), meses_contrato: num(meses), otros_gastos: num(otros), otros_detalle: otrosDetalle.trim() || null,
  };
  const calc = calcularPresupuesto(datos);
  const p = propiedades.find((x) => x.id === propiedadId) ?? null;
  const mensaje = mensajePresupuesto({ ...datos, cliente_nombre: cliente, propiedad_descripcion: p?.titulo ?? inicial?.propiedad_descripcion, valido_hasta: valido, empresa });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim()) { setError("Completá el nombre del cliente."); return; }
    if (!(datos.precio > 0)) { setError(operacion === "venta" ? "Poné el precio de la propiedad." : "Poné el alquiler del primer mes."); return; }
    setGuardando(true);
    setError("");
    const fila = {
      ...datos, cliente_nombre: cliente.trim().slice(0, 120), cliente_telefono: telefono.trim() || null, propiedad_id: propiedadId || null,
      propiedad_descripcion: p ? `${p.titulo}${p.barrio ? `, ${p.barrio}` : ""}` : inicial?.propiedad_descripcion ?? null, total: calc.total,
      valido_hasta: valido || null, asesor_id: asesorId || null, notas: notas.trim().slice(0, 500) || null, updated_at: new Date().toISOString(),
    };
    const r = inicial
      ? await supabase2.from("presupuestos").update(fila).eq("id", inicial.id).select("*").single()
      : await supabase2.from("presupuestos").insert({ ...fila, estado: "borrador" }).select("*").single();
    if (r.error) { setGuardando(false); setError(`No se pudo guardar: ${r.error.message}`); return; }
    onGuardado(r.data as Presupuesto);
  };

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={inicial ? "Presupuesto" : "Nuevo presupuesto"} onClick={() => !guardando && onClose()}>
      <form className="im-modal" style={{ maxWidth: 760 }} onSubmit={guardar} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div><h2>{inicial ? "Presupuesto" : "Nuevo presupuesto"}</h2><p className="im-modal-sub">{inicial?.canal_origen ? "Lo armó el bot desde el chat: revisá los números y mandalo." : "Los porcentajes son los habituales: cambialos si en tu zona son otros."}</p></div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>
        <div className="im-modal-b">
          <div className="im-field full">
            <span className="im-label">Es para</span>
            <Segmento valor={operacion} opciones={[["venta", "Comprar"], ["alquiler", "Alquilar"]]} onCambio={(v) => cambiarOperacion(v as OperacionPres)} etiqueta="Operación" />
          </div>
          <div className="im-field full"><label htmlFor="pp-prop">Propiedad</label>
            <select id="pp-prop" className="im-input" value={propiedadId} onChange={(e) => elegirPropiedad(e.target.value)}>
              <option value="">Sin propiedad de la cartera</option>
              {propiedades.filter((x) => x.estado !== "vendida" || x.id === propiedadId).map((v) => <option key={v.id} value={v.id}>{v.titulo}{v.barrio ? ` · ${v.barrio}` : ""}{v.codigo ? ` · ${v.codigo}` : ""}</option>)}
            </select>
          </div>
          <div className="im-field"><label htmlFor="pp-cli">Cliente *</label><input id="pp-cli" className="im-input" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nombre y apellido" /></div>
          <div className="im-field"><label htmlFor="pp-tel">WhatsApp</label><input id="pp-tel" className="im-input" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="11 5555 0000" /></div>
          <div className="im-field full">
            <label htmlFor="pp-precio">{operacion === "venta" ? "Precio de la propiedad *" : "Alquiler del primer mes *"}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="pp-precio" className="im-input" style={{ flex: 1, minWidth: 0 }} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder={operacion === "venta" ? "120000" : "650000"} />
              <Segmento valor={moneda} opciones={[["USD", "USD"], ["ARS", "$"]]} onCambio={(v) => setMoneda(v as MonedaPres)} etiqueta="Moneda" />
            </div>
          </div>
          <div className="im-field"><label htmlFor="pp-hon">Honorarios (%{operacion === "alquiler" ? " del contrato" : ""})</label><input id="pp-hon" className="im-input" inputMode="decimal" value={honorarios} onChange={(e) => setHonorarios(e.target.value)} /></div>
          {operacion === "venta" ? (
            <>
              <div className="im-field"><label htmlFor="pp-esc">Escribano (%)</label><input id="pp-esc" className="im-input" inputMode="decimal" value={escritura} onChange={(e) => setEscritura(e.target.value)} /></div>
              <div className="im-field"><label htmlFor="pp-sel">Sellos (%)</label><input id="pp-sel" className="im-input" inputMode="decimal" value={sellos} onChange={(e) => setSellos(e.target.value)} /></div>
            </>
          ) : (
            <>
              <div className="im-field"><label htmlFor="pp-dep">Depósito (meses)</label><input id="pp-dep" className="im-input" inputMode="decimal" value={deposito} onChange={(e) => setDeposito(e.target.value)} /></div>
              <div className="im-field"><label htmlFor="pp-meses">Duración del contrato (meses)</label><input id="pp-meses" className="im-input" inputMode="numeric" value={meses} onChange={(e) => setMeses(e.target.value)} /></div>
            </>
          )}
          <div className="im-field"><label htmlFor="pp-otros">Otros gastos</label><input id="pp-otros" className="im-input" inputMode="decimal" value={otros} onChange={(e) => setOtros(e.target.value)} placeholder="0" /></div>
          <div className="im-field"><label htmlFor="pp-otros-d">¿Qué son?</label><input id="pp-otros-d" className="im-input" value={otrosDetalle} onChange={(e) => setOtrosDetalle(e.target.value)} placeholder={operacion === "venta" ? "Certificados" : "Informe de garantía"} /></div>

          <div className="im-field full rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <ul className="space-y-1.5">
              {calc.lineas.map((l) => (
                <li key={l.concepto} className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="text-slate-600 dark:text-slate-300">{l.concepto}{l.detalle && <span className="text-slate-400"> · {l.detalle}</span>}</span>
                  <span className="font-medium tabular-nums text-slate-900 dark:text-white">{plata(l.monto, moneda)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-slate-200 pt-2.5 dark:border-white/[0.1]">
              <span className="text-[13px] font-semibold text-slate-900 dark:text-white">{operacion === "venta" ? "Total para comprar" : "Total para entrar"}</span>
              <span className="text-[18px] font-bold tabular-nums text-slate-900 dark:text-white">{plata(calc.total, moneda)}</span>
            </div>
            {calc.gastos > 0 && <p className="mt-1 text-right text-[11.5px] text-slate-500 dark:text-slate-400">Gastos: {plata(calc.gastos, moneda)}</p>}
          </div>

          <div className="im-field"><label htmlFor="pp-valido">Vale hasta</label><input id="pp-valido" type="date" className="im-input" value={valido} onChange={(e) => setValido(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="pp-ase">Asesor</label><select id="pp-ase" className="im-input" value={asesorId} onChange={(e) => setAsesorId(e.target.value)}><option value="">Sin asignar</option>{asesores.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select></div>
          <div className="im-field full"><label htmlFor="pp-notas">Notas</label><input id="pp-notas" className="im-input" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Quiere ofertar USD 5.000 menos" /></div>
          <div className="im-field full">
            <div className="flex items-center justify-between gap-2"><span className="im-label">Mensaje para el cliente</span><CopiarTexto texto={mensaje} /></div>
            <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-sans text-[12.5px] leading-relaxed text-slate-700 dark:bg-white/[0.04] dark:text-slate-200">{mensaje}</pre>
          </div>
          {error && <div className="im-error full" role="alert">{error}</div>}
        </div>
        <div className="im-modal-f">
          <button type="button" className="im-btn" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" className="im-btn primary" disabled={guardando}>{guardando ? "Guardando..." : inicial ? "Guardar cambios" : "Guardar presupuesto"}</button>
        </div>
      </form>
    </div>
  );
}
