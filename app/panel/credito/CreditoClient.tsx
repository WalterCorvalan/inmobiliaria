"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { supabase2 } from "@/lib/supabase/client";
import FotoPropiedad from "@/components/inmo/FotoPropiedad";
import Segmento from "@/components/inmo/Segmento";
import IconoPanel from "@/components/panel/IconoPanel";
import { Cifra, FONDOS, Pestanas, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { montoTexto } from "@/lib/finanzas/finanzas";
import type { Propiedad } from "@/lib/propiedades/propiedades";
import { SITUACIONES, cuitTexto, cuitValido, limpiarCuit, resumirInforme, type InformeCrediticio, type Situacion } from "@/lib/credito/bcra";
import { BANCOS_EJEMPLO, PLAZOS, SUPUESTOS_EJEMPLO } from "@/lib/credito/bancos";
import { VEREDICTOS, gastosUsd, precalificar, precioMaximoUsd, type DatosComprador, type Empleo, type Motivo, type Precalificacion, type Supuestos, type Veredicto } from "@/lib/credito/hipotecario";
import { CUITS_DEMO } from "@/lib/credito/demo";

export interface ConsultaCredito {
  id: string; cliente_nombre: string; cliente_telefono: string | null; cuit: string; lead_origen: string | null; lead_id: string | null;
  propiedad_id: string | null; precio_usd: number | null; ahorro_usd: number | null; ingreso_hogar: number | null; plazo_anios: number | null;
  edad: number | null; empleo: Empleo | null; antiguedad_meses: number | null; veredicto: Veredicto; peor_situacion: number | null;
  deuda_total: number | null; banco_sugerido: string | null; cuota_pesos: number | null; informe: InformeCrediticio | null; asesor_id: string | null; created_at: string;
}
interface Opcion { id: string; nombre: string }
interface Prefijado { nombre: string; tel: string; leadOrigen: string | null; leadId: string | null; propiedadId: string | null }
type Pestana = "todas" | Veredicto;
interface Resultado { informe: InformeCrediticio; datos: DatosComprador; supuestos: Supuestos; pre: Precalificacion; nombre: string; tel: string; propiedadId: string | null; guardadaId: string | null }

const num = (t: string) => { const n = Number(String(t).replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0; };
const miles = (n: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Math.round(n));
const pct = (n: number) => `${Math.round(n * 100)} %`;
const iniciales = (t: string) => t.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
const nombreLindo = (t: string) => t.toLowerCase().replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase());
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const mesCorto = (p: string) => { const [a, m] = p.split("-"); return `${MES[Number(m) - 1] ?? m} ${a?.slice(2)}`; };
function hace(f: string): string {
  const min = Math.round((Date.now() - new Date(f).getTime()) / 60000);
  if (min < 60) return `hace ${Math.max(1, min)} min`;
  if (min < 60 * 24) return `hace ${Math.round(min / 60)} h`;
  const d = Math.round(min / 1440);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

const COLOR_VEREDICTO: Record<Veredicto, { banda: string; texto: string; aro: string; punto: string }> = {
  apto: { banda: "from-emerald-50 to-white dark:from-emerald-500/15 dark:to-transparent", texto: "text-emerald-700 dark:text-emerald-300", aro: "#10B981", punto: "bg-emerald-500" },
  revisar: { banda: "from-amber-50 to-white dark:from-amber-500/15 dark:to-transparent", texto: "text-amber-700 dark:text-amber-300", aro: "#F59E0B", punto: "bg-amber-500" },
  no_apto: { banda: "from-rose-50 to-white dark:from-rose-500/15 dark:to-transparent", texto: "text-rose-700 dark:text-rose-300", aro: "#F43F5E", punto: "bg-rose-500" },
};
const CELDA: Record<Situacion | 0, string> = {
  0: "bg-slate-100 dark:bg-white/[0.06]", 1: "bg-emerald-400 dark:bg-emerald-500/80", 2: "bg-amber-400 dark:bg-amber-500/80",
  3: "bg-rose-400 dark:bg-rose-500/80", 4: "bg-rose-500", 5: "bg-rose-700", 6: "bg-rose-800",
};
const TEMA: Record<Motivo["tema"], string> = { bcra: "Situación en el BCRA", ahorro: "Ahorro", ingreso: "Ingreso del hogar", trabajo: "Trabajo", edad: "Edad y plazo" };
const PILL_VER: Record<Veredicto, { texto: string; color: "verde" | "ambar" | "rojo" }> = {
  apto: { texto: "Puede", color: "verde" }, revisar: { texto: "Con ajustes", color: "ambar" }, no_apto: { texto: "No califica", color: "rojo" },
};
const COLOR_BANCO = ["bg-sky-100 text-sky-700", "bg-violet-100 text-violet-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-700", "bg-rose-100 text-rose-700", "bg-slate-200 text-slate-700"];

export default function CreditoClient({ iniciales: inicialesLista, propiedades, asesores, miId, aviso, prefijado, esDemo }: {
  iniciales: ConsultaCredito[]; propiedades: Propiedad[]; asesores: Opcion[]; miId: string; aviso: string | null; prefijado: Prefijado; esDemo: boolean;
}) {
  const [lista, setLista] = useState(inicialesLista);
  const [pestana, setPestana] = useState<Pestana>("todas");
  const [res, setRes] = useState<Resultado | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [aviso2, setAviso2] = useState("");
  const asesor = (id: string | null) => asesores.find((a) => a.id === id)?.nombre ?? "Sin asesor";
  const prop = (id: string | null) => propiedades.find((p) => p.id === id) ?? null;

  const delMes = useMemo(() => {
    const ahora = new Date();
    return lista.filter((c) => { const d = new Date(c.created_at); return d.getMonth() === ahora.getMonth() && d.getFullYear() === ahora.getFullYear(); });
  }, [lista]);
  const cuenta = (v: Veredicto) => lista.filter((c) => c.veredicto === v).length;
  const visibles = pestana === "todas" ? lista : lista.filter((c) => c.veredicto === pestana);

  const abrir = (c: ConsultaCredito) => {
    if (!c.informe) { setAviso2("Esta consulta no tiene guardado el informe del BCRA."); return; }
    const datos: DatosComprador = { ingresoHogar: Number(c.ingreso_hogar) || 0, precioUsd: Number(c.precio_usd) || 0, ahorroUsd: Number(c.ahorro_usd) || 0, plazoAnios: c.plazo_anios || 20, edad: c.edad, empleo: c.empleo, antiguedadMeses: c.antiguedad_meses };
    const pre = precalificar(datos, BANCOS_EJEMPLO, SUPUESTOS_EJEMPLO, resumirInforme(c.informe), c.informe.chequesSinPagar);
    setAviso2("");
    setRes({ informe: c.informe, datos, supuestos: SUPUESTOS_EJEMPLO, pre, nombre: c.cliente_nombre, tel: c.cliente_telefono ?? "", propiedadId: c.propiedad_id, guardadaId: c.id });
    if (typeof window !== "undefined" && window.innerWidth < 1024) setTimeout(() => document.getElementById("cr-resultado")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const guardar = async () => {
    if (!res || res.guardadaId) return;
    const r = resumirInforme(res.informe);
    const fila = {
      cliente_nombre: res.nombre.slice(0, 120), cliente_telefono: res.tel || null, cuit: res.informe.cuit, lead_origen: prefijado.leadOrigen, lead_id: prefijado.leadId,
      propiedad_id: res.propiedadId, precio_usd: res.datos.precioUsd, ahorro_usd: res.datos.ahorroUsd, ingreso_hogar: res.datos.ingresoHogar, plazo_anios: res.datos.plazoAnios,
      edad: res.datos.edad ?? null, empleo: res.datos.empleo ?? null, antiguedad_meses: res.datos.antiguedadMeses ?? null, veredicto: res.pre.veredicto,
      peor_situacion: r.peorActual, deuda_total: r.deudaTotal, banco_sugerido: res.pre.mejor?.banco.nombre ?? null, cuota_pesos: res.pre.mejor?.cuotaPesos ?? null,
      informe: res.informe, asesor_id: miId || null,
    };
    const { data, error } = await supabase2.from("consultas_credito").insert(fila).select("*").single();
    if (error) { setAviso2(`No se pudo guardar: ${error.message}`); return; }
    setLista((prev) => [data as ConsultaCredito, ...prev]);
    setRes({ ...res, guardadaId: (data as ConsultaCredito).id });
  };

  return (
    <div className="im-page">
      <div className="im-head">
        <div><h1>Crédito hipotecario</h1><p>Mirá si tu cliente puede sacar un crédito UVA antes de la visita: su situación en el BCRA, cuánto le prestan y cuánto paga por mes.</p></div>
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}
      {aviso2 && <div className="im-error" role="alert">{aviso2}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/financiaciones.png" fondo={FONDOS.azul} titulo="Consultas este mes" valor={delMes.length} detalle={`${lista.length} en total`} />
        <Cifra icono="/icons/panel/mis-ventas.png" fondo={FONDOS.verde} titulo="Pueden sacar el crédito" valor={cuenta("apto")} tono={cuenta("apto") ? "ok" : undefined} detalle="Listos para mandar al banco" />
        <Cifra icono="/icons/panel/recontactos.png" fondo={FONDOS.ambar} titulo="Con ajustes" valor={cuenta("revisar")} detalle="Les falta poco" />
        <Cifra icono="/icons/panel/alertas.png" fondo={FONDOS.rosa} titulo="No califican hoy" valor={cuenta("no_apto")} detalle="Ofreceles otra opción" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start">
        <Formulario key={formKey} propiedades={propiedades} prefijado={prefijado} esDemo={esDemo} onResultado={(r) => { setAviso2(""); setRes(r); if (window.innerWidth < 1024) setTimeout(() => document.getElementById("cr-resultado")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} />
        <div id="cr-resultado" className="min-w-0 scroll-mt-20 space-y-4">
          {res ? (
            <ResultadoVista r={res} propiedades={propiedades} prop={prop(res.propiedadId)} onGuardar={guardar} onNueva={() => { setRes(null); setFormKey((k) => k + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
          ) : <SinResultado />}
        </div>
      </div>

      <Tarjeta titulo="Consultas guardadas" icono="/icons/panel/expedientes.png">
        <Pestanas<Pestana> valor={pestana} onCambio={setPestana} etiqueta="Resultado de la consulta" opciones={[
          { id: "todas", texto: "Todas", n: lista.length }, { id: "apto", texto: "Pueden", n: cuenta("apto") },
          { id: "revisar", texto: "Con ajustes", n: cuenta("revisar") }, { id: "no_apto", texto: "No califican", n: cuenta("no_apto") },
        ]} />
        {visibles.length === 0 ? (
          <Vacio titulo="Todavía no hay consultas acá" texto="Cuando consultes a un cliente, tocá “Guardar consulta” y queda acá para verla cuando vuelva a escribir." />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibles.map((c) => {
              const p = prop(c.propiedad_id);
              const v = PILL_VER[c.veredicto];
              const activa = res?.guardadaId === c.id;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => abrir(c)} className={`w-full text-left flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-5 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] ${activa ? "bg-slate-50 dark:bg-white/[0.04]" : ""}`}>
                    <span className={`grid w-10 h-10 shrink-0 place-items-center rounded-full text-[13px] font-bold ${c.veredicto === "apto" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" : c.veredicto === "revisar" ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"}`}>{iniciales(c.cliente_nombre)}</span>
                    <div className="min-w-0 flex-1 basis-[180px]">
                      <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{c.cliente_nombre}</p>
                      <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{cuitTexto(c.cuit)} · {p ? p.titulo : c.precio_usd ? montoTexto(Number(c.precio_usd), "USD") : "Sin propiedad"}</p>
                    </div>
                    <div className="hidden sm:block w-[170px] shrink-0">
                      <p className="truncate text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{c.cuota_pesos ? `${montoTexto(Number(c.cuota_pesos), "ARS")}/mes` : "-"}</p>
                      <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">{c.banco_sugerido ?? "Sin banco"}</p>
                    </div>
                    <div className="w-[120px] shrink-0 text-[12px]">
                      <Pill color={v.color}>{v.texto}</Pill>
                      <p className="mt-1 text-slate-500 dark:text-slate-400">{hace(c.created_at)} · {asesor(c.asesor_id).split(" ")[0]}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}

// ---------------------------------------------------------------- formulario

function Formulario({ propiedades, prefijado, esDemo, onResultado }: { propiedades: Propiedad[]; prefijado: Prefijado; esDemo: boolean; onResultado: (r: Resultado) => void }) {
  const inicial = propiedades.find((p) => p.id === prefijado.propiedadId) ?? null;
  const [nombre, setNombre] = useState(prefijado.nombre);
  const [tel, setTel] = useState(prefijado.tel);
  const [cuit, setCuit] = useState("");
  const [ingreso, setIngreso] = useState("");
  const [propiedadId, setPropiedadId] = useState(inicial?.id ?? "");
  const [precio, setPrecio] = useState(inicial ? String(inicial.precio ?? "") : "");
  const [ahorro, setAhorro] = useState("");
  const [plazo, setPlazo] = useState("20");
  const [edad, setEdad] = useState("");
  const [empleo, setEmpleo] = useState<Empleo>("dependencia");
  const [antig, setAntig] = useState("");
  const [dolar, setDolar] = useState(String(SUPUESTOS_EJEMPLO.dolar));
  const [uva, setUva] = useState(String(SUPUESTOS_EJEMPLO.valorUva));
  const [gastos, setGastos] = useState(String(SUPUESTOS_EJEMPLO.gastosPct));
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const cuitOk = cuitValido(cuit);
  const elegirPropiedad = (id: string) => {
    setPropiedadId(id);
    const p = propiedades.find((x) => x.id === id);
    if (p?.precio) setPrecio(String(p.precio));
  };
  const ejemplo = (c: string, i: string, a: string, n: string, cod: string) => {
    setCuit(cuitTexto(c)); setIngreso(miles(Number(i))); setAhorro(miles(Number(a))); setNombre(n); setError("");
    const p = propiedades.find((x) => x.codigo === cod);
    if (p) elegirPropiedad(p.id);
  };

  const consultar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const d: DatosComprador = {
      ingresoHogar: num(ingreso), precioUsd: num(precio), ahorroUsd: num(ahorro), plazoAnios: Number(plazo),
      edad: edad ? Math.round(num(edad)) : null, empleo, antiguedadMeses: antig ? Math.round(num(antig) * 12) : null,
    };
    if (!nombre.trim()) { setError("Poné el nombre del cliente."); return; }
    if (!cuitOk) { setError("El CUIT o CUIL no es válido. Son 11 números (está en el DNI nuevo o en el recibo de sueldo)."); return; }
    if (d.ingresoHogar <= 0) { setError("Poné cuánto entra por mes al hogar (neto, de bolsillo)."); return; }
    if (d.precioUsd <= 0) { setError("Elegí una propiedad o poné el precio en dólares."); return; }
    const s: Supuestos = { dolar: num(dolar) || SUPUESTOS_EJEMPLO.dolar, valorUva: num(uva) || SUPUESTOS_EJEMPLO.valorUva, gastosPct: Math.min(20, num(gastos)) };
    setCargando(true);
    try {
      const r = await fetch(`/api/panel/credito/bcra?cuit=${limpiarCuit(cuit)}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.informe) { setError(j.error || "No se pudo consultar al BCRA. Probá de nuevo."); return; }
      const informe = j.informe as InformeCrediticio;
      const pre = precalificar(d, BANCOS_EJEMPLO, s, resumirInforme(informe), informe.chequesSinPagar);
      onResultado({ informe, datos: d, supuestos: s, pre, nombre: nombre.trim(), tel: tel.trim(), propiedadId: propiedadId || null, guardadaId: null });
    } catch {
      setError("No hay conexión. Probá de nuevo.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <Tarjeta titulo="Nueva consulta" icono="/icons/panel/financiaciones.png" className="lg:sticky lg:top-4">
      <form onSubmit={consultar} className="grid grid-cols-2 gap-3 p-4 md:p-5">
        {esDemo && (
          <div className="col-span-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-dashed border-slate-200 dark:border-white/10 px-3 py-2.5">
            <p className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">Probá con un cliente de ejemplo</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {([["Al día", CUITS_DEMO.limpio, "3900000", "38000", "Camila Torres", "V201"], ["Atraso corto", CUITS_DEMO.atraso_hoy, "4100000", "52000", "Sabrina Cano", "V204"], ["Con deudas", CUITS_DEMO.moroso, "2800000", "40000", "Gabriel Ortiz", "V202"]] as const).map(([t, c, i, a, n, cod]) => (
                <button key={t} type="button" className="im-chip" onClick={() => ejemplo(c, i, a, n, cod)}>{t}</button>
              ))}
            </div>
          </div>
        )}
        <div className="im-field"><label htmlFor="cr-nombre">Cliente *</label><input id="cr-nombre" className="im-input" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" maxLength={120} /></div>
        <div className="im-field"><label htmlFor="cr-tel">WhatsApp</label><input id="cr-tel" className="im-input" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="11 5555 0000" maxLength={30} /></div>
        <div className="im-field full">
          <label htmlFor="cr-cuit">CUIT o CUIL *</label>
          <div className="relative">
            <input id="cr-cuit" className="im-input w-full pr-9 tabular-nums" inputMode="numeric" value={cuit} onChange={(e) => setCuit(e.target.value)} onBlur={() => cuitOk && setCuit(cuitTexto(cuit))} placeholder="20-12345678-6" maxLength={13} />
            {limpiarCuit(cuit).length === 11 && <span className={`absolute right-2.5 top-1/2 -translate-y-1/2 grid w-5 h-5 place-items-center rounded-full text-[11px] font-bold text-white ${cuitOk ? "bg-emerald-500" : "bg-rose-500"}`} aria-label={cuitOk ? "Válido" : "No válido"}>{cuitOk ? "✓" : "!"}</span>}
          </div>
        </div>
        <div className="im-field full">
          <label htmlFor="cr-ing">Ingreso del hogar por mes (neto) *</label>
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">$</span>
            <input id="cr-ing" className="im-input w-full tabular-nums" style={{ paddingLeft: 26 }} inputMode="numeric" value={ingreso} onChange={(e) => setIngreso(e.target.value ? miles(num(e.target.value)) : "")} placeholder="3.500.000" /></div>
          <p className="text-[11.5px] text-slate-400">Si compran de a dos, sumá los dos sueldos.</p>
        </div>
        <div className="im-field full">
          <label htmlFor="cr-prop">Propiedad</label>
          <select id="cr-prop" className="im-input" value={propiedadId} onChange={(e) => elegirPropiedad(e.target.value)}>
            <option value="">Otra (pongo el precio)</option>
            {propiedades.map((p) => <option key={p.id} value={p.id}>{p.titulo}{p.barrio ? ` · ${p.barrio}` : ""} · {montoTexto(p.precio, "USD")}</option>)}
          </select>
        </div>
        <div className="im-field"><label htmlFor="cr-precio">Precio (USD) *</label><input id="cr-precio" className="im-input tabular-nums" inputMode="numeric" value={precio ? miles(num(precio)) : ""} onChange={(e) => { setPrecio(String(num(e.target.value) || "")); setPropiedadId(""); }} placeholder="120.000" /></div>
        <div className="im-field"><label htmlFor="cr-ahorro">Ahorro (USD)</label><input id="cr-ahorro" className="im-input tabular-nums" inputMode="numeric" value={ahorro} onChange={(e) => setAhorro(e.target.value ? miles(num(e.target.value)) : "")} placeholder="35.000" /></div>
        <div className="im-field full"><label>Plazo</label><Segmento valor={plazo} opciones={PLAZOS.map((p) => [String(p), `${p} años`])} onCambio={setPlazo} etiqueta="Plazo" /></div>

        <details className="im-mas col-span-2">
          <summary>Más datos <span className="text-[12px] font-normal text-slate-400">edad, trabajo, dólar y UVA</span></summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="im-field"><label htmlFor="cr-edad">Edad</label><input id="cr-edad" className="im-input" inputMode="numeric" value={edad} onChange={(e) => setEdad(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="35" /></div>
            <div className="im-field"><label htmlFor="cr-antig">Antigüedad (años)</label><input id="cr-antig" className="im-input" inputMode="decimal" value={antig} onChange={(e) => setAntig(e.target.value.slice(0, 4))} placeholder="3" /></div>
            <div className="im-field full"><label>Trabajo</label><Segmento valor={empleo} opciones={[["dependencia", "En relación"], ["monotributo", "Monotributo"], ["autonomo", "Autónomo"]]} onCambio={(v) => setEmpleo(v as Empleo)} etiqueta="Trabajo" /></div>
            <div className="im-field"><label htmlFor="cr-dolar">Dólar ($)</label><input id="cr-dolar" className="im-input tabular-nums" inputMode="numeric" value={dolar} onChange={(e) => setDolar(e.target.value)} /></div>
            <div className="im-field"><label htmlFor="cr-uva">UVA del día ($)</label><input id="cr-uva" className="im-input tabular-nums" inputMode="numeric" value={uva} onChange={(e) => setUva(e.target.value)} /></div>
            <div className="im-field full"><label htmlFor="cr-gastos">Gastos de compra (% del precio)</label><input id="cr-gastos" className="im-input tabular-nums" inputMode="decimal" value={gastos} onChange={(e) => setGastos(e.target.value)} />
              <p className="text-[11.5px] text-slate-400">Escribano, sellos, comisión y gastos de la hipoteca. Suele estar entre 6 y 9 %.</p></div>
          </div>
        </details>

        {error && <div className="im-error col-span-2" role="alert">{error}</div>}
        <button type="submit" className="im-btn primary col-span-2 justify-center" style={{ height: 42 }} disabled={cargando}>{cargando ? "Consultando al BCRA…" : "Consultar y precalificar"}</button>
        <p className="col-span-2 text-center text-[11.5px] text-slate-400">{esDemo ? "En la demo el informe del BCRA es de ejemplo." : "La Central de Deudores del BCRA es pública y gratis."} Pedile permiso al cliente antes de consultar.</p>
      </form>
    </Tarjeta>
  );
}

// ---------------------------------------------------------------- resultado

function SinResultado() {
  return (
    <section className="overflow-hidden rounded-xl border border-[#E7E9EE] bg-white dark:bg-[#131316] dark:border-white/[0.08]">
      <div className="relative px-6 py-10 md:py-14 text-center">
        <div className="mx-auto mb-5 flex w-fit items-end gap-1.5" aria-hidden>
          {[1, 1, 1, 2, 1, 1, 1, 1, 0, 1, 1, 1].map((s, i) => <span key={i} className={`w-4 rounded-[4px] ${CELDA[s as Situacion | 0]}`} style={{ height: 14 + ((i * 7) % 5) * 7 }} />)}
        </div>
        <p className="text-[16px] font-semibold text-slate-900 dark:text-white">Sabé si califica antes de mostrarle la propiedad</p>
        <p className="mx-auto mt-1.5 max-w-md text-[13px] text-slate-500 dark:text-slate-400">Con el CUIT y lo que gana el hogar te mostramos su historial de 24 meses en el BCRA, cuánto le presta cada banco, la primera cuota y hasta qué precio le entra.</p>
        <div className="mx-auto mt-6 grid max-w-lg grid-cols-3 gap-2 text-left">
          {[["financiaciones", "Historial en el BCRA", "Deudas y atrasos por banco"], ["cobros", "Cuota UVA", "En 6 bancos, al toque"], ["consignaciones", "Qué le entra", "Las propiedades de tu cartera"]].map(([ic, t, d]) => (
            <div key={t} className="rounded-lg border border-slate-100 dark:border-white/[0.06] p-3">
              <IconoPanel src={`/icons/panel/${ic}.png`} alt="" className="w-6 h-6" />
              <p className="mt-2 text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">{t}</p>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Aro({ valor, color }: { valor: number; color: string }) {
  const r = 38, c = 2 * Math.PI * r;
  const lleno = Math.min(1, valor / 0.5);
  return (
    <svg viewBox="0 0 100 100" className="w-[112px] h-[112px] -rotate-90" aria-hidden>
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="9" className="text-slate-100 dark:text-white/10" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${c * lleno} ${c}`} style={{ transition: "stroke-dasharray .6s ease" }} />
    </svg>
  );
}

function ResultadoVista({ r, propiedades, prop, onGuardar, onNueva }: { r: Resultado; propiedades: Propiedad[]; prop: Propiedad | null; onGuardar: () => void; onNueva: () => void }) {
  const { pre, informe, datos, supuestos } = r;
  const v = VEREDICTOS[pre.veredicto];
  const col = COLOR_VEREDICTO[pre.veredicto];
  const mejor = pre.mejor;
  const resumen = resumirInforme(informe);
  const maxPrecio = mejor ? precioMaximoUsd(datos, mejor.banco, supuestos) : 0;
  const entran = propiedades.filter((p) => p.estado === "disponible" && (p.precio ?? 0) > 0 && (p.precio ?? 0) <= maxPrecio).sort((a, b) => (b.precio ?? 0) - (a.precio ?? 0)).slice(0, 3);
  const ahorroNecesario = mejor ? Math.max(0, datos.precioUsd + gastosUsd(datos.precioUsd, supuestos.gastosPct) - mejor.prestamoUsd) : 0;
  const telLimpio = r.tel.replace(/\D/g, "");
  const textoWa = mejor ? [
    `Hola ${r.nombre.split(" ")[0]}! Te paso la precalificación para el crédito hipotecario${prop ? ` de "${prop.titulo}"` : ""}:`,
    `• Préstamo aprox.: ${montoTexto(mejor.prestamoUsd, "USD")} en ${mejor.banco.nombre}, a ${mejor.plazoAnios} años.`,
    `• Primera cuota aprox.: ${montoTexto(mejor.cuotaPesos, "ARS")} por mes (se ajusta por UVA).`,
    `• Lo que tenés que poner vos (con gastos): ${montoTexto(ahorroNecesario, "USD")}.`,
    `Son valores de referencia: la aprobación final la da el banco. ¿Coordinamos para avanzar?`,
  ].join("\n") : "";

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-[#E7E9EE] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:bg-[#131316] dark:border-white/[0.08]">
        <div className={`bg-gradient-to-br ${col.banda} px-4 py-5 md:px-6`}>
          <div className="flex items-center gap-5">
            <div className="relative shrink-0">
              <Aro valor={mejor?.relacionCuota ?? 0} color={col.aro} />
              <div className="absolute inset-0 grid place-items-center text-center">
                <div><p className="text-[22px] font-bold leading-none tabular-nums text-slate-900 dark:text-white">{mejor ? pct(mejor.relacionCuota) : "-"}</p><p className="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">del ingreso</p><p className="text-[10px] text-slate-400">tope {mejor ? pct(mejor.banco.relacionCuotaIngreso) : "25 %"}</p></div>
              </div>
            </div>
            <div className="min-w-0">
              <p className={`flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] ${col.texto}`}><span className={`w-2 h-2 rounded-full ${col.punto}`} />Precalificación</p>
              <h2 className="mt-1 text-[21px] md:text-[24px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">{v.titulo}</h2>
              <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-300">{v.texto}</p>
              <p className="mt-2 truncate text-[12.5px] text-slate-500 dark:text-slate-400">{r.nombre} · CUIT {cuitTexto(informe.cuit)}{informe.nombre && nombreLindo(informe.nombre) !== r.nombre ? ` · en el BCRA: ${nombreLindo(informe.nombre)}` : ""}</p>
            </div>
          </div>
        </div>
        {mejor && (
          <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-slate-100 dark:divide-white/[0.06] border-t border-slate-100 dark:border-white/[0.06]">
            {[
              ["Le prestan", montoTexto(mejor.prestamoUsd, "USD"), `${montoTexto(mejor.prestamoPesos, "ARS")}`],
              ["Primera cuota", montoTexto(mejor.cuotaPesos, "ARS"), `${miles(mejor.cuotaUva)} UVA · ${mejor.plazoAnios} años`],
              ["Pone el cliente", montoTexto(ahorroNecesario, "USD"), "con los gastos"],
              ["Le entra hasta", montoTexto(maxPrecio, "USD"), "de precio"],
            ].map(([t, n, d]) => (
              <div key={t} className="px-4 py-3.5 md:px-5 min-w-0">
                <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">{t}</p>
                <p className="mt-0.5 text-[17px] md:text-[18px] font-semibold tabular-nums tracking-tight text-slate-900 dark:text-white whitespace-nowrap">{n}</p>
                <p className="truncate text-[11.5px] text-slate-400">{d}</p>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 dark:border-white/[0.06] px-4 py-3 md:px-5">
          <button type="button" className="im-btn primary" onClick={onGuardar} disabled={!!r.guardadaId}>{r.guardadaId ? "Guardada ✓" : "Guardar consulta"}</button>
          {telLimpio && mejor && (
            <a className="im-btn" href={`https://wa.me/${telLimpio}?text=${encodeURIComponent(textoWa)}`} target="_blank" rel="noopener noreferrer">
              <IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />Mandar por WhatsApp
            </a>
          )}
          <Link className="im-btn" href={`/panel/visitas?nuevo=1`}><IconoPanel src="/icons/panel/calendario.png" alt="" className="w-4 h-4" />Agendar visita</Link>
          <button type="button" className="im-btn md:ml-auto" onClick={onNueva}>Nueva consulta</button>
        </div>
      </section>

      <Tarjeta titulo="Qué mira el banco" icono="/icons/panel/autorizaciones.png">
        <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
          {pre.motivos.map((m) => (
            <li key={m.tema} className="flex items-start gap-3 px-4 py-3 md:px-5">
              <span className={`mt-0.5 grid w-6 h-6 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white ${COLOR_VEREDICTO[m.estado].punto}`}>{m.estado === "apto" ? "✓" : m.estado === "revisar" ? "!" : "✕"}</span>
              <div className="min-w-0"><p className="text-[13px] font-semibold text-slate-900 dark:text-white">{TEMA[m.tema]}</p><p className="text-[12.5px] text-slate-600 dark:text-slate-300">{m.texto}</p></div>
            </li>
          ))}
        </ul>
      </Tarjeta>

      <Tarjeta titulo="Situación en el BCRA" icono="/icons/panel/reportes.png" extra={<Pill color={informe.fuente === "demo" ? "gris" : "azul"}>{informe.fuente === "demo" ? "Ejemplo de la demo" : `BCRA · ${informe.periodo ? mesCorto(informe.periodo) : ""}`}</Pill>}>
        <div className="px-4 py-4 md:px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">Últimos 24 meses</p>
            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              {([[1, "Al día"], [2, "Atraso corto"], [3, "Atraso de +90 días"], [0, "Sin deudas"]] as const).map(([s, t]) => <span key={t} className="flex items-center gap-1"><span className={`w-2.5 h-2.5 rounded-[3px] ${CELDA[s]}`} />{t}</span>)}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-12 md:grid-cols-[repeat(24,minmax(0,1fr))] gap-1">
            {informe.historial.map((m) => (
              <span key={m.periodo} title={`${mesCorto(m.periodo)}: ${m.peorSituacion ? SITUACIONES[m.peorSituacion].corto : "sin deudas"}`} className={`h-7 rounded-[4px] ${CELDA[(m.peorSituacion ?? 0) as Situacion | 0]}`} />
            ))}
          </div>
          {informe.historial.length > 0 && (
            <div className="mt-1.5 flex justify-between text-[10.5px] text-slate-400"><span>{mesCorto(informe.historial[0].periodo)}</span><span>{mesCorto(informe.historial.at(-1)!.periodo)}</span></div>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              ["Deuda total", montoTexto(resumen.deudaTotal, "ARS")],
              ["Bancos", String(resumen.bancos)],
              ["Cheques rech.", String(informe.chequesSinPagar)],
            ].map(([t, n]) => (
              <div key={t} className="rounded-lg bg-slate-50 dark:bg-white/[0.04] px-3 py-2.5 min-w-0">
                <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{t}</p>
                <p className={`text-[13.5px] sm:text-[15px] font-semibold tabular-nums whitespace-nowrap ${t === "Cheques rech." && informe.chequesSinPagar ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"}`}>{n}</p>
              </div>
            ))}
          </div>
        </div>
        {informe.deudas.length === 0 ? (
          <p className="border-t border-slate-100 dark:border-white/[0.06] px-4 py-3 md:px-5 text-[12.5px] text-slate-500 dark:text-slate-400">No tiene deudas informadas por ningún banco ni financiera.</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] border-t border-slate-100 dark:border-white/[0.06]">
            {informe.deudas.map((d) => {
              const s = SITUACIONES[d.situacion];
              return (
                <li key={d.entidad} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 md:px-5">
                  <p className="min-w-0 flex-1 basis-[180px] truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">{nombreLindo(d.entidad)}</p>
                  <p className="w-[110px] text-right text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{montoTexto(d.monto, "ARS")}</p>
                  <div className="sm:w-[150px] flex sm:justify-end items-center gap-1.5"><Pill color={s.color}>{d.situacion} · {s.corto}</Pill></div>
                  {d.diasAtraso > 0 && <p className="basis-full text-[11.5px] text-slate-500 dark:text-slate-400">{d.diasAtraso} días de atraso · {s.texto}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta titulo="Comparar bancos" icono="/icons/panel/tesoreria.png" extra={<span className="text-[11.5px] text-slate-400">Tasas de ejemplo</span>}>
        <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
          {pre.bancos.map((b, i) => {
            const pv = PILL_VER[b.veredicto];
            return (
              <li key={b.banco.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-5">
                <span className={`grid w-9 h-9 shrink-0 place-items-center rounded-lg text-[12px] font-bold dark:bg-white/10 dark:text-slate-200 ${COLOR_BANCO[BANCOS_EJEMPLO.findIndex((x) => x.id === b.banco.id) % COLOR_BANCO.length]}`}>{iniciales(b.banco.nombre.replace(/^Banco /, ""))}</span>
                <div className="min-w-0 flex-1 basis-[150px]">
                  <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{b.banco.nombre}{i === 0 && b.veredicto !== "no_apto" && <span className="ml-2 rounded-full bg-[var(--marca)] px-2 py-0.5 text-[10.5px] font-semibold text-white">Mejor opción</span>}</p>
                  <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">TNA {b.banco.tna} % + UVA · hasta {pct(b.banco.financiacionMax)} · {b.plazoAnios} años</p>
                </div>
                <div className="w-[120px] shrink-0">
                  <p className="text-[13.5px] font-semibold tabular-nums text-slate-900 dark:text-white">{montoTexto(b.cuotaNecesariaPesos, "ARS")}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">primera cuota</p>
                </div>
                <div className="w-[130px] shrink-0">
                  <p className="text-[13px] font-medium tabular-nums text-slate-700 dark:text-slate-200">{montoTexto(b.ingresoNecesario, "ARS")}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">ingreso que pide</p>
                </div>
                <Pill color={pv.color}>{pv.texto}</Pill>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-slate-100 dark:border-white/[0.06] px-4 py-2.5 md:px-5 text-[11.5px] text-slate-400">Dólar {montoTexto(supuestos.dolar, "ARS")} · UVA {montoTexto(supuestos.valorUva, "ARS")} · gastos {supuestos.gastosPct} %. Son valores de referencia: la aprobación y la tasa final las da cada banco.</p>
      </Tarjeta>

      {mejor && !pre.motivos.some((m) => m.tema === "bcra" && m.estado === "no_apto") && (
        <Tarjeta titulo={`Le entran hasta ${montoTexto(maxPrecio, "USD")}`} icono="/icons/panel/consignaciones.png" href="/panel/propiedades" verTodo="Ver cartera">
          {entran.length === 0 ? (
            <Vacio titulo="Nada de tu cartera le entra hoy" texto="Con este ahorro e ingreso no alcanza para ninguna propiedad en venta. Probá con un plazo más largo o sumando otro ingreso." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 md:p-5">
              {entran.map((p) => (
                <Link key={p.id} href="/panel/propiedades" className="group overflow-hidden rounded-lg border border-slate-100 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/20 transition-colors">
                  <div className="[&_.im-photo]:aspect-[16/10]"><FotoPropiedad propiedad={p} sinCartel /></div>
                  <div className="px-3 py-2.5">
                    <p className="truncate text-[12.5px] font-semibold text-slate-900 dark:text-white">{p.titulo}</p>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400"><span className="font-semibold tabular-nums text-slate-800 dark:text-slate-100">{montoTexto(p.precio, "USD")}</span>{p.barrio ? ` · ${p.barrio}` : ""}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Tarjeta>
      )}
    </>
  );
}
