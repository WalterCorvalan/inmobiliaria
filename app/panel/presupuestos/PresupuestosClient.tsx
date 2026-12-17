"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, X } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import Segmento from "@/components/inmo/Segmento";
import IconoPanel from "@/components/panel/IconoPanel";
import { Cifra, FONDOS, Pestanas, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { CANAL_LABEL } from "@/lib/chats/desdeLosChats";
import {
  ESTADOS_PRESUPUESTO, ESTADO_PRESUPUESTO_LABEL, POR_DEFECTO, cuentaPresupuesto, estaVencido, linkWhatsapp, monto, textoPresupuesto,
  type EstadoPresupuesto, type Presupuesto, type TipoPresupuesto,
} from "@/lib/presupuestos/presupuesto";

// Presupuestos (13/12/2026). Lista con filtros por estado y un formulario que hace la cuenta mientras se escribe y deja el
// mensaje listo para WhatsApp. Diseño de Inmobiliaria: tarjetas blancas con borde fino, dibujos en color, montos grandes.

export interface PropiedadElegible { id: string; codigo: string | null; titulo: string; barrio: string | null; operacion: string; estado: string; precio: number | null; moneda: "USD" | "ARS"; expensas: number | null }
export type FilaPresupuesto = Presupuesto & {
  id: string; cliente_telefono: string | null; propiedad_id: string | null; estado: EstadoPresupuesto; canal_origen: string | null; conversacion_id: string | null;
  asesor_id: string | null; notas: string | null; created_at: string;
};
type Pestana = "abiertos" | "aceptados" | "cerrados";
interface Opcion { id: string; nombre: string }

const hoyISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
const enDias = (d: number) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }); };
const num = (t: string) => { const n = Number(String(t).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : 0; };
const numONull = (t: string) => (t.trim() === "" ? null : num(t));
const COLOR_ESTADO: Record<EstadoPresupuesto, "ambar" | "azul" | "verde" | "gris" | "rojo"> = { borrador: "ambar", enviado: "azul", aceptado: "verde", perdido: "gris", vencido: "rojo" };
const fechaCorta = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("es-AR", { day: "numeric", month: "short" });

export default function PresupuestosClient({ iniciales, propiedades, asesores, miId, inmobiliaria, aviso, abrir }: {
  iniciales: FilaPresupuesto[]; propiedades: PropiedadElegible[]; asesores: Opcion[]; miId: string; inmobiliaria: string; aviso: string | null;
  abrir: { nuevo: boolean; propiedad: string | null; ver: string | null };
}) {
  const [lista, setLista] = useState(iniciales);
  const [pestana, setPestana] = useState<Pestana>("abiertos");
  const [busqueda, setBusqueda] = useState("");
  const [form, setForm] = useState<{ base: FilaPresupuesto | null; propiedad: string | null } | null>(() => {
    if (abrir.ver) { const x = iniciales.find((p) => p.id === abrir.ver); if (x) return { base: x, propiedad: null }; }
    return abrir.nuevo ? { base: null, propiedad: abrir.propiedad } : null;
  });
  const hoy = hoyISO();
  const estadoReal = (p: FilaPresupuesto): EstadoPresupuesto => (estaVencido(p, hoy) ? "vencido" : p.estado);
  const abiertos = lista.filter((p) => ["borrador", "enviado"].includes(estadoReal(p)));
  const aceptados = lista.filter((p) => p.estado === "aceptado");
  const cerrados = lista.filter((p) => ["perdido", "vencido"].includes(estadoReal(p)));
  const q = busqueda.trim().toLowerCase();
  const visibles = (pestana === "abiertos" ? abiertos : pestana === "aceptados" ? aceptados : cerrados)
    .filter((p) => !q || `${p.cliente_nombre} ${p.propiedad_descripcion}`.toLowerCase().includes(q));
  const delBot = abiertos.filter((p) => p.estado === "borrador" && p.canal_origen).length;
  const totalAbierto = (m: "USD" | "ARS") => abiertos.filter((p) => p.moneda === m && p.tipo === "compra").reduce((t, p) => t + cuentaPresupuesto(p).base, 0);
  const tasa = aceptados.length + cerrados.length ? Math.round((aceptados.length / (aceptados.length + cerrados.length)) * 100) : null;
  const asesor = (id: string | null) => asesores.find((a) => a.id === id)?.nombre ?? null;

  const guardado = (p: FilaPresupuesto) => {
    setLista((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]));
    setForm(null);
  };

  return (
    <div className="im-page">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-[13.5px] text-slate-600 dark:text-slate-400 max-w-xl">Cuánto sale comprar o entrar a alquilar, con honorarios, escribanía, depósito y sellos. El mensaje sale listo para WhatsApp.</p>
        <button type="button" onClick={() => setForm({ base: null, propiedad: null })} className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0145F2] hover:bg-[#0138c9] text-white text-[13px] font-semibold boton-principal"><Plus className="w-4 h-4" /> Nuevo presupuesto</button>
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Cifra icono="/icons/panel/cotizaciones.png" fondo={FONDOS.ambar} titulo="Abiertos" valor={abiertos.length} detalle={delBot ? `${delBot} los armó el bot` : "Borradores y enviados"} />
        <Cifra icono="/icons/panel/ventas.png" fondo={FONDOS.verde} titulo="Aceptados" valor={aceptados.length} detalle={tasa != null ? `${tasa} % de los que se cerraron` : "Todavía ninguno cerrado"} tono={aceptados.length ? "ok" : undefined} />
        <Cifra icono="/icons/panel/finanzas.png" fondo={FONDOS.azul} titulo="En juego (compras)" valor={totalAbierto("USD") ? monto(totalAbierto("USD"), "USD") : "—"} detalle={totalAbierto("ARS") ? `y ${monto(totalAbierto("ARS"), "ARS")}` : "Precio acordado de los abiertos"} />
        <Cifra icono="/icons/panel/dormidos.png" fondo={FONDOS.rosa} titulo="Vencidos sin respuesta" valor={lista.filter((p) => estadoReal(p) === "vencido").length} detalle="Escribiles para reactivarlos" tono={lista.some((p) => estadoReal(p) === "vencido") ? "mal" : undefined} />
      </div>

      <Tarjeta titulo="Presupuestos" icono="/icons/panel/cotizaciones.png" extra={
        <label className="relative hidden sm:block"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" /><input type="search" aria-label="Buscar" placeholder="Buscar cliente o propiedad" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="h-8 w-56 rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-white dark:bg-[#111] pl-8 pr-3 text-[12.5px] outline-none" /></label>
      }>
        <Pestanas valor={pestana} onCambio={setPestana} etiqueta="Estado" opciones={[{ id: "abiertos", texto: "Abiertos", n: abiertos.length }, { id: "aceptados", texto: "Aceptados", n: aceptados.length }, { id: "cerrados", texto: "Perdidos y vencidos", n: cerrados.length }]} />
        {visibles.length ? (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibles.map((p) => {
              const k = cuentaPresupuesto(p);
              const est = estadoReal(p);
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => setForm({ base: p, propiedad: null })} className="w-full text-left flex items-center gap-3 px-4 md:px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <span className={`w-10 h-10 shrink-0 rounded-lg grid place-items-center ${p.tipo === "compra" ? FONDOS.azul : FONDOS.violeta}`}><IconoPanel src={p.tipo === "compra" ? "/icons/panel/ventas.png" : "/icons/panel/convenio.png"} alt="" className="w-[22px] h-[22px]" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2"><span className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">{p.cliente_nombre}</span>{p.canal_origen && <span className="hidden sm:inline text-[11px] font-medium text-slate-400">· {CANAL_LABEL[p.canal_origen] ?? p.canal_origen}</span>}</span>
                      <span className="block text-[12.5px] text-slate-500 dark:text-slate-400 truncate">{p.tipo === "compra" ? "Compra" : "Alquiler"} · {p.propiedad_descripcion}</span>
                      {p.notas && est === "borrador" && <span className="block text-[11.5px] text-amber-700 dark:text-amber-300 truncate">{p.notas}</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{monto(k.total, p.moneda)}</span>
                      <span className="mt-1 flex items-center justify-end gap-2"><span className="hidden md:inline text-[11px] text-slate-400">{fechaCorta(p.created_at)}{asesor(p.asesor_id) ? ` · ${asesor(p.asesor_id)}` : ""}</span><Pill color={COLOR_ESTADO[est]}>{ESTADO_PRESUPUESTO_LABEL[est]}</Pill></span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : lista.length === 0 ? (
          <Vacio titulo="Todavía no armaste presupuestos" texto="Elegí una propiedad y el cliente: la cuenta y el mensaje para WhatsApp salen solos. El bot también deja borradores cuando alguien quiere negociar." />
        ) : <Vacio titulo="Nada por acá" texto="Probá con otra pestaña o búsqueda." />}
      </Tarjeta>

      {form && <PresupuestoModal base={form.base} propiedadInicial={form.propiedad} propiedades={propiedades} miId={miId} inmobiliaria={inmobiliaria} onClose={() => setForm(null)} onGuardado={guardado} />}
    </div>
  );
}

function PresupuestoModal({ base, propiedadInicial, propiedades, miId, inmobiliaria, onClose, onGuardado }: {
  base: FilaPresupuesto | null; propiedadInicial: string | null; propiedades: PropiedadElegible[]; miId: string; inmobiliaria: string; onClose: () => void; onGuardado: (p: FilaPresupuesto) => void;
}) {
  const inicialProp = propiedades.find((p) => p.id === (base?.propiedad_id ?? propiedadInicial)) ?? null;
  const tipoInicial: TipoPresupuesto = base?.tipo ?? (inicialProp && inicialProp.operacion !== "venta" ? "alquiler" : "compra");
  const [tipo, setTipo] = useState<TipoPresupuesto>(tipoInicial);
  const [propId, setPropId] = useState(inicialProp?.id ?? "");
  const [cliente, setCliente] = useState(base?.cliente_nombre ?? "");
  const [tel, setTel] = useState(base?.cliente_telefono ?? "");
  const [descripcion, setDescripcion] = useState(base?.propiedad_descripcion ?? (inicialProp ? `${inicialProp.titulo}${inicialProp.barrio ? `, ${inicialProp.barrio}` : ""}${inicialProp.codigo ? ` (${inicialProp.codigo})` : ""}` : ""));
  const [precio, setPrecio] = useState(base ? String(base.precio) : inicialProp?.precio ? String(inicialProp.precio) : "");
  const [moneda, setMoneda] = useState<"USD" | "ARS">(base?.moneda ?? inicialProp?.moneda ?? (tipoInicial === "compra" ? "USD" : "ARS"));
  const [descuento, setDescuento] = useState(base?.descuento ? String(base.descuento) : "");
  const [hon, setHon] = useState(base?.honorarios_pct != null ? String(base.honorarios_pct) : "");
  const [esc, setEsc] = useState(base?.escribania_pct != null ? String(base.escribania_pct) : "");
  const [sellos, setSellos] = useState(base?.sellos_pct != null ? String(base.sellos_pct) : "");
  const [otros, setOtros] = useState(base?.otros_gastos ? String(base.otros_gastos) : "");
  const [credito, setCredito] = useState(base?.credito_monto ? String(base.credito_monto) : "");
  const [deposito, setDeposito] = useState(base?.deposito_meses != null ? String(base.deposito_meses) : "");
  const [meses, setMeses] = useState(base?.contrato_meses != null ? String(base.contrato_meses) : "");
  const [expensas, setExpensas] = useState(base?.expensas ? String(base.expensas) : inicialProp?.expensas && tipoInicial === "alquiler" ? String(inicialProp.expensas) : "");
  const [caucion, setCaucion] = useState(base?.seguro_caucion ? String(base.seguro_caucion) : "");
  const [valido, setValido] = useState(base?.valido_hasta ?? enDias(7));
  const [estado, setEstado] = useState<EstadoPresupuesto>(base?.estado ?? "borrador");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const elegir = (id: string) => {
    setPropId(id);
    const p = propiedades.find((x) => x.id === id);
    if (!p) return;
    const t: TipoPresupuesto = p.operacion === "venta" ? "compra" : "alquiler";
    setTipo(t);
    setDescripcion(`${p.titulo}${p.barrio ? `, ${p.barrio}` : ""}${p.codigo ? ` (${p.codigo})` : ""}`);
    if (p.precio) setPrecio(String(p.precio));
    setMoneda(p.moneda);
    setExpensas(t === "alquiler" && p.expensas ? String(p.expensas) : "");
  };

  const datos: Presupuesto = useMemo(() => ({
    tipo, cliente_nombre: cliente || "Cliente", propiedad_descripcion: descripcion || "Propiedad", precio: num(precio), moneda,
    descuento: numONull(descuento), honorarios_pct: numONull(hon), escribania_pct: numONull(esc), sellos_pct: numONull(sellos), otros_gastos: numONull(otros), credito_monto: numONull(credito),
    deposito_meses: numONull(deposito), contrato_meses: numONull(meses), expensas: numONull(expensas), seguro_caucion: numONull(caucion), valido_hasta: valido || null,
  }), [tipo, cliente, descripcion, precio, moneda, descuento, hon, esc, sellos, otros, credito, deposito, meses, expensas, caucion, valido]);
  const k = cuentaPresupuesto(datos);
  const texto = textoPresupuesto(datos, inmobiliaria);
  const wa = linkWhatsapp(tel, texto);

  const guardar = async (marcarEnviado = false) => {
    if (!cliente.trim()) { setError("Completá el nombre del cliente."); return null; }
    if (!descripcion.trim() || num(precio) <= 0) { setError("Elegí la propiedad o completá la descripción y el precio."); return null; }
    setGuardando(true);
    setError("");
    const fila = {
      tipo, cliente_nombre: cliente.trim().slice(0, 120), cliente_telefono: tel.trim() || null, propiedad_id: propId || null, propiedad_descripcion: descripcion.trim().slice(0, 300),
      precio: num(precio), moneda, descuento: datos.descuento, honorarios_pct: datos.honorarios_pct, escribania_pct: tipo === "compra" ? datos.escribania_pct : null, sellos_pct: datos.sellos_pct,
      otros_gastos: datos.otros_gastos, credito_monto: tipo === "compra" ? datos.credito_monto : null, deposito_meses: tipo === "alquiler" ? datos.deposito_meses : null,
      contrato_meses: tipo === "alquiler" ? datos.contrato_meses : null, expensas: tipo === "alquiler" ? datos.expensas : null, seguro_caucion: tipo === "alquiler" ? datos.seguro_caucion : null,
      valido_hasta: valido || null, estado: marcarEnviado && estado === "borrador" ? "enviado" : estado, updated_at: new Date().toISOString(),
      ...(base ? {} : { asesor_id: miId || null }),
    };
    const q = base ? supabase2.from("presupuestos").update(fila).eq("id", base.id).select("*").single() : supabase2.from("presupuestos").insert(fila).select("*").single();
    const { data, error: err } = await q;
    setGuardando(false);
    if (err) { setError(`No se pudo guardar: ${err.message}`); return null; }
    return data as FilaPresupuesto;
  };


  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={base ? "Presupuesto" : "Nuevo presupuesto"} onClick={() => !guardando && onClose()}>
      <div className="im-modal !max-w-[980px]" onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div><h2>{base ? `Presupuesto para ${base.cliente_nombre}` : "Nuevo presupuesto"}</h2><p className="im-modal-sub">La cuenta y el mensaje se arman mientras escribís.</p></div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-0 max-h-[calc(100dvh-180px)] overflow-y-auto">
          <div className="im-modal-b !overflow-visible">
            {base?.notas && <div className="im-field full rounded-lg bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-200">{base.notas}{base.conversacion_id && base.canal_origen && <> · <Link className="font-semibold underline" href={`/panel/${base.canal_origen}?conversacion=${base.conversacion_id}`}>Ver la charla</Link></>}</div>}
            <div className="im-field full"><span className="im-label">Tipo</span><Segmento valor={tipo} opciones={[["compra", "Compra"], ["alquiler", "Alquiler"]]} onCambio={(v) => setTipo(v as TipoPresupuesto)} etiqueta="Tipo de presupuesto" /></div>
            <div className="im-field full"><label htmlFor="pp-prop">Propiedad</label>
              <select id="pp-prop" className="im-input" value={propId} onChange={(e) => elegir(e.target.value)}>
                <option value="">Otra (escribila abajo)</option>
                {propiedades.filter((p) => (tipo === "compra" ? p.operacion === "venta" : p.operacion !== "venta")).map((p) => <option key={p.id} value={p.id}>{p.codigo ? `${p.codigo} · ` : ""}{p.titulo}{p.barrio ? `, ${p.barrio}` : ""}</option>)}
              </select>
            </div>
            {!propId && <div className="im-field full"><label htmlFor="pp-desc">Descripción</label><input id="pp-desc" className="im-input" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="3 ambientes en Núñez" /></div>}
            <div className="im-field"><label htmlFor="pp-cli">Cliente *</label><input id="pp-cli" className="im-input" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nombre" /></div>
            <div className="im-field"><label htmlFor="pp-tel">WhatsApp</label><input id="pp-tel" className="im-input" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="11 5555 0000" /></div>
            <div className="im-field full"><label htmlFor="pp-precio">{tipo === "compra" ? "Precio" : "Alquiler por mes"}</label>
              <div style={{ display: "flex", gap: 8 }}><input id="pp-precio" className="im-input" style={{ flex: 1, minWidth: 0 }} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} /><Segmento valor={moneda} opciones={[["USD", "USD"], ["ARS", "$"]]} onCambio={(v) => setMoneda(v as "USD" | "ARS")} etiqueta="Moneda" /></div>
            </div>
            {tipo === "compra" ? (
              <>
                <Campo id="pp-desc2" label="Le bajan (contraoferta)" valor={descuento} set={setDescuento} ph="0" />
                <Campo id="pp-cred" label="Crédito hipotecario" valor={credito} set={setCredito} ph="0" ayuda="Si compra con crédito" />
                <Campo id="pp-hon" label="Honorarios %" valor={hon} set={setHon} ph={String(POR_DEFECTO.compra.honorarios_pct)} />
                <Campo id="pp-esc" label="Escribanía %" valor={esc} set={setEsc} ph={String(POR_DEFECTO.compra.escribania_pct)} />
                <Campo id="pp-sel" label="Sellos %" valor={sellos} set={setSellos} ph="0" ayuda="Depende de la provincia" />
                <Campo id="pp-otros" label="Otros gastos" valor={otros} set={setOtros} ph="0" ayuda="Certificados, informes" />
              </>
            ) : (
              <>
                <Campo id="pp-exp" label="Expensas" valor={expensas} set={setExpensas} ph="0" />
                <Campo id="pp-dep" label="Depósito (meses)" valor={deposito} set={setDeposito} ph={String(POR_DEFECTO.alquiler.deposito_meses)} />
                <Campo id="pp-hon2" label="Honorarios (% de un mes)" valor={hon} set={setHon} ph="100" ayuda="100 = un mes" />
                <Campo id="pp-meses" label="Contrato (meses)" valor={meses} set={setMeses} ph={String(POR_DEFECTO.alquiler.contrato_meses)} />
                <Campo id="pp-sel2" label="Sellado %" valor={sellos} set={setSellos} ph="0" ayuda="Sobre el total del contrato" />
                <Campo id="pp-cau" label="Seguro de caución" valor={caucion} set={setCaucion} ph="0" />
              </>
            )}
            <div className="im-field"><label htmlFor="pp-valido">Válido hasta</label><input id="pp-valido" type="date" className="im-input" value={valido} onChange={(e) => setValido(e.target.value)} /></div>
            {base && <div className="im-field full"><span className="im-label">Estado</span><Segmento valor={estado} opciones={ESTADOS_PRESUPUESTO.filter((e) => e !== "vencido").map((e) => [e, ESTADO_PRESUPUESTO_LABEL[e]])} onCambio={(v) => setEstado(v as EstadoPresupuesto)} etiqueta="Estado" /></div>}
          </div>

          {/* La cuenta y el mensaje, a la derecha en la compu y abajo en el celular. */}
          <div className="border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-white/[0.06] bg-[#F8F9FB] dark:bg-white/[0.02] p-4 md:p-5 space-y-4">
            <div className="rounded-xl bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08] p-4">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">{tipo === "compra" ? "Total con gastos" : "Para entrar necesita"}</p>
              <p className="mt-1 text-[30px] font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">{monto(k.total, moneda)}</p>
              <ul className="mt-3 space-y-1.5 text-[13px]">
                <li className="flex justify-between gap-3"><span className="text-slate-600 dark:text-slate-300">{tipo === "compra" ? "Precio acordado" : "Primer mes"}</span><span className="tabular-nums font-semibold">{monto(k.base, moneda)}</span></li>
                {k.lineas.map((l) => <li key={l.concepto} className="flex justify-between gap-3"><span className="text-slate-600 dark:text-slate-300">{l.concepto}</span><span className="tabular-nums font-semibold">{monto(l.monto, moneda)}</span></li>)}
              </ul>
              {k.deSuBolsillo != null && <div className="mt-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-800 dark:text-emerald-200">Con el crédito, pone de su bolsillo <b className="tabular-nums">{monto(k.deSuBolsillo, moneda)}</b>.</div>}
            </div>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-slate-500"><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />Mensaje para el cliente</p>
              <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-slate-800 dark:text-slate-100 rounded-xl rounded-tl-sm bg-[#DCF8C6] dark:bg-emerald-500/15 p-3 shadow-sm">{texto}</pre>
            </div>
          </div>
        </div>
        {error && <div className="im-error mx-5 mb-2" role="alert">{error}</div>}
        <div className="im-modal-f">
          <button type="button" className="im-btn" onClick={() => { void navigator.clipboard?.writeText(texto); toast("Mensaje copiado", "success"); }}>Copiar mensaje</button>
          <button type="button" className="im-btn" disabled={guardando} onClick={async () => { const p = await guardar(); if (p) { toast("Presupuesto guardado", "success"); onGuardado(p); } }}>{guardando ? "Guardando..." : "Guardar"}</button>
          {wa ? (
            <button type="button" className="im-btn primary" disabled={guardando} onClick={async () => { const p = await guardar(true); if (p) { window.open(wa, "_blank", "noopener"); onGuardado(p); } }}>Guardar y mandar por WhatsApp</button>
          ) : <span className="text-[12px] text-slate-400 self-center">Cargá el WhatsApp para mandarlo</span>}
        </div>
      </div>
    </div>
  );
}

function Campo({ id, label, valor, set, ph, ayuda }: { id: string; label: string; valor: string; set: (v: string) => void; ph?: string; ayuda?: string }) {
  return (
    <div className="im-field"><label htmlFor={id}>{label}</label><input id={id} className="im-input" inputMode="decimal" value={valor} onChange={(e) => set(e.target.value)} placeholder={ph} />{ayuda && <span className="text-[11px] text-slate-400">{ayuda}</span>}</div>
  );
}
