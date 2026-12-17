"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import Segmento from "@/components/inmo/Segmento";
import IconoPanel from "@/components/panel/IconoPanel";
import { Cifra, FONDOS, Pill, Vacio } from "@/components/inmo/PlataUI";
import ValorMercado from "@/components/mercado/ValorMercado";
import { CANAL_LABEL, diaCorto } from "@/lib/chats/desdeLosChats";
import { TIPOS, TIPO_LABEL, type TipoPropiedad } from "@/lib/propiedades/propiedades";
import { linkWhatsapp } from "@/lib/presupuestos/presupuesto";
import { ESTADOS_TASACION, ESTADO_TASACION_LABEL, resumenTasaciones, siguientePaso, textoTasacion, type EstadoTasacion, type Tasacion } from "@/lib/tasaciones/tasaciones";

// Tasaciones (13/12/2026). Tablero por etapa (nueva, visita, tasada, captada) que en el celular pasa a pestañas, y una
// ficha con el valor de mercado para armar el rango, el mensaje al dueño y el paso a Propiedades cuando se capta.

interface Opcion { id: string; nombre: string }
const COLUMNAS: EstadoTasacion[] = ["nueva", "visita", "tasada", "captada"];
const COLOR: Record<EstadoTasacion, "azul" | "violeta" | "ambar" | "verde" | "gris"> = { nueva: "azul", visita: "violeta", tasada: "ambar", captada: "verde", perdida: "gris" };
const PUNTO: Record<EstadoTasacion, string> = { nueva: "bg-sky-500", visita: "bg-violet-500", tasada: "bg-amber-500", captada: "bg-emerald-500", perdida: "bg-slate-400" };
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number, m: string) => (m === "USD" ? `USD ${miles.format(n)}` : `$ ${miles.format(n)}`);
const num = (t: string) => { const n = Number(String(t).replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(n) && n > 0 ? n : null; };
const hace = (iso: string) => {
  const h = Math.floor((Date.now() - Date.parse(iso)) / 3_600_000);
  return h < 1 ? "recién" : h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
};

export default function TasacionesClient({ iniciales, asesores, miId, inmobiliaria, aviso, abrir }: {
  iniciales: Tasacion[]; asesores: Opcion[]; miId: string; inmobiliaria: string; aviso: string | null; abrir: { ver: string | null; nueva: boolean };
}) {
  const [lista, setLista] = useState(iniciales);
  const [colMovil, setColMovil] = useState<EstadoTasacion>("nueva");
  const [verPerdidas, setVerPerdidas] = useState(false);
  const [abierta, setAbierta] = useState<{ t: Tasacion | null } | null>(() => {
    const t = abrir.ver ? iniciales.find((x) => x.id === abrir.ver) : null;
    return t ? { t } : abrir.nueva ? { t: null } : null;
  });
  const r = useMemo(() => resumenTasaciones(lista), [lista]);
  const asesor = (id: string | null) => asesores.find((a) => a.id === id)?.nombre ?? null;
  const de = (e: EstadoTasacion) => lista.filter((t) => t.estado === e);
  const guardada = (t: Tasacion) => { setLista((prev) => (prev.some((x) => x.id === t.id) ? prev.map((x) => (x.id === t.id ? t : x)) : [t, ...prev])); setAbierta(null); };

  const Tarjetita = ({ t }: { t: Tasacion }) => (
    <button type="button" onClick={() => setAbierta({ t })} className="w-full text-left rounded-lg bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08] p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:shadow-md transition">
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0"><span className="block text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">{t.propietario_nombre}</span>
          <span className="block text-[12px] text-slate-500 dark:text-slate-400 truncate">{TIPO_LABEL[t.tipo as TipoPropiedad] ?? t.tipo}{t.ambientes ? ` · ${t.ambientes} amb.` : ""}{t.superficie ? ` · ${miles.format(t.superficie)} m²` : ""}</span></span>
        <span className="shrink-0 text-[10.5px] font-semibold uppercase text-slate-400">{t.operacion === "venta" ? "Venta" : "Alquiler"}</span>
      </span>
      <span className="mt-1 block text-[12.5px] font-medium text-slate-700 dark:text-slate-200 truncate">{[t.direccion, t.barrio].filter(Boolean).join(", ") || "Sin dirección"}</span>
      {t.valor_desde && t.valor_hasta ? <span className="mt-2 block text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(t.valor_desde, t.moneda)} – {plata(t.valor_hasta, t.moneda).replace(/^USD |^\$ /, "")}</span> : null}
      <span className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/[0.06] pt-2 text-[11.5px] text-slate-500 dark:text-slate-400">
        <span className="truncate">{t.estado === "visita" && t.fecha_visita ? `Visita ${diaCorto(t.fecha_visita)}` : siguientePaso(t)}</span>
        <span className="shrink-0">{t.canal_origen && CANAL_LABEL[t.canal_origen] ? CANAL_LABEL[t.canal_origen] : hace(t.created_at)}</span>
      </span>
    </button>
  );

  return (
    <div className="im-page">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-[13.5px] text-slate-600 dark:text-slate-400 max-w-xl">Dueños que quieren vender o alquilar: los que trae el bot, la web o cargás vos. Tasalas con el valor de mercado de la zona y sumalas a tu cartera.</p>
        <button type="button" onClick={() => setAbierta({ t: null })} className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0145F2] hover:bg-[#0138c9] text-white text-[13px] font-semibold boton-principal"><Plus className="w-4 h-4" /> Nueva tasación</button>
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Cifra icono="/icons/panel/peritajes.png" fondo={FONDOS.azul} titulo="Para tasar" valor={r.paraTasar} detalle={`${r.nuevasDelMes} nuevas en 30 días`} />
        <Cifra icono="/icons/panel/cotizaciones.png" fondo={FONDOS.ambar} titulo="Tasadas, esperando respuesta" valor={r.tasadas} detalle="Pediles la autorización" />
        <Cifra icono="/icons/panel/consignaciones.png" fondo={FONDOS.verde} titulo="Captadas" valor={r.captadas} detalle={r.captacionPct != null ? `${r.captacionPct} % de las cerradas` : "Todavía ninguna cerrada"} tono={r.captadas ? "ok" : undefined} />
        <Cifra icono="/icons/panel/mensajes.png" fondo={FONDOS.violeta} titulo="Vinieron de los chats" valor={lista.filter((t) => t.canal_origen && CANAL_LABEL[t.canal_origen] && t.canal_origen !== "manual" && t.canal_origen !== "web").length} detalle="Las arma el bot al derivar" />
      </div>

      {lista.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08]"><Vacio titulo="Todavía no hay tasaciones" texto="Cuando alguien le diga al bot que quiere vender o alquilar lo suyo, aparece acá sola. También podés cargar una a mano." /></div>
      ) : (
        <>
          {/* Celular y tablet chica: pestañas por etapa. */}
          <div className="md:hidden">
            <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] mb-3">
              {COLUMNAS.map((c) => <button key={c} type="button" onClick={() => setColMovil(c)} aria-pressed={colMovil === c} className={`shrink-0 flex items-center gap-1.5 h-8 px-3 rounded-full text-[12.5px] font-semibold border ${colMovil === c ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900" : "bg-white dark:bg-[#111] border-[#E4E6EB] dark:border-white/10 text-slate-600 dark:text-slate-300"}`}><span className={`w-2 h-2 rounded-full ${PUNTO[c]}`} />{ESTADO_TASACION_LABEL[c]} <span className="tabular-nums opacity-70">{de(c).length}</span></button>)}
            </div>
            <div className="space-y-2">{de(colMovil).map((t) => <Tarjetita key={t.id} t={t} />)}{!de(colMovil).length && <p className="py-8 text-center text-[13px] text-slate-500">Nada en esta etapa.</p>}</div>
          </div>
          {/* Compu y tablet: tablero de 4 columnas. */}
          <div className="hidden md:grid grid-cols-4 gap-3">
            {COLUMNAS.map((c) => (
              <section key={c} className="rounded-xl bg-[#EEF0F3]/70 dark:bg-white/[0.03] p-2 min-w-0">
                <h2 className="flex items-center justify-between px-1.5 pt-1 pb-2.5 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200"><span className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${PUNTO[c]}`} />{ESTADO_TASACION_LABEL[c]}</span><span className="tabular-nums text-slate-400">{de(c).length}</span></h2>
                <div className="space-y-2">{de(c).map((t) => <Tarjetita key={t.id} t={t} />)}{!de(c).length && <p className="px-2 py-6 text-center text-[12px] text-slate-400">Vacío</p>}</div>
              </section>
            ))}
          </div>
          {de("perdida").length > 0 && (
            <div className="mt-4">
              <button type="button" className="text-[12.5px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white" onClick={() => setVerPerdidas((v) => !v)}>{verPerdidas ? "Ocultar" : "Ver"} las perdidas ({de("perdida").length})</button>
              {verPerdidas && <div className="mt-2 grid sm:grid-cols-2 lg:grid-cols-4 gap-2">{de("perdida").map((t) => <Tarjetita key={t.id} t={t} />)}</div>}
            </div>
          )}
        </>
      )}

      {abierta && <TasacionModal base={abierta.t} asesores={asesores} miId={miId} inmobiliaria={inmobiliaria} asesorNombre={asesor} onClose={() => setAbierta(null)} onGuardada={guardada} />}
    </div>
  );
}

function TasacionModal({ base, asesores, miId, inmobiliaria, asesorNombre, onClose, onGuardada }: {
  base: Tasacion | null; asesores: Opcion[]; miId: string; inmobiliaria: string; asesorNombre: (id: string | null) => string | null; onClose: () => void; onGuardada: (t: Tasacion) => void;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(base?.propietario_nombre ?? "");
  const [tel, setTel] = useState(base?.propietario_telefono ?? "");
  const [tipo, setTipo] = useState(base?.tipo ?? "departamento");
  const [operacion, setOperacion] = useState<Tasacion["operacion"]>(base?.operacion ?? "venta");
  const [direccion, setDireccion] = useState(base?.direccion ?? "");
  const [barrio, setBarrio] = useState(base?.barrio ?? "");
  const [ambientes, setAmbientes] = useState(base?.ambientes ? String(base.ambientes) : "");
  const [superficie, setSuperficie] = useState(base?.superficie ? String(base.superficie) : "");
  const [detalle, setDetalle] = useState(base?.detalle ?? "");
  const [desde, setDesde] = useState(base?.valor_desde ? String(base.valor_desde) : "");
  const [hasta, setHasta] = useState(base?.valor_hasta ? String(base.valor_hasta) : "");
  const [sugerido, setSugerido] = useState(base?.valor_sugerido ? String(base.valor_sugerido) : "");
  const [moneda, setMoneda] = useState<"USD" | "ARS">(base?.moneda ?? "USD");
  const [estado, setEstado] = useState<EstadoTasacion>(base?.estado ?? "nueva");
  const [fechaVisita, setFechaVisita] = useState(base?.fecha_visita ?? "");
  const [asesorId, setAsesorId] = useState(base?.asesor_id ?? miId);
  const [verMercado, setVerMercado] = useState(!!base && !base.valor_desde);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const texto = textoTasacion({ propietario_nombre: nombre, operacion, direccion, barrio, valor_desde: num(desde), valor_hasta: num(hasta), moneda }, inmobiliaria);
  const wa = texto ? linkWhatsapp(tel, texto) : null;

  const guardar = async (extra: Partial<Tasacion> = {}) => {
    if (!nombre.trim()) { setError("Completá el nombre del dueño."); return null; }
    setGuardando(true);
    setError("");
    const fila = {
      propietario_nombre: nombre.trim().slice(0, 120), propietario_telefono: tel.trim() || null, tipo, operacion, direccion: direccion.trim() || null, barrio: barrio.trim() || null,
      ambientes: num(ambientes), superficie: num(superficie), detalle: detalle.trim() || null, valor_desde: num(desde), valor_hasta: num(hasta), valor_sugerido: num(sugerido), moneda,
      estado: fechaVisita && estado === "nueva" ? "visita" : estado, fecha_visita: fechaVisita || null, asesor_id: asesorId || null, updated_at: new Date().toISOString(), ...extra,
      ...(base ? {} : { canal_origen: "manual" }),
    };
    const q = base ? supabase2.from("tasaciones").update(fila).eq("id", base.id).select("*").single() : supabase2.from("tasaciones").insert(fila).select("*").single();
    const { data, error: err } = await q;
    setGuardando(false);
    if (err) { setError(`No se pudo guardar: ${err.message}`); return null; }
    return data as Tasacion;
  };

  // Captada: se carga en Propiedades con lo que ya se sabe y se abre su ficha.
  const captar = async () => {
    setGuardando(true);
    const titulo = `${TIPO_LABEL[tipo as TipoPropiedad] ?? "Propiedad"}${num(ambientes) ? ` ${num(ambientes)} ambientes` : ""}${barrio ? ` en ${barrio}` : ""}`;
    const { data: prop, error: err } = await supabase2.from("propiedades").insert({
      titulo, tipo, operacion, estado: "disponible", precio: num(sugerido) ?? num(hasta), moneda, direccion: direccion.trim() || null, barrio: barrio.trim() || null,
      ambientes: num(ambientes), superficie_total: num(superficie), superficie_cubierta: num(superficie), descripcion: detalle.trim() || null, asesor_id: asesorId || null, creado_por: miId || null,
      propietario_nombre: nombre.trim(), propietario_telefono: tel.trim() || null, fecha_captacion: new Date().toISOString().slice(0, 10),
    }).select("id").single();
    setGuardando(false);
    if (err) { setError(`No se pudo cargar la propiedad: ${err.message}`); return; }
    const t = await guardar({ estado: "captada", propiedad_id: (prop as { id: string }).id });
    if (t) { toast("Captada: ya está en tu cartera", "success"); onGuardada(t); router.push(`/panel/propiedades/${(prop as { id: string }).id}`); }
  };

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={base ? "Tasación" : "Nueva tasación"} onClick={() => !guardando && onClose()}>
      <div className="im-modal !max-w-[920px]" onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div><h2>{base ? base.propietario_nombre : "Nueva tasación"}</h2><p className="im-modal-sub">{base ? `${siguientePaso(base)}${asesorNombre(base.asesor_id) ? ` · ${asesorNombre(base.asesor_id)}` : ""}` : "Con el nombre, el tipo y el barrio alcanza para empezar."}</p></div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] max-h-[calc(100dvh-180px)] overflow-y-auto">
          <div className="im-modal-b !overflow-visible">
            {base?.conversacion_id && base.canal_origen && <div className="im-field full rounded-lg bg-sky-50 dark:bg-sky-500/10 px-3 py-2 text-[12.5px] text-sky-800 dark:text-sky-200">La armó el bot en {CANAL_LABEL[base.canal_origen] ?? base.canal_origen}. <Link className="font-semibold underline" href={`/panel/${base.canal_origen}?conversacion=${base.conversacion_id}`}>Ver la charla</Link></div>}
            <div className="im-field full"><span className="im-label">Quiere</span><Segmento valor={operacion} opciones={[["venta", "Vender"], ["alquiler", "Alquilar"], ["temporario", "Temporario"]]} onCambio={(v) => { setOperacion(v as Tasacion["operacion"]); setMoneda(v === "alquiler" ? "ARS" : "USD"); }} etiqueta="Operación" /></div>
            <div className="im-field"><label htmlFor="ts-nom">Dueño *</label><input id="ts-nom" className="im-input" value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="ts-tel">WhatsApp</label><input id="ts-tel" className="im-input" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="ts-tipo">Tipo</label><select id="ts-tipo" className="im-input" value={tipo} onChange={(e) => setTipo(e.target.value)}>{TIPOS.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></div>
            <div className="im-field"><label htmlFor="ts-barrio">Barrio</label><input id="ts-barrio" className="im-input" value={barrio} onChange={(e) => setBarrio(e.target.value)} placeholder="Núñez" /></div>
            <div className="im-field full"><label htmlFor="ts-dir">Dirección</label><input id="ts-dir" className="im-input" value={direccion} onChange={(e) => setDireccion(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="ts-amb">Ambientes</label><input id="ts-amb" className="im-input" inputMode="numeric" value={ambientes} onChange={(e) => setAmbientes(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="ts-m2">Metros</label><input id="ts-m2" className="im-input" inputMode="decimal" value={superficie} onChange={(e) => setSuperficie(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="ts-vis">Día de la visita</label><input id="ts-vis" type="date" className="im-input" value={fechaVisita} onChange={(e) => setFechaVisita(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="ts-ase">Asesor</label><select id="ts-ase" className="im-input" value={asesorId ?? ""} onChange={(e) => setAsesorId(e.target.value)}><option value="">Sin asignar</option>{asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>
            <div className="im-field full"><label htmlFor="ts-det">Notas</label><textarea id="ts-det" className="im-input" rows={2} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Estado, expensas, lo que pide el dueño..." /></div>
            {base && <div className="im-field full"><span className="im-label">Etapa</span><Segmento valor={estado} opciones={ESTADOS_TASACION.map((e) => [e, ESTADO_TASACION_LABEL[e]])} onCambio={(v) => setEstado(v as EstadoTasacion)} etiqueta="Etapa" /></div>}
          </div>
          <div className="border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-white/[0.06] bg-[#F8F9FB] dark:bg-white/[0.02] p-4 md:p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2"><p className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900 dark:text-white"><IconoPanel src="/icons/panel/reportes.png" alt="" className="w-5 h-5" />Valor de mercado</p>
                {!verMercado && <button type="button" className="im-btn !py-1.5 !text-[12px]" onClick={() => setVerMercado(true)} disabled={!barrio.trim()}>Calcular</button>}</div>
              {verMercado && barrio.trim()
                ? <ValorMercado compacto busqueda={{ tipo, operacion, barrio: barrio.trim(), m2: num(superficie), ambientes: num(ambientes) }} textoUsar="Usar como tasación"
                    onUsar={(v) => { setDesde(String(v.desde)); setHasta(String(v.hasta)); setSugerido(String(v.sugerido)); setMoneda(v.moneda); if (estado === "nueva" || estado === "visita") setEstado("tasada"); toast("Rango cargado", "success"); }} />
                : <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{barrio.trim() ? "Toca Calcular para ver lo que se pide en la zona." : "Cargá el barrio (y mejor los metros) para calcularlo."}</p>}
            </div>
            <div className="rounded-xl bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08] p-3.5">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500 mb-2">Tasación</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="im-field"><label htmlFor="ts-d">Desde</label><input id="ts-d" className="im-input" inputMode="decimal" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
                <div className="im-field"><label htmlFor="ts-h">Hasta</label><input id="ts-h" className="im-input" inputMode="decimal" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
                <div className="im-field"><label htmlFor="ts-s">Publicar a</label><input id="ts-s" className="im-input" inputMode="decimal" value={sugerido} onChange={(e) => setSugerido(e.target.value)} /></div>
              </div>
              <div className="mt-2"><Segmento valor={moneda} opciones={[["USD", "USD"], ["ARS", "$"]]} onCambio={(v) => setMoneda(v as "USD" | "ARS")} etiqueta="Moneda" /></div>
            </div>
            {texto && <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-slate-800 dark:text-slate-100 rounded-xl rounded-tl-sm bg-[#DCF8C6] dark:bg-emerald-500/15 p-3 shadow-sm">{texto}</pre>}
          </div>
        </div>
        {error && <div className="im-error mx-5 mb-2" role="alert">{error}</div>}
        <div className="im-modal-f flex-wrap">
          {base && base.estado !== "captada" && base.estado !== "perdida" && <button type="button" className="im-btn mr-auto" disabled={guardando} onClick={async () => { const t = await guardar({ estado: "perdida" }); if (t) onGuardada(t); }}>Marcar perdida</button>}
          <button type="button" className="im-btn" disabled={guardando} onClick={async () => { const t = await guardar(); if (t) { toast("Tasación guardada", "success"); onGuardada(t); } }}>{guardando ? "Guardando..." : "Guardar"}</button>
          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="im-btn" onClick={() => { void guardar({ estado: estado === "nueva" || estado === "visita" ? "tasada" : estado }); }}><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />Mandar al dueño</a>}
          {base && base.estado !== "captada" && base.estado !== "perdida" && <button type="button" className="im-btn primary" disabled={guardando} onClick={() => void captar()}>Captada: pasar a Propiedades</button>}
          {base?.propiedad_id && <Link href={`/panel/propiedades/${base.propiedad_id}`} className="im-btn primary">Ver la propiedad</Link>}
        </div>
      </div>
    </div>
  );
}

export { Pill };
