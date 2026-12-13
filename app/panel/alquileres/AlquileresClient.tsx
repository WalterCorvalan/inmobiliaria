"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import Segmento from "@/components/inmo/Segmento";
import IconoPanel from "@/components/panel/IconoPanel";
import { Cifra, FONDOS, Pestanas, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { montoTexto } from "@/lib/finanzas/finanzas";
import { mesTexto, proximoDato, sumarMes, ultimoMes, variacionMensual, type Indices } from "@/lib/alquileres/ipc";
import {
  CADA_MESES, DURACIONES, INDICES, agendaDeAjustes, avanceContrato, avisoInquilino, avisoPropietario, calcularAjuste, conPorcentaje, diasEntre, diasParaVencer,
  fechaTexto, fechasDeAjuste, finContrato, montoVigente, origenAjuste, proximoAjuste, resumenCartera, telefonoWhatsApp, ultimoMonto, urgenciaAjuste,
  type Ajuste, type Calculo, type Contrato, type IndiceAjuste, type MonedaAlquiler, type ProximoAjuste,
} from "@/lib/alquileres/alquileres";

export interface PropiedadAlquiler { id: string; codigo: string | null; titulo: string; barrio: string | null; precio: number | null; moneda: string | null; estado: string | null }
interface Opcion { id: string; nombre: string }
type Pestana = "vigentes" | "por_vencer" | "terminados";
interface Aplicando { contrato: Contrato; fecha: string; montoAnterior: number; calculo: Calculo }

const iniciales = (t: string) => t.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
const num = (t: string) => { const n = Number(String(t).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : 0; };
const miles = (n: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Math.round(n));
const pct = (n: number) => `${new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(n)} %`;
const plata = (n: number, m: MonedaAlquiler) => montoTexto(n, m);
const AVATAR = ["bg-sky-100 text-sky-700", "bg-violet-100 text-violet-700", "bg-emerald-100 text-emerald-700", "bg-amber-100 text-amber-700", "bg-rose-100 text-rose-700", "bg-teal-100 text-teal-700"];
const colorAvatar = (id: string) => AVATAR[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR.length];

function cuandoTexto(fecha: string, hoy: string): string {
  const d = diasEntre(hoy, fecha);
  if (d === 0) return "hoy";
  if (d === 1) return "mañana";
  if (d < 0) return d === -1 ? "desde ayer" : `hace ${-d} días`;
  return d <= 45 ? `en ${d} días` : fechaTexto(fecha, true);
}

export default function AlquileresClient({ contratosIniciales, ajustesIniciales, propiedades, asesores, miId, inmobiliaria, indices, fuenteIpc, hoy, aviso, abrir }: {
  contratosIniciales: Contrato[]; ajustesIniciales: Ajuste[]; propiedades: PropiedadAlquiler[]; asesores: Opcion[]; miId: string; inmobiliaria: string | null;
  indices: Indices; fuenteIpc: "indec" | "tabla"; hoy: string; aviso: string | null; abrir: { contrato: string | null; nuevo: boolean; propiedad: string | null };
}) {
  const [contratos, setContratos] = useState(contratosIniciales);
  const [ajustes, setAjustes] = useState(ajustesIniciales);
  const [pestana, setPestana] = useState<Pestana>("vigentes");
  const [busqueda, setBusqueda] = useState("");
  const [nuevo, setNuevo] = useState(abrir.nuevo);
  const [verId, setVerId] = useState<string | null>(abrir.contrato);
  const [aplicando, setAplicando] = useState<Aplicando | null>(null);
  const asesor = (id: string | null) => asesores.find((a) => a.id === id)?.nombre ?? null;

  const resumen = useMemo(() => resumenCartera(contratos, ajustes, hoy), [contratos, ajustes, hoy]);
  const agenda = useMemo(() => agendaDeAjustes(contratos, ajustes, indices, hoy), [contratos, ajustes, indices, hoy]);
  const paraHacer = agenda.filter((a) => a.urgencia !== "mas_adelante");
  const masAdelante = agenda.filter((a) => a.urgencia === "mas_adelante").slice(0, 3);

  const porVencer = (c: Contrato) => c.estado === "vigente" && diasParaVencer(c, hoy) <= 90;
  const cuenta = { vigentes: contratos.filter((c) => c.estado === "vigente").length, por_vencer: contratos.filter(porVencer).length, terminados: contratos.filter((c) => c.estado !== "vigente").length };
  const q = busqueda.trim().toLowerCase();
  const visibles = contratos
    .filter((c) => (pestana === "vigentes" ? c.estado === "vigente" : pestana === "por_vencer" ? porVencer(c) : c.estado !== "vigente"))
    .filter((c) => !q || `${c.inquilino_nombre} ${c.propiedad_descripcion} ${c.propietario_nombre ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => (pestana === "por_vencer" ? finContrato(a).localeCompare(finContrato(b)) : a.inquilino_nombre.localeCompare(b.inquilino_nombre)));
  const ver = contratos.find((c) => c.id === verId) ?? null;

  const empezarAjuste = (c: Contrato, fecha: string) => {
    const montoAnterior = ultimoMonto(c, ajustes);
    setAplicando({ contrato: c, fecha, montoAnterior, calculo: calcularAjuste(c, montoAnterior, fecha, indices) });
  };
  const marcarAvisado = async (a: Ajuste) => {
    if (a.avisado_at) return;
    const avisado_at = new Date().toISOString();
    setAjustes((prev) => prev.map((x) => (x.id === a.id ? { ...x, avisado_at } : x)));
    const { error } = await supabase2.from("ajustes_alquiler").update({ avisado_at }).eq("id", a.id);
    if (error) toast(`No se pudo marcar el aviso: ${error.message}`, "error");
  };

  return (
    <div className="im-page">
      <div className="im-head">
        <div><h1>Alquileres</h1><p>Tus contratos, cuándo toca cada ajuste y el monto nuevo con el IPC del INDEC, listo para avisarle al inquilino.</p></div>
        <button type="button" className="im-btn primary" onClick={() => setNuevo(true)}>Nuevo contrato</button>
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/convenio.png" fondo={FONDOS.azul} titulo="Contratos vigentes" valor={resumen.vigentes} detalle={resumen.porVencer ? `${resumen.porVencer} ${resumen.porVencer === 1 ? "vence" : "vencen"} en los próximos 3 meses` : "Ninguno vence pronto"} />
        <Cifra icono="/icons/panel/cobros.png" fondo={FONDOS.verde} titulo="Alquileres por mes" valor={plata(resumen.alquileresMes, "ARS")} detalle="Lo que pagan hoy los inquilinos" />
        <Cifra icono="/icons/panel/tesoreria.png" fondo={FONDOS.violeta} titulo="Te deja la administración" valor={plata(resumen.comisionMes, "ARS")} tono={resumen.comisionMes ? "ok" : undefined} detalle="Por mes, con el % de cada contrato" />
        <Cifra icono="/icons/panel/alertas.png" fondo={resumen.atrasados ? FONDOS.rosa : FONDOS.ambar} titulo="Ajustes para hacer" valor={resumen.atrasados + resumen.ajustesEsteMes} tono={resumen.atrasados ? "mal" : undefined}
          detalle={resumen.atrasados ? `${resumen.atrasados} ya ${resumen.atrasados === 1 ? "tendría" : "tendrían"} que estar aplicados` : "En los próximos 30 días"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Tarjeta titulo="Ajustes para hacer" icono="/icons/panel/calendario.png" extra={<span className="text-[11.5px] text-slate-400">Próximos 30 días</span>}>
          {paraHacer.length === 0 ? (
            <Vacio titulo="No hay ajustes para hacer este mes" texto={masAdelante[0] ? `El próximo es el ${fechaTexto(masAdelante[0].fecha)} (${masAdelante[0].contrato.inquilino_nombre}).` : "Cuando cargues contratos con ajuste, acá te aparece cada uno unos días antes."} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {paraHacer.map((a) => <FilaAjuste key={a.contrato.id} a={a} hoy={hoy} onAplicar={() => empezarAjuste(a.contrato, a.fecha)} onVer={() => setVerId(a.contrato.id)} />)}
            </ul>
          )}
          {paraHacer.length > 0 && masAdelante.length > 0 && (
            <p className="border-t border-slate-100 dark:border-white/[0.06] px-4 py-2.5 md:px-5 text-[12px] text-slate-500 dark:text-slate-400">
              Después: {masAdelante.map((a) => `${a.contrato.inquilino_nombre.split(" ")[0]} el ${fechaTexto(a.fecha, true)}`).join(" · ")}
            </p>
          )}
        </Tarjeta>
        <TarjetaIpc indices={indices} fuente={fuenteIpc} />
      </div>

      <Tarjeta titulo="Contratos" icono="/icons/panel/expedientes.png" extra={
        <input className="im-input hidden sm:block" style={{ height: 34, width: 220 }} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar inquilino o propiedad" aria-label="Buscar contrato" />
      }>
        <Pestanas<Pestana> valor={pestana} onCambio={setPestana} etiqueta="Contratos" opciones={[
          { id: "vigentes", texto: "Vigentes", n: cuenta.vigentes }, { id: "por_vencer", texto: "Por vencer", n: cuenta.por_vencer }, { id: "terminados", texto: "Terminados", n: cuenta.terminados },
        ]} />
        <div className="sm:hidden border-b border-slate-100 dark:border-white/[0.06] px-4 py-2.5">
          <input className="im-input w-full" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar inquilino o propiedad" aria-label="Buscar contrato" />
        </div>
        {visibles.length === 0 ? (
          contratos.length === 0
            ? <Vacio titulo="Todavía no cargaste contratos" texto="Tocá “Nuevo contrato”: con la fecha de inicio, el monto y cada cuánto se ajusta, el panel te avisa cada ajuste y te arma el mensaje." />
            : <Vacio titulo="No hay contratos acá" texto={q ? "Probá con otro nombre." : "Cuando haya, aparecen en esta pestaña."} />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibles.map((c) => <FilaContrato key={c.id} c={c} ajustes={ajustes} hoy={hoy} asesor={asesor(c.asesor_id)} onVer={() => setVerId(c.id)} />)}
          </ul>
        )}
      </Tarjeta>

      {nuevo && (
        <ModalNuevo propiedades={propiedades} propiedadInicial={abrir.propiedad} miId={miId} hoy={hoy} onClose={() => setNuevo(false)}
          onCreado={(c) => { setContratos((prev) => [c, ...prev]); setNuevo(false); setPestana("vigentes"); setVerId(c.id); toast("Contrato guardado"); }} />
      )}
      {ver && !aplicando && (
        <ModalContrato c={ver} ajustes={ajustes.filter((a) => a.contrato_id === ver.id)} indices={indices} hoy={hoy} asesor={asesor(ver.asesor_id)} inmobiliaria={inmobiliaria}
          onClose={() => setVerId(null)} onAplicar={(f) => empezarAjuste(ver, f)} onAvisado={marcarAvisado}
          onEstado={async (estado) => {
            const { error } = await supabase2.from("contratos_alquiler").update({ estado, updated_at: new Date().toISOString() }).eq("id", ver.id);
            if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
            setContratos((prev) => prev.map((x) => (x.id === ver.id ? { ...x, estado } : x)));
            toast(estado === "vigente" ? "El contrato volvió a vigente" : "Contrato terminado");
          }} />
      )}
      {aplicando && (
        <ModalAplicar ap={aplicando} miId={miId} inmobiliaria={inmobiliaria} onClose={() => setAplicando(null)} onAvisado={marcarAvisado}
          onGuardado={(a) => setAjustes((prev) => [...prev, a])} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- filas

function Fecha({ fecha, hoy }: { fecha: string; hoy: string }) {
  const u = urgenciaAjuste(fecha, hoy);
  const [d, m] = fechaTexto(fecha, true).split(" ");
  return (
    <div className={`grid w-12 h-12 shrink-0 place-items-center rounded-xl text-center leading-none ${u === "atrasado" ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" : "bg-[#0145F2]/10 text-[#0145F2] dark:bg-white/10 dark:text-white"}`}>
      <div><p className="text-[17px] font-bold tabular-nums">{d}</p><p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wide">{m}</p></div>
    </div>
  );
}

function FilaAjuste({ a, hoy, onAplicar, onVer }: { a: ProximoAjuste; hoy: string; onAplicar: () => void; onVer: () => void }) {
  const { contrato: c, calculo } = a;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-3.5 md:px-5">
      <Fecha fecha={a.fecha} hoy={hoy} />
      <button type="button" onClick={onVer} className="min-w-0 flex-1 basis-[180px] text-left">
        <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{c.inquilino_nombre}</p>
        <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{c.propiedad_descripcion}</p>
        <p className={`mt-0.5 text-[11.5px] font-medium ${a.urgencia === "atrasado" ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"}`}>
          {a.urgencia === "atrasado" ? `Atrasado: tocaba ${cuandoTexto(a.fecha, hoy)}` : `Rige ${cuandoTexto(a.fecha, hoy)}`} · {INDICES[c.indice].corto}{c.indice === "ipc" ? ` cada ${c.cada_meses} meses` : ""}
        </p>
      </button>
      <div className="w-full sm:w-auto sm:min-w-[190px] sm:text-right">
        <p className="text-[12px] tabular-nums text-slate-400 line-through decoration-slate-300">{plata(a.montoActual, c.moneda)}</p>
        <p className="text-[16px] font-semibold tabular-nums tracking-tight text-slate-900 dark:text-white">{plata(calculo.montoNuevo, c.moneda)}</p>
        <p className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">+{pct(calculo.porcentaje)}{!calculo.completo && <span className="ml-1 font-medium text-amber-600 dark:text-amber-400">estimado</span>}</p>
      </div>
      <button type="button" className="im-btn primary w-full justify-center sm:w-auto" onClick={onAplicar}>Aplicar y avisar</button>
    </li>
  );
}

function FilaContrato({ c, ajustes, hoy, asesor, onVer }: { c: Contrato; ajustes: Ajuste[]; hoy: string; asesor: string | null; onVer: () => void }) {
  const monto = montoVigente(c, ajustes, hoy);
  const prox = proximoAjuste(c, ajustes);
  const avance = avanceContrato(c, hoy);
  const vence = diasParaVencer(c, hoy);
  return (
    <li>
      <button type="button" onClick={onVer} className="w-full text-left flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 md:px-5 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]">
        <span className={`grid w-10 h-10 shrink-0 place-items-center rounded-full text-[13px] font-bold dark:bg-white/10 dark:text-slate-200 ${colorAvatar(c.id)}`}>{iniciales(c.inquilino_nombre)}</span>
        <div className="min-w-0 flex-1 basis-[200px]">
          <p className="truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{c.inquilino_nombre}</p>
          <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{c.propiedad_descripcion}{c.propietario_nombre ? ` · dueño: ${c.propietario_nombre}` : ""}</p>
        </div>
        <div className="w-[150px] shrink-0">
          <p className="text-[13.5px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(monto, c.moneda)}</p>
          <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">{INDICES[c.indice].corto}{c.indice !== "ninguno" ? ` cada ${c.cada_meses} meses` : ""}</p>
        </div>
        <div className="hidden md:block w-[150px] shrink-0">
          <p className="text-[12.5px] font-medium text-slate-700 dark:text-slate-200">{prox ? `Ajuste ${fechaTexto(prox, true)}` : "Sin más ajustes"}</p>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{asesor ? asesor.split(" ")[0] : "Sin asesor"}</p>
        </div>
        <div className="w-full sm:w-[170px] shrink-0">
          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{c.estado !== "vigente" ? (c.estado === "rescindido" ? "Rescindido" : "Terminado") : vence < 0 ? "Venció" : vence <= 90 ? <span className="font-semibold text-amber-600 dark:text-amber-400">Vence en {vence} días</span> : "Vence"}</span>
            <span className="tabular-nums">{fechaTexto(finContrato(c), true)} {finContrato(c).slice(2, 4)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
            <div className={`h-full rounded-full ${c.estado !== "vigente" ? "bg-slate-300 dark:bg-white/20" : vence <= 90 ? "bg-amber-400" : "bg-[#0145F2]"}`} style={{ width: `${Math.round(avance * 100)}%` }} />
          </div>
        </div>
      </button>
    </li>
  );
}

// ---------------------------------------------------------------- IPC

function TarjetaIpc({ indices, fuente }: { indices: Indices; fuente: "indec" | "tabla" }) {
  const ultimo = ultimoMes(indices);
  const meses = ultimo ? Array.from({ length: 8 }, (_, i) => sumarMes(ultimo, i - 7)) : [];
  const vars = meses.map((m) => ({ mes: m, v: variacionMensual(indices, m) }));
  const max = Math.max(1, ...vars.map((x) => x.v ?? 0));
  const anual = ultimo && indices[sumarMes(ultimo, -12)] ? (indices[ultimo] / indices[sumarMes(ultimo, -12)] - 1) * 100 : null;
  const prox = proximoDato(indices);
  return (
    <Tarjeta titulo="Inflación del INDEC" icono="/icons/panel/reportes.png" extra={<Pill color={fuente === "indec" ? "verde" : "gris"}>{fuente === "indec" ? "En vivo" : "Guardado"}</Pill>}>
      <div className="px-4 py-4 md:px-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">{ultimo ? `IPC de ${mesTexto(ultimo)}` : "IPC"}</p>
            <p className="text-[26px] font-semibold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">{vars.at(-1)?.v != null ? pct(vars.at(-1)!.v!) : "-"}</p>
          </div>
          {anual !== null && <div className="text-right"><p className="text-[11.5px] text-slate-500 dark:text-slate-400">Últimos 12 meses</p><p className="text-[15px] font-semibold tabular-nums text-slate-800 dark:text-slate-100">{pct(Math.round(anual * 10) / 10)}</p></div>}
        </div>
        <div className="mt-4 flex h-[92px] items-end gap-1.5" aria-label="Inflación de los últimos 8 meses">
          {vars.map((x, i) => (
            <div key={x.mes} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">{x.v != null ? String(x.v).replace(".", ",") : ""}</span>
              <span className={`w-full rounded-t-[5px] ${i === vars.length - 1 ? "bg-[#0145F2]" : "bg-[#0145F2]/10 dark:bg-white/15"}`} style={{ height: `${Math.max(6, ((x.v ?? 0) / max) * 58)}px` }} title={`${mesTexto(x.mes)}: ${x.v ?? "-"} %`} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1.5">{vars.map((x) => <span key={x.mes} className="flex-1 text-center text-[10px] text-slate-400">{mesTexto(x.mes, true).split(" ")[0]}</span>)}</div>
      </div>
      <p className="border-t border-slate-100 dark:border-white/[0.06] px-4 py-2.5 md:px-5 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        {fuente === "indec" ? "Se actualiza solo con la serie oficial del INDEC." : `Datos del INDEC guardados en el panel${ultimo ? `, hasta ${mesTexto(ultimo).split(" ")[0]}` : ""}.`}
        {prox ? ` El de ${mesTexto(prox.mes).split(" ")[0]} sale a ${prox.saleEn}.` : ""}
      </p>
    </Tarjeta>
  );
}

// ---------------------------------------------------------------- detalle del contrato

function ModalContrato({ c, ajustes, indices, hoy, asesor, inmobiliaria, onClose, onAplicar, onAvisado, onEstado }: {
  c: Contrato; ajustes: Ajuste[]; indices: Indices; hoy: string; asesor: string | null; inmobiliaria: string | null;
  onClose: () => void; onAplicar: (fecha: string) => void; onAvisado: (a: Ajuste) => void; onEstado: (e: Contrato["estado"]) => void;
}) {
  const [seguro, setSeguro] = useState(false);
  const fechas = fechasDeAjuste(c);
  const hechos = new Map(ajustes.map((a) => [a.fecha.slice(0, 10), a]));
  const prox = proximoAjuste(c, ajustes);
  const monto = montoVigente(c, ajustes, hoy);
  const estimado = prox ? calcularAjuste(c, ultimoMonto(c, ajustes), prox, indices) : null;
  const telInq = telefonoWhatsApp(c.inquilino_telefono), telDue = telefonoWhatsApp(c.propietario_telefono);
  const vence = diasParaVencer(c, hoy);
  const totalSubio = monto / Number(c.monto_inicial) - 1;

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={`Contrato de ${c.inquilino_nombre}`} onClick={onClose}>
      <div className="im-modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`grid w-11 h-11 shrink-0 place-items-center rounded-full text-[14px] font-bold dark:bg-white/10 dark:text-slate-200 ${colorAvatar(c.id)}`}>{iniciales(c.inquilino_nombre)}</span>
            <div className="min-w-0"><h2 className="truncate">{c.inquilino_nombre}</h2><p className="im-modal-sub truncate">{c.propiedad_descripcion}</p></div>
          </div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-100 dark:divide-white/[0.06] border-b border-slate-100 dark:border-white/[0.06]">
          {[
            ["Alquiler hoy", plata(monto, c.moneda), totalSubio > 0.0005 ? `+${pct(Math.round(totalSubio * 1000) / 10)} desde el inicio` : "Monto del inicio"],
            ["Próximo ajuste", prox ? fechaTexto(prox, true) : "-", estimado ? `≈ ${plata(estimado.montoNuevo, c.moneda)}` : "No quedan"],
            ["Índice", INDICES[c.indice].corto, c.indice === "fijo" ? `${c.porcentaje_fijo ?? 0} % cada ${c.cada_meses} meses` : c.indice === "ipc" ? `Cada ${c.cada_meses} meses` : "Monto fijo"],
            ["Vence", `${fechaTexto(finContrato(c), true)} ${finContrato(c).slice(0, 4)}`, c.estado !== "vigente" ? "Terminado" : vence < 0 ? "Ya venció" : `En ${vence} días`],
          ].map(([t, n, d]) => (
            <div key={t} className="min-w-0 px-4 py-3">
              <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">{t}</p>
              <p className="mt-0.5 truncate text-[16px] font-semibold tabular-nums tracking-tight text-slate-900 dark:text-white">{n}</p>
              <p className="truncate text-[11.5px] text-slate-400">{d}</p>
            </div>
          ))}
        </div>

        <div className="px-4 py-4 md:px-5">
          <p className="mb-3 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">Ajustes del contrato</p>
          <ol className="relative space-y-0">
            <PasoLinea estado="hecho" titulo={`Inicio · ${fechaTexto(c.inicio)}`} detalle={plata(Number(c.monto_inicial), c.moneda)} />
            {fechas.map((f) => {
              const a = hechos.get(f);
              if (a) {
                const tel = telInq;
                return (
                  <PasoLinea key={f} estado="hecho" titulo={`${fechaTexto(f)} · +${pct(Number(a.porcentaje))}`}
                    detalle={`${plata(Number(a.monto_anterior), c.moneda)} → ${plata(Number(a.monto_nuevo), c.moneda)} · ${origenAjuste(a.indice, a.detalle).replace(/^la inflación \(IPC del INDEC\) de /, "IPC ")}${a.detalle?.manual ? " · a mano" : ""}`}
                    extra={a.avisado_at ? <Pill color="verde">Avisado</Pill> : tel ? (
                      <a className="im-chip" href={`https://wa.me/${tel}?text=${encodeURIComponent(avisoInquilino({ nombre: c.inquilino_nombre, propiedad: c.propiedad_descripcion, fecha: a.fecha, montoAnterior: Number(a.monto_anterior), montoNuevo: Number(a.monto_nuevo), porcentaje: Number(a.porcentaje), indice: a.indice, detalle: a.detalle, moneda: c.moneda, diaPago: c.dia_pago, inmobiliaria }))}`}
                        target="_blank" rel="noopener noreferrer" onClick={() => onAvisado(a)}>Avisar</a>
                    ) : <Pill color="ambar">Sin avisar</Pill>} />
                );
              }
              const esProx = f === prox && c.estado === "vigente";
              return (
                <PasoLinea key={f} estado={esProx ? (urgenciaAjuste(f, hoy) === "atrasado" ? "atrasado" : "proximo") : "futuro"} titulo={fechaTexto(f)}
                  detalle={esProx && estimado ? `≈ ${plata(estimado.montoNuevo, c.moneda)} (+${pct(estimado.porcentaje)}${estimado.completo ? "" : ", estimado"})` : "Pendiente"}
                  extra={esProx ? <button type="button" className="im-btn primary" style={{ padding: "6px 12px" }} onClick={() => onAplicar(f)}>Aplicar</button> : null} />
              );
            })}
            <PasoLinea estado="fin" titulo={`Fin · ${fechaTexto(finContrato(c))}`} detalle={vence <= 90 && vence >= 0 && c.estado === "vigente" ? "Hablá con el inquilino y el dueño para renovar" : `${c.meses} meses`} ultimo />
          </ol>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 dark:border-white/[0.06] px-4 py-4 md:px-5 text-[12.5px]">
          <Dato t="Inquilino" v={c.inquilino_nombre} d={c.inquilino_telefono} tel={telInq} />
          <Dato t="Dueño" v={c.propietario_nombre ?? "Sin cargar"} d={c.propietario_telefono} tel={telDue} />
          <Dato t="Pago" v={c.dia_pago ? `Hasta el día ${c.dia_pago}` : "Sin día cargado"} d={c.deposito ? `Depósito ${plata(Number(c.deposito), c.moneda)}` : null} />
          <Dato t="Administración" v={c.comision_admin_pct ? `${c.comision_admin_pct} % por mes` : "Sin comisión"} d={c.comision_admin_pct && c.moneda === "ARS" ? `${plata(monto * Number(c.comision_admin_pct) / 100, "ARS")} este mes` : asesor} />
          {c.notas && <p className="sm:col-span-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-slate-600 dark:text-slate-300">{c.notas}</p>}
        </div>

        <div className="im-modal-f flex-wrap">
          {c.estado === "vigente" ? (
            <button type="button" className="im-btn mr-auto" onClick={() => (seguro ? onEstado("finalizado") : setSeguro(true))}>{seguro ? "Tocá de nuevo para terminarlo" : "Terminar contrato"}</button>
          ) : (
            <button type="button" className="im-btn mr-auto" onClick={() => onEstado("vigente")}>Volver a vigente</button>
          )}
          <button type="button" className="im-btn" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}

function PasoLinea({ estado, titulo, detalle, extra, ultimo }: { estado: "hecho" | "proximo" | "atrasado" | "futuro" | "fin"; titulo: string; detalle: string; extra?: React.ReactNode; ultimo?: boolean }) {
  const punto = { hecho: "bg-emerald-500 ring-emerald-100 dark:ring-emerald-500/20", proximo: "bg-[#0145F2] ring-[#0145F2]/10", atrasado: "bg-rose-500 ring-rose-100 dark:ring-rose-500/20", futuro: "bg-slate-300 ring-slate-100 dark:bg-white/20 dark:ring-white/5", fin: "bg-slate-800 ring-slate-100 dark:bg-white dark:ring-white/10" }[estado];
  return (
    <li className="relative flex gap-3 pb-3.5">
      {!ultimo && <span className="absolute left-[5px] top-4 bottom-0 w-px bg-slate-200 dark:bg-white/10" aria-hidden />}
      <span className={`relative mt-1 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ${punto}`} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className={`text-[13px] font-semibold ${estado === "futuro" ? "text-slate-500 dark:text-slate-400" : estado === "atrasado" ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-white"}`}>{titulo}{estado === "atrasado" && " · atrasado"}</p>
          <p className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">{detalle}</p>
        </div>
        {extra}
      </div>
    </li>
  );
}

function Dato({ t, v, d, tel }: { t: string; v: string; d?: string | null; tel?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 dark:border-white/[0.06] px-3 py-2.5">
      <div className="min-w-0"><p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t}</p><p className="truncate font-semibold text-slate-900 dark:text-white">{v}</p>{d && <p className="truncate text-[11.5px] text-slate-500 dark:text-slate-400">{d}</p>}</div>
      {tel && <a href={`https://wa.me/${tel}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${v}`} className="grid w-8 h-8 shrink-0 place-items-center rounded-lg hover:bg-slate-50 dark:hover:bg-white/[0.06]"><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-5 h-5" /></a>}
    </div>
  );
}

// ---------------------------------------------------------------- aplicar un ajuste

function ModalAplicar({ ap, miId, inmobiliaria, onClose, onGuardado, onAvisado }: {
  ap: Aplicando; miId: string; inmobiliaria: string | null; onClose: () => void; onGuardado: (a: Ajuste) => void; onAvisado: (a: Ajuste) => void;
}) {
  const { contrato: c, fecha, montoAnterior, calculo } = ap;
  const [pctTexto, setPctTexto] = useState(String(calculo.porcentaje).replace(".", ","));
  const [montoTxt, setMontoTxt] = useState(miles(calculo.montoNuevo));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState<Ajuste | null>(null);
  const [avisados, setAvisados] = useState<{ inq: boolean; due: boolean }>({ inq: false, due: false });
  const porcentaje = Math.round(num(pctTexto) * 100) / 100;
  const montoNuevo = num(montoTxt);
  const manual = Math.abs(porcentaje - calculo.porcentaje) > 0.001 || montoNuevo !== calculo.montoNuevo;
  const meses = calculo.detalle.meses ?? [];

  const cambiarPct = (t: string) => { setPctTexto(t); setMontoTxt(miles(conPorcentaje(montoAnterior, num(t)))); };
  const cambiarMonto = (t: string) => { const n = num(t); setMontoTxt(t ? miles(n) : ""); if (n > 0) setPctTexto(String(Math.round((n / montoAnterior - 1) * 10000) / 100).replace(".", ",")); };

  const guardar = async () => {
    setError("");
    if (!(montoNuevo > 0)) { setError("Poné el monto nuevo."); return; }
    setGuardando(true);
    const fila = {
      contrato_id: c.id, fecha, monto_anterior: montoAnterior, monto_nuevo: montoNuevo, porcentaje, indice: c.indice,
      detalle: { ...calculo.detalle, ...(manual ? { manual: true } : {}) }, creado_por: miId || null,
    };
    const { data, error: e } = await supabase2.from("ajustes_alquiler").insert(fila).select("*").single();
    setGuardando(false);
    if (e) { setError(e.message.includes("duplicate") || e.message.includes("unique") ? "Este ajuste ya estaba cargado." : `No se pudo guardar: ${e.message}`); return; }
    const a = data as Ajuste;
    setHecho(a);
    onGuardado(a);
  };

  const datos = { propiedad: c.propiedad_descripcion, fecha, montoAnterior, montoNuevo, porcentaje, indice: c.indice, detalle: hecho?.detalle ?? calculo.detalle, moneda: c.moneda, diaPago: c.dia_pago, inmobiliaria };
  const telInq = telefonoWhatsApp(c.inquilino_telefono), telDue = telefonoWhatsApp(c.propietario_telefono);
  const textoInq = avisoInquilino({ ...datos, nombre: c.inquilino_nombre });

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label="Aplicar ajuste" onClick={() => !guardando && onClose()}>
      <div className="im-modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div className="min-w-0"><h2>{hecho ? "Ajuste guardado" : "Aplicar ajuste"}</h2><p className="im-modal-sub truncate">{c.inquilino_nombre} · {c.propiedad_descripcion}</p></div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>

        <div className="px-4 py-4 md:px-5">
          <div className="rounded-xl bg-gradient-to-br from-[#0145F2]/[0.07] to-transparent dark:from-white/[0.06] border border-slate-100 dark:border-white/[0.06] px-4 py-4">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">Desde el {fechaTexto(fecha)}</p>
            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
              <p className="text-[15px] tabular-nums text-slate-400 line-through decoration-slate-300">{plata(montoAnterior, c.moneda)}</p>
              <p className="text-[30px] font-bold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">{plata(montoNuevo || 0, c.moneda)}</p>
              <span className="mb-0.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[12px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">+{pct(porcentaje)}</span>
            </div>
            <p className="mt-2 text-[12.5px] text-slate-600 dark:text-slate-300">Según {origenAjuste(c.indice, calculo.detalle)}.{manual && " Cambiado a mano."}</p>
          </div>

          {c.indice === "ipc" && meses.length > 0 && (
            <div className="mt-4">
              <p className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">Inflación mes a mes</p>
              <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(meses.length, 6)}, minmax(0, 1fr))` }}>
                {meses.map((m) => (
                  <div key={m.mes} className={`rounded-lg px-2.5 py-2 text-center ${m.variacion === null ? "border border-dashed border-amber-300 bg-amber-50/60 dark:border-amber-500/40 dark:bg-amber-500/10" : "bg-slate-50 dark:bg-white/[0.04]"}`}>
                    <p className="text-[11px] font-medium capitalize text-slate-500 dark:text-slate-400">{mesTexto(m.mes, true)}</p>
                    <p className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{m.variacion === null ? "falta" : `${String(m.variacion).replace(".", ",")} %`}</p>
                  </div>
                ))}
              </div>
              {!calculo.completo && (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  Todavía no salió el IPC de {calculo.faltan.map((m) => mesTexto(m)).join(" y ")}: el % es con lo que hay. Podés esperar el dato o poner el % del contrato a mano.
                </p>
              )}
            </div>
          )}

          {!hecho ? (
            <details className="im-mas mt-4" open={!calculo.completo || c.indice === "ninguno"}>
              <summary>Corregir a mano <span className="text-[12px] font-normal text-slate-400">si el contrato dice otra cosa</span></summary>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="im-field"><label htmlFor="aj-pct">Aumento (%)</label><input id="aj-pct" className="im-input tabular-nums" inputMode="decimal" value={pctTexto} onChange={(e) => cambiarPct(e.target.value)} /></div>
                <div className="im-field"><label htmlFor="aj-monto">Monto nuevo</label><input id="aj-monto" className="im-input tabular-nums" inputMode="numeric" value={montoTxt} onChange={(e) => cambiarMonto(e.target.value)} /></div>
              </div>
            </details>
          ) : (
            <div className="mt-4 space-y-2">
              <p className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">Avisá por WhatsApp</p>
              <pre className="max-h-[150px] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-white/[0.04] px-3 py-2.5 font-sans text-[12.5px] leading-relaxed text-slate-700 dark:text-slate-200">{textoInq}</pre>
              <div className="flex flex-wrap gap-2">
                {telInq ? (
                  <a className="im-btn primary" href={`https://wa.me/${telInq}?text=${encodeURIComponent(textoInq)}`} target="_blank" rel="noopener noreferrer" onClick={() => { onAvisado(hecho); setAvisados((x) => ({ ...x, inq: true })); }}>
                    <IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />{avisados.inq ? "Avisado ✓" : `Avisar a ${c.inquilino_nombre.split(" ")[0]}`}
                  </a>
                ) : <span className="text-[12px] text-slate-500">El inquilino no tiene WhatsApp cargado.</span>}
                {telDue && (
                  <a className="im-btn" href={`https://wa.me/${telDue}?text=${encodeURIComponent(avisoPropietario({ ...datos, nombre: c.propietario_nombre }))}`} target="_blank" rel="noopener noreferrer" onClick={() => setAvisados((x) => ({ ...x, due: true }))}>
                    <IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-4 h-4" />{avisados.due ? "Dueño avisado ✓" : "Avisar al dueño"}
                  </a>
                )}
              </div>
            </div>
          )}
          {error && <div className="im-error mt-3" role="alert">{error}</div>}
        </div>

        <div className="im-modal-f">
          {hecho ? <button type="button" className="im-btn" onClick={onClose}>Listo</button> : (
            <>
              <button type="button" className="im-btn" onClick={onClose} disabled={guardando}>Cancelar</button>
              <button type="button" className="im-btn primary" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar ajuste"}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- nuevo contrato

function ModalNuevo({ propiedades, propiedadInicial, miId, hoy, onClose, onCreado }: {
  propiedades: PropiedadAlquiler[]; propiedadInicial: string | null; miId: string; hoy: string; onClose: () => void; onCreado: (c: Contrato) => void;
}) {
  const inicialP = propiedades.find((p) => p.id === propiedadInicial) ?? null;
  const [propiedadId, setPropiedadId] = useState(inicialP?.id ?? "");
  const [descripcion, setDescripcion] = useState(inicialP ? `${inicialP.titulo}${inicialP.barrio ? `, ${inicialP.barrio}` : ""}` : "");
  const [inquilino, setInquilino] = useState("");
  const [telInq, setTelInq] = useState("");
  const [duenio, setDuenio] = useState("");
  const [telDue, setTelDue] = useState("");
  const [inicio, setInicio] = useState(`${hoy.slice(0, 7)}-01`);
  const [meses, setMeses] = useState("24");
  const [monto, setMonto] = useState(inicialP?.precio && inicialP.moneda === "ARS" ? miles(inicialP.precio) : "");
  const [moneda, setMoneda] = useState<MonedaAlquiler>("ARS");
  const [indice, setIndice] = useState<IndiceAjuste>("ipc");
  const [cada, setCada] = useState("3");
  const [fijo, setFijo] = useState("");
  const [diaPago, setDiaPago] = useState("10");
  const [deposito, setDeposito] = useState("");
  const [comision, setComision] = useState("5");
  const [notas, setNotas] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const elegir = (id: string) => {
    setPropiedadId(id);
    const p = propiedades.find((x) => x.id === id);
    if (p) { setDescripcion(`${p.titulo}${p.barrio ? `, ${p.barrio}` : ""}`); if (p.precio) { setMonto(miles(p.precio)); setMoneda(p.moneda === "USD" ? "USD" : "ARS"); } }
  };
  const borrador = { inicio: inicio || hoy, meses: Number(meses) || 24, cada_meses: Number(cada) || 3, indice };
  const fechas = inicio ? fechasDeAjuste(borrador) : [];
  const proxima = fechas.find((f) => f >= hoy);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!descripcion.trim()) { setError("Elegí la propiedad o escribí cuál es."); return; }
    if (!inquilino.trim()) { setError("Poné el nombre del inquilino."); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) { setError("Poné la fecha de inicio del contrato."); return; }
    if (!(num(monto) > 0)) { setError("Poné el alquiler del primer mes."); return; }
    if (indice === "fijo" && !(num(fijo) > 0)) { setError("Poné el porcentaje fijo de cada ajuste."); return; }
    setGuardando(true);
    const fila = {
      propiedad_id: propiedadId || null, propiedad_descripcion: descripcion.trim().slice(0, 200), inquilino_nombre: inquilino.trim().slice(0, 120), inquilino_telefono: telInq.trim() || null,
      propietario_nombre: duenio.trim() || null, propietario_telefono: telDue.trim() || null, inicio, meses: Number(meses), monto_inicial: num(monto), moneda, indice,
      cada_meses: Number(cada), porcentaje_fijo: indice === "fijo" ? num(fijo) : null, dia_pago: diaPago ? Math.min(31, Math.max(1, Number(diaPago))) : null,
      deposito: deposito ? num(deposito) : null, comision_admin_pct: comision ? Math.min(100, num(comision)) : null, notas: notas.trim() || null, estado: "vigente", asesor_id: miId || null,
    };
    const { data, error: er } = await supabase2.from("contratos_alquiler").insert(fila).select("*").single();
    setGuardando(false);
    if (er) { setError(`No se pudo guardar: ${er.message}`); return; }
    onCreado(data as Contrato);
  };

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label="Nuevo contrato" onClick={() => !guardando && onClose()}>
      <form className="im-modal" onSubmit={guardar} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div><h2>Nuevo contrato</h2><p className="im-modal-sub">Con esto el panel te avisa cada ajuste y te arma el mensaje.</p></div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>
        <div className="im-modal-b">
          <div className="im-field full"><label htmlFor="ca-prop">Propiedad *</label>
            <select id="ca-prop" className="im-input" value={propiedadId} onChange={(e) => elegir(e.target.value)}>
              <option value="">Otra (la escribo)</option>
              {propiedades.map((p) => <option key={p.id} value={p.id}>{p.titulo}{p.barrio ? ` · ${p.barrio}` : ""}{p.codigo ? ` · ${p.codigo}` : ""}</option>)}
            </select>
            {!propiedadId && <input className="im-input mt-1.5" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej: 2 ambientes en Colegiales" maxLength={200} aria-label="Propiedad" />}
          </div>
          <div className="im-field"><label htmlFor="ca-inq">Inquilino *</label><input id="ca-inq" className="im-input" value={inquilino} onChange={(e) => setInquilino(e.target.value)} placeholder="Nombre y apellido" maxLength={120} /></div>
          <div className="im-field"><label htmlFor="ca-tinq">WhatsApp del inquilino</label><input id="ca-tinq" className="im-input" inputMode="tel" value={telInq} onChange={(e) => setTelInq(e.target.value)} placeholder="11 5555 0000" maxLength={30} /></div>
          <div className="im-field"><label htmlFor="ca-ini">Empieza el *</label><input id="ca-ini" type="date" className="im-input" value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
          <div className="im-field"><label>Dura</label><Segmento valor={meses} opciones={DURACIONES.map((d) => [String(d), `${d / 12} ${d === 12 ? "año" : "años"}`])} onCambio={setMeses} etiqueta="Duración" /></div>
          <div className="im-field"><label htmlFor="ca-monto">Alquiler del primer mes *</label>
            <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">{moneda === "USD" ? "US$" : "$"}</span>
              <input id="ca-monto" className="im-input w-full tabular-nums" style={{ paddingLeft: moneda === "USD" ? 38 : 26 }} inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value ? miles(num(e.target.value)) : "")} placeholder="650.000" /></div>
          </div>
          <div className="im-field"><label>Moneda</label><Segmento valor={moneda} opciones={[["ARS", "Pesos"], ["USD", "Dólares"]]} onCambio={(v) => { setMoneda(v as MonedaAlquiler); if (v === "USD") setIndice("ninguno"); else if (indice === "ninguno") setIndice("ipc"); }} etiqueta="Moneda" /></div>
          <div className="im-field full"><label>Se ajusta por</label><Segmento valor={indice} opciones={[["ipc", "IPC (inflación)"], ["fijo", "% fijo"], ["ninguno", "No se ajusta"]]} onCambio={(v) => setIndice(v as IndiceAjuste)} etiqueta="Índice" /></div>
          {indice !== "ninguno" && (
            <div className="im-field full"><label>Cada</label><Segmento valor={cada} opciones={CADA_MESES.map((m) => [String(m), m === 1 ? "1 mes" : `${m} meses`])} onCambio={setCada} etiqueta="Cada cuántos meses" /></div>
          )}
          {indice === "fijo" && <div className="im-field"><label htmlFor="ca-fijo">Aumento en cada ajuste (%) *</label><input id="ca-fijo" className="im-input tabular-nums" inputMode="decimal" value={fijo} onChange={(e) => setFijo(e.target.value)} placeholder="8" /></div>}

          {inicio && indice !== "ninguno" && (
            <div className="im-field full">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-[#0145F2]/5 dark:bg-white/[0.05] px-3 py-2.5 text-[12.5px] text-slate-700 dark:text-slate-200">
                <IconoPanel src="/icons/panel/calendario.png" alt="" className="w-5 h-5" />
                <span><b>{fechas.length}</b> ajustes{proxima ? <>, el próximo el <b>{fechaTexto(proxima)}</b></> : ""}</span>
                <span className="text-slate-500 dark:text-slate-400">Termina el {fechaTexto(finContrato(borrador))}</span>
              </div>
              {fechas.some((f) => f < hoy) && <p className="text-[11.5px] text-slate-500 dark:text-slate-400">Los ajustes que ya pasaron te aparecen para cargarlos con el monto que se cobró.</p>}
            </div>
          )}

          <details className="im-mas full" style={{ gridColumn: "1 / -1" }}>
            <summary>Más datos <span className="text-[12px] font-normal text-slate-400">dueño, día de pago, depósito y comisión</span></summary>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="im-field"><label htmlFor="ca-due">Dueño</label><input id="ca-due" className="im-input" value={duenio} onChange={(e) => setDuenio(e.target.value)} placeholder="Nombre y apellido" maxLength={120} /></div>
              <div className="im-field"><label htmlFor="ca-tdue">WhatsApp del dueño</label><input id="ca-tdue" className="im-input" inputMode="tel" value={telDue} onChange={(e) => setTelDue(e.target.value)} placeholder="11 5555 0000" maxLength={30} /></div>
              <div className="im-field"><label htmlFor="ca-dia">Paga hasta el día</label><input id="ca-dia" className="im-input tabular-nums" inputMode="numeric" value={diaPago} onChange={(e) => setDiaPago(e.target.value.replace(/\D/g, "").slice(0, 2))} /></div>
              <div className="im-field"><label htmlFor="ca-dep">Depósito</label><input id="ca-dep" className="im-input tabular-nums" inputMode="numeric" value={deposito} onChange={(e) => setDeposito(e.target.value ? miles(num(e.target.value)) : "")} placeholder="Un mes" /></div>
              <div className="im-field full"><label htmlFor="ca-com">Comisión por administrar (% del alquiler)</label><input id="ca-com" className="im-input tabular-nums" inputMode="decimal" value={comision} onChange={(e) => setComision(e.target.value)} />
                <p className="text-[11.5px] text-slate-400">Lo que cobrás por mes por cobrarle al inquilino y pagarle al dueño. Si no administrás el contrato, dejalo vacío.</p></div>
              <div className="im-field full"><label htmlFor="ca-notas">Notas</label><textarea id="ca-notas" className="im-input" rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Garantía, expensas, lo que haga falta" maxLength={800} /></div>
            </div>
          </details>
          {error && <div className="im-error full" style={{ gridColumn: "1 / -1" }} role="alert">{error}</div>}
        </div>
        <div className="im-modal-f">
          <button type="button" className="im-btn" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" className="im-btn primary" disabled={guardando}>{guardando ? "Guardando…" : "Guardar contrato"}</button>
        </div>
      </form>
    </div>
  );
}
