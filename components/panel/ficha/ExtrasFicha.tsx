"use client";

// Cuatro extras de la ficha de la propiedad (22/12/2026, Walter: sumar a lo publicado sin reemplazar nada):
//  1) Honorarios y gastos: cuánto cobrarías si se cierra al precio publicado, lo que gastaste en ella y lo que te queda.
//  2) Historial de precio: lo anota la base sola en cada cambio (sql_019).
//  3) Avisos en portales: dónde está publicada, vistas, consultas, costo y qué le pasa al aviso.
//  4) Informe al dueño: cómo viene la propiedad, listo para WhatsApp.
// Si falta correr sql_019, cada caja lo dice y el resto de la ficha sigue igual. Cuentas en lib/propiedades/ficha.ts y
// lib/marketing/avisosPortal.ts.
import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import IconoPanel from "@/components/panel/IconoPanel";
import Segmento from "@/components/inmo/Segmento";
import { Pill, Tarjeta } from "@/components/inmo/PlataUI";
import {
  CATEGORIAS_GASTO, CATEGORIA_GASTO_LABEL, HONORARIOS_PCT_POR_DEFECTO, puntosPrecio, rentabilidad, resumenPrecios, textoInformeDuenio,
  type CambioPrecio, type CategoriaGasto, type GastoPropiedad,
} from "@/lib/propiedades/ficha";
import { ALERTA_AVISO_LABEL, PORTALES, PORTAL_LABEL, alertaAviso, diasPublicado, tasaConsulta, type Portal } from "@/lib/marketing/avisosPortal";
import type { Moneda, Propiedad } from "@/lib/propiedades/propiedades";

export type PropiedadExtras = Propiedad & { honorarios_pct?: number | null; honorarios_monto?: number | null; propietario_nombre?: string | null; propietario_telefono?: string | null; fecha_captacion?: string | null };
export interface AvisoPortal { id: string; propiedad_id: string; portal: Portal; url: string | null; estado: "publicado" | "pausado" | "finalizado"; costo_mensual: number | null; visitas: number; consultas: number; contactos: number; publicado_at: string }
export interface DatosExtras { gastos: GastoPropiedad[]; precios: CambioPrecio[]; avisos: AvisoPortal[]; falta: boolean }

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number, m: Moneda | string) => `${n < 0 ? "-" : ""}${m === "USD" ? "USD " : "$ "}${miles.format(Math.abs(Math.round(n)))}`;
const fechaCorta = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });
const hoyISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
const num = (v: string) => { const x = Number(v.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(x) ? x : 0; };
const FALTA = "Para usar esto falta un paso en la base (sql_019). Lo hace el equipo antes de publicar.";

/** Cuadradito con el color de cada portal (letras, no logos copiados). */
export function SelloPortal({ sitio, chico }: { sitio: string; chico?: boolean }) {
  const SELLOS: Record<string, [string, string]> = {
    mercadolibre: ["ML", "bg-[#FFE600] text-[#2D3277]"], zonaprop: ["ZP", "bg-[#FF6B00] text-white"], argenprop: ["AP", "bg-[#0E6CC4] text-white"],
    properati: ["PR", "bg-[#7B3FE4] text-white"], instagram: ["IG", "bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white"],
    facebook: ["FB", "bg-[#1877F2] text-white"], web: ["W", "bg-slate-800 text-white"], otro: ["•", "bg-slate-200 text-slate-600"],
  };
  const [txt, cls] = SELLOS[sitio] ?? SELLOS.otro;
  return <span aria-hidden="true" className={`${chico ? "w-6 h-6 text-[9px] rounded-md" : "w-8 h-8 text-[10.5px] rounded-lg"} shrink-0 grid place-items-center font-extrabold tracking-tight shadow-[inset_0_-2px_0_rgba(0,0,0,.08)] ${cls}`}>{txt}</span>;
}

/** Linkea un teléfono argentino a WhatsApp (agrega 549 si falta). */
function linkWa(tel: string | null | undefined, texto: string): string | null {
  let d = (tel ?? "").replace(/\D/g, "");
  if (d.length < 8) return null;
  if (d.startsWith("0")) d = d.slice(1);
  if (!d.startsWith("54")) d = `549${d}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(texto)}`;
}

// ---------- 1) Honorarios y gastos ----------
export function HonorariosYGastos({ p, setP, gastos, setGastos, miId, falta }: {
  p: PropiedadExtras; setP: (p: PropiedadExtras) => void; gastos: GastoPropiedad[]; setGastos: (f: (g: GastoPropiedad[]) => GastoPropiedad[]) => void; miId: string; falta: boolean;
}) {
  const r = rentabilidad(p, gastos);
  const [cat, setCat] = useState<CategoriaGasto>("portales");
  const [detalle, setDetalle] = useState("");
  const [monto, setMonto] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("ARS");
  const [guardando, setGuardando] = useState(false);
  const [editaPct, setEditaPct] = useState(false);
  const [pct, setPct] = useState(String(p.honorarios_pct ?? HONORARIOS_PCT_POR_DEFECTO[p.operacion]));
  const monedas = Object.keys(r.porMoneda) as Moneda[];

  const agregar = async (e: FormEvent) => {
    e.preventDefault();
    const m = num(monto);
    if (!detalle.trim() || m <= 0) { toast("Completá el detalle y el monto", "error"); return; }
    setGuardando(true);
    const { data, error } = await supabase2.from("propiedad_gastos").insert({ propiedad_id: p.id, fecha: hoyISO(), categoria: cat, detalle: detalle.trim().slice(0, 200), monto: m, moneda, creado_por: miId || null }).select("*").single();
    setGuardando(false);
    if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
    setGastos((g) => [data as GastoPropiedad, ...g]);
    setDetalle(""); setMonto("");
    toast("Gasto cargado", "success");
  };
  const borrar = async (id: string) => {
    const { error } = await supabase2.from("propiedad_gastos").delete().eq("id", id);
    if (error) { toast(`No se pudo borrar: ${error.message}`, "error"); return; }
    setGastos((g) => g.filter((x) => x.id !== id));
  };
  const guardarPct = async () => {
    const v = num(pct);
    if (v <= 0 || v > 1000) { toast("Poné un porcentaje válido", "error"); return; }
    const { error } = await supabase2.from("propiedades").update({ honorarios_pct: v }).eq("id", p.id);
    if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
    setP({ ...p, honorarios_pct: v });
    setEditaPct(false);
  };

  return (
    <Tarjeta titulo="Honorarios y gastos" icono="/icons/panel/comisiones.png">
      <div className="p-4 md:p-5 space-y-4">
        {falta && <p className="rounded-lg bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-200">{FALTA}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-500/10 px-3.5 py-3 min-w-0">
            <p className="text-[11.5px] font-medium text-emerald-800/80 dark:text-emerald-200/80">Honorarios al precio publicado</p>
            <p className="mt-1 text-[19px] font-bold tabular-nums text-slate-900 dark:text-white leading-tight">{r.honorarios ? plata(r.honorarios.monto, r.honorarios.moneda) : "—"}</p>
            {editaPct ? (
              <span className="mt-1.5 flex items-center gap-1.5">
                <input className="im-input !h-7 !w-16 !px-2 !text-[12px]" aria-label="Porcentaje de honorarios" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />
                <span className="text-[11.5px] text-slate-500">%{p.operacion === "alquiler" ? " de un mes" : ""}</span>
                <button type="button" className="text-[12px] font-semibold text-slate-800 dark:text-white" onClick={() => void guardarPct()}>Listo</button>
              </span>
            ) : <button type="button" onClick={() => setEditaPct(true)} className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">{r.honorarios ? r.honorarios.base : "Cargá el precio"} · <span className="font-semibold underline-offset-2 hover:underline">Cambiar</span></button>}
          </div>
          <div className="rounded-lg bg-rose-50/70 dark:bg-rose-500/10 px-3.5 py-3 min-w-0">
            <p className="text-[11.5px] font-medium text-rose-800/80 dark:text-rose-200/80">Gastado en ella</p>
            {monedas.some((m) => r.porMoneda[m]!.gastos > 0)
              ? monedas.filter((m) => r.porMoneda[m]!.gastos > 0).map((m) => <p key={m} className="mt-1 text-[19px] font-bold tabular-nums text-slate-900 dark:text-white leading-tight">{plata(r.porMoneda[m]!.gastos, m)}</p>)
              : <p className="mt-1 text-[19px] font-bold text-slate-900 dark:text-white leading-tight">—</p>}
            <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">{r.gastosSobreHonorariosPct != null ? `${String(r.gastosSobreHonorariosPct).replace(".", ",")} % de los honorarios` : "Pesos y dólares por separado"}</p>
          </div>
          <div className="rounded-lg bg-sky-50/70 dark:bg-sky-500/10 px-3.5 py-3 min-w-0">
            <p className="text-[11.5px] font-medium text-sky-800/80 dark:text-sky-200/80">Te queda</p>
            {monedas.length
              ? monedas.map((m) => <p key={m} className={`mt-1 text-[19px] font-bold tabular-nums leading-tight ${r.porMoneda[m]!.resultado < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>{plata(r.porMoneda[m]!.resultado, m)}</p>)
              : <p className="mt-1 text-[19px] font-bold text-slate-900 dark:text-white leading-tight">—</p>}
            <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">Honorarios menos gastos</p>
          </div>
        </div>

        <form onSubmit={agregar} className="rounded-lg border border-slate-100 dark:border-white/[0.08] p-3 space-y-2.5">
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">{CATEGORIAS_GASTO.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold border ${cat === c ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white" : "border-[#E4E6EB] dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5"}`}>{CATEGORIA_GASTO_LABEL[c]}</button>
          ))}</div>
          <div className="flex flex-wrap gap-2">
            <input className="im-input" style={{ flex: "2 1 180px", minWidth: 0 }} aria-label="Detalle del gasto" placeholder="Ej: destacado en Zonaprop por 30 días" value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={200} />
            <input className="im-input" style={{ flex: "1 1 90px", minWidth: 0 }} aria-label="Monto" inputMode="decimal" placeholder="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} />
            <Segmento valor={moneda} opciones={[["ARS", "$"], ["USD", "USD"]]} onCambio={(v) => setMoneda(v as Moneda)} etiqueta="Moneda" />
            <button type="submit" className="im-btn primary" disabled={guardando || falta}>{guardando ? "Guardando..." : "Agregar"}</button>
          </div>
        </form>

        {gastos.length > 0 ? (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {gastos.map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">{g.detalle}</p><p className="text-[11.5px] text-slate-500 dark:text-slate-400">{CATEGORIA_GASTO_LABEL[g.categoria]} · {fechaCorta(g.fecha)}</p></div>
                <span className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(Number(g.monto), g.moneda)}</span>
                <button type="button" onClick={() => void borrar(g.id)} className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" aria-label={`Borrar ${g.detalle}`}><Trash2 className="w-4 h-4" /></button>
              </li>
            ))}
          </ul>
        ) : <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Cargá lo que pagás por esta propiedad (portales, fotos, cartel) y ves cuánto te queda de los honorarios.</p>}
      </div>
    </Tarjeta>
  );
}

// ---------- 2) Historial de precio ----------
export function HistorialPrecio({ p, precios }: { p: PropiedadExtras; precios: CambioPrecio[] }) {
  const puntos = puntosPrecio(precios, p.moneda, p.precio, hoyISO());
  const res = resumenPrecios(precios, p.moneda);
  const cambios = [...precios].filter((c) => c.precio_anterior != null && c.moneda === p.moneda).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <Tarjeta titulo="Historial de precio" icono="/icons/panel/reportes.png">
      <div className="p-4 md:p-5">
        <GraficoPrecio puntos={puntos} moneda={p.moneda} />
        <div className="mt-4 grid grid-cols-3 gap-2">
          <MiniDato k="Precio inicial" v={res.primerPrecio ? plata(res.primerPrecio, p.moneda) : "—"} />
          <MiniDato k="Veces que bajó" v={String(res.bajas)} />
          <MiniDato k="Bajó en total" v={res.bajado ? plata(res.bajado, p.moneda) : "—"} />
        </div>
        {cambios.length > 0 && (
          <ul className="mt-3 space-y-1.5">{cambios.slice(0, 5).map((c) => {
            const bajo = Number(c.precio_nuevo) < Number(c.precio_anterior);
            return (
              <li key={c.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300"><span className={`w-1.5 h-1.5 rounded-full ${bajo ? "bg-rose-500" : "bg-emerald-500"}`} />{bajo ? "Bajó" : "Subió"} a <b className="tabular-nums text-slate-900 dark:text-white">{plata(Number(c.precio_nuevo), c.moneda)}</b></span>
                <span className="text-slate-400">{fechaCorta(c.created_at)}</span>
              </li>
            );
          })}</ul>
        )}
      </div>
    </Tarjeta>
  );
}

function MiniDato({ k, v }: { k: string; v: string }) {
  return <div className="rounded-lg bg-slate-50 dark:bg-white/[0.04] px-3 py-2 min-w-0"><p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{k}</p><p className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white truncate">{v}</p></div>;
}

/** Precio en el tiempo, en escalones (queda igual hasta el próximo cambio). SVG propio, con el color de la marca. */
function GraficoPrecio({ puntos, moneda }: { puntos: { fecha: string; precio: number }[]; moneda: Moneda }) {
  if (puntos.length < 2) return <p className="text-[13px] text-slate-500 dark:text-slate-400">Cargá el precio para ver su historial.</p>;
  const W = 520, H = 150, PX = 8, PY = 16;
  const precios = puntos.map((x) => x.precio);
  const min = Math.min(...precios), max = Math.max(...precios);
  const rango = max - min || max * 0.1 || 1;
  const x = (i: number) => PX + (i / (puntos.length - 1)) * (W - PX * 2);
  const y = (v: number) => PY + (1 - (v - (min - rango * 0.15)) / (rango * 1.3)) * (H - PY * 2);
  let d = `M ${x(0)} ${y(puntos[0].precio)}`;
  for (let i = 1; i < puntos.length; i++) d += ` H ${x(i)} V ${y(puntos[i].precio)}`;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[150px]" role="img" aria-label="Historial de precio">
        <defs><linearGradient id="g-precio-ficha" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--im-brand,#2563eb)" stopOpacity=".18" /><stop offset="100%" stopColor="var(--im-brand,#2563eb)" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={0} x2={W} y1={H * t} y2={H * t} stroke="currentColor" className="text-slate-100 dark:text-white/[0.06]" />)}
        <path d={`${d} V ${H} H ${x(0)} Z`} fill="url(#g-precio-ficha)" />
        <path d={d} fill="none" stroke="var(--im-brand,#2563eb)" strokeWidth={2.5} strokeLinejoin="round" />
        {puntos.map((pt, i) => <circle key={i} cx={x(i)} cy={y(pt.precio)} r={i === puntos.length - 1 ? 5 : 3.5} fill="var(--im-brand,#2563eb)" stroke="white" strokeWidth={2} />)}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400"><span>{fechaCorta(puntos[0].fecha)} · {plata(puntos[0].precio, moneda)}</span><span className="font-semibold text-slate-800 dark:text-slate-100">Hoy · {plata(puntos[puntos.length - 1].precio, moneda)}</span></div>
    </div>
  );
}

// ---------- 3) Avisos en portales ----------
export function AvisosPortales({ p, avisos, setAvisos, falta }: { p: PropiedadExtras; avisos: AvisoPortal[]; setAvisos: (f: (a: AvisoPortal[]) => AvisoPortal[]) => void; falta: boolean }) {
  const [editando, setEditando] = useState<{ portal: Portal; url: string; visitas: string; consultas: string; costo: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const libres = PORTALES.filter((x) => !avisos.some((a) => a.portal === x));
  const abrir = (portal: Portal) => {
    const a = avisos.find((x) => x.portal === portal);
    setEditando({ portal, url: a?.url ?? "", visitas: a ? String(a.visitas) : "", consultas: a ? String(a.consultas + a.contactos) : "", costo: a?.costo_mensual ? String(a.costo_mensual) : "" });
  };
  const guardar = async () => {
    if (!editando) return;
    const url = editando.url.trim();
    if (url && !/^https:\/\/\S+$/i.test(url)) { toast("El link tiene que empezar con https://", "error"); return; }
    setGuardando(true);
    const ya = avisos.find((a) => a.portal === editando.portal);
    const fila = { propiedad_id: p.id, portal: editando.portal, url: url || null, visitas: Math.round(num(editando.visitas)), consultas: Math.round(num(editando.consultas)), contactos: 0, costo_mensual: num(editando.costo) || null, estado: "publicado", updated_at: new Date().toISOString() };
    const { data, error } = ya
      ? await supabase2.from("propiedad_avisos").update(fila).eq("id", ya.id).select("*").single()
      : await supabase2.from("propiedad_avisos").insert(fila).select("*").single();
    setGuardando(false);
    if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
    setAvisos((lista) => (ya ? lista.map((a) => (a.id === ya.id ? (data as AvisoPortal) : a)) : [...lista, data as AvisoPortal]));
    setEditando(null);
    toast("Aviso guardado", "success");
  };
  const pausar = async (a: AvisoPortal) => {
    const estado = a.estado === "publicado" ? "pausado" : "publicado";
    const { error } = await supabase2.from("propiedad_avisos").update({ estado }).eq("id", a.id);
    if (error) { toast(`No se pudo cambiar: ${error.message}`, "error"); return; }
    setAvisos((lista) => lista.map((x) => (x.id === a.id ? { ...x, estado } : x)));
  };

  return (
    <Tarjeta titulo="Avisos en portales" icono="/icons/panel/marketing.png" extra={!falta && libres.length > 0 && !editando ? <button type="button" className="text-[12.5px] font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200" onClick={() => abrir(libres[0])}>+ Sumar</button> : undefined}>
      <div className="p-4 md:p-5">
        {falta && <p className="mb-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-800 dark:text-amber-200">{FALTA}</p>}
        {avisos.length ? (
          <ul className="space-y-2.5">
            {avisos.map((a) => {
              const dias = Math.max(1, diasPublicado(a.publicado_at));
              const alerta = a.estado === "publicado" ? alertaAviso({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos, dias }) : null;
              const tasa = tasaConsulta({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos });
              return (
                <li key={a.id} className="rounded-lg border border-slate-100 dark:border-white/[0.08] p-3">
                  <div className="flex items-center gap-3">
                    <SelloPortal sitio={a.portal} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900 dark:text-white">{PORTAL_LABEL[a.portal]}{a.estado !== "publicado" && <Pill color="gris">Pausado</Pill>}</p>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{dias} días{a.costo_mensual ? ` · ${plata(Number(a.costo_mensual), "ARS")} por mes` : " · gratis"}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-md bg-slate-50 dark:bg-white/[0.04] py-2 text-center">
                    <Metrica k="Vistas" v={miles.format(a.visitas)} /><Metrica k="Consultas" v={miles.format(a.consultas + a.contactos)} /><Metrica k="Cada 100 vistas" v={String(tasa).replace(".", ",")} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    {alerta ? <Pill color={alerta === "rinde_bien" ? "verde" : alerta === "sin_visitas" ? "ambar" : "rojo"}>{ALERTA_AVISO_LABEL[alerta]}</Pill> : <span className="text-[11.5px] text-slate-400">{a.estado !== "publicado" ? "Pausado: no suma vistas" : dias < 7 ? "Se evalúa a los 7 días" : "Rinde normal"}</span>}
                    <span className="flex flex-wrap gap-1.5">
                      {a.url && <a href={a.url} target="_blank" rel="noopener noreferrer" className="im-btn" style={{ height: 28, fontSize: 12 }}>Ver</a>}
                      <button type="button" className="im-btn" style={{ height: 28, fontSize: 12 }} onClick={() => abrir(a.portal)}>Actualizar</button>
                      <button type="button" className="im-btn" style={{ height: 28, fontSize: 12 }} onClick={() => void pausar(a)}>{a.estado === "publicado" ? "Pausar" : "Reactivar"}</button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : !editando && <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Sumá dónde la publicaste (Zonaprop, Argenprop, Mercado Libre, redes) y ves qué aviso trae más consultas y cuánto te cuesta cada una.</p>}
        {editando && (
          <div className="mt-3 rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#F8F9FB] dark:bg-white/[0.03] p-3 space-y-2.5">
            <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">{PORTALES.map((x) => (
              <button key={x} type="button" onClick={() => setEditando({ ...editando, portal: x })} aria-pressed={editando.portal === x} className={`shrink-0 flex items-center gap-1.5 rounded-full pl-1 pr-3 py-1 text-[12px] font-semibold border ${editando.portal === x ? "border-slate-900 dark:border-white bg-white dark:bg-white/10 text-slate-900 dark:text-white" : "border-transparent text-slate-500"}`}><SelloPortal sitio={x} chico />{PORTAL_LABEL[x]}</button>
            ))}</div>
            <input className="im-input w-full" aria-label="Link del aviso" inputMode="url" placeholder="https://... (opcional)" value={editando.url} onChange={(e) => setEditando({ ...editando, url: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <input className="im-input" aria-label="Vistas" inputMode="numeric" placeholder="Vistas" value={editando.visitas} onChange={(e) => setEditando({ ...editando, visitas: e.target.value })} />
              <input className="im-input" aria-label="Consultas" inputMode="numeric" placeholder="Consultas" value={editando.consultas} onChange={(e) => setEditando({ ...editando, consultas: e.target.value })} />
              <input className="im-input" aria-label="Costo por mes en pesos" inputMode="numeric" placeholder="$ por mes" value={editando.costo} onChange={(e) => setEditando({ ...editando, costo: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2"><button type="button" className="im-btn" onClick={() => setEditando(null)}>Cancelar</button><button type="button" className="im-btn primary" onClick={() => void guardar()} disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button></div>
            <p className="text-[11.5px] text-slate-400">Los números los ves en el panel de cada portal.</p>
          </div>
        )}
      </div>
    </Tarjeta>
  );
}

function Metrica({ k, v }: { k: string; v: string }) {
  return <span><span className="block text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{v}</span><span className="block text-[10.5px] text-slate-400">{k}</span></span>;
}

// ---------- 4) Informe al dueño ----------
export function InformeDuenio({ p, setP, avisos, visitas, proximaVisita, empresa, falta }: {
  p: PropiedadExtras; setP: (p: PropiedadExtras) => void; avisos: AvisoPortal[]; visitas: number; proximaVisita: string | null; empresa: string | null; falta: boolean;
}) {
  const [nombre, setNombre] = useState(p.propietario_nombre ?? "");
  const [tel, setTel] = useState(p.propietario_telefono ?? "");
  const [editando, setEditando] = useState(!p.propietario_nombre && !p.propietario_telefono);
  const activos = avisos.filter((a) => a.estado !== "finalizado");
  const vistas = activos.reduce((s, a) => s + a.visitas, 0);
  const consultas = activos.reduce((s, a) => s + a.consultas + a.contactos, 0);
  const dias = Math.max(1, diasPublicado(p.created_at));
  const alertas = activos.map((a) => alertaAviso({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos, dias: Math.max(1, diasPublicado(a.publicado_at)) }));
  const sugerencia = alertas.includes("mirado_sin_consultas") ? "Muchos la miran pero pocos consultan: te propongo revisar el precio juntos." : alertas.includes("sin_visitas") ? "Para que la vea más gente, te propongo renovar las fotos y destacar el aviso." : null;
  const texto = textoInformeDuenio({ duenio: p.propietario_nombre ?? null, titulo: p.titulo, inmobiliaria: empresa || "la inmobiliaria", dias, vistas, consultas, visitas, proximaVisita, sugerencia });
  const wa = linkWa(p.propietario_telefono, texto);

  const guardar = async () => {
    const { error } = await supabase2.from("propiedades").update({ propietario_nombre: nombre.trim() || null, propietario_telefono: tel.trim() || null }).eq("id", p.id);
    if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
    setP({ ...p, propietario_nombre: nombre.trim() || null, propietario_telefono: tel.trim() || null });
    setEditando(false);
    toast("Dueño guardado", "success");
  };

  return (
    <Tarjeta titulo="Informe al dueño" icono="/icons/panel/whatsapp.png" extra={!editando && !falta ? <button type="button" className="text-[12.5px] font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200" onClick={() => setEditando(true)}>Dueño</button> : undefined}>
      <div className="p-4 md:p-5 space-y-3">
        {editando && !falta && (
          <div className="grid grid-cols-2 gap-2">
            <input className="im-input" aria-label="Nombre del dueño" placeholder="Nombre del dueño" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} />
            <input className="im-input" aria-label="WhatsApp del dueño" inputMode="tel" placeholder="WhatsApp" value={tel} onChange={(e) => setTel(e.target.value)} maxLength={30} />
            <button type="button" className="im-btn primary col-span-2 justify-center" onClick={() => void guardar()}>Guardar dueño</button>
          </div>
        )}
        <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 rounded-xl rounded-tl-sm bg-[#DCF8C6] dark:bg-emerald-500/15 p-3 shadow-sm">{texto}</pre>
        <div className="flex gap-2">
          {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="im-btn primary flex-1 justify-center"><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />Mandar por WhatsApp</a>
            : <span className="flex-1 text-[12px] text-slate-500 dark:text-slate-400 self-center">{falta ? "Se activa con el paso de la base." : "Cargá el WhatsApp del dueño para mandárselo con un toque."}</span>}
          <button type="button" className="im-btn" onClick={() => { void navigator.clipboard?.writeText(texto); toast("Copiado", "success"); }}>Copiar</button>
        </div>
      </div>
    </Tarjeta>
  );
}
