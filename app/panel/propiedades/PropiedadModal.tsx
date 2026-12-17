"use client";

import { useState } from "react";
import { X } from "lucide-react";
import Link from "next/link";
import IconoPanel from "@/components/panel/IconoPanel";
import { supabase2 } from "@/lib/supabase/client";
import Segmento from "@/components/inmo/Segmento";
import InteresadosPropiedad from "@/components/panel/busqueda/InteresadosPropiedad";
import FotosEditor from "./FotosEditor";
import TraerDeAviso from "./TraerDeAviso";
import type { DatosTraidos } from "@/lib/propiedades/traerDeLink";
import { HONORARIOS_PCT_POR_DEFECTO } from "@/lib/propiedades/ficha";
import {
  ESTADOS, ESTADO_LABEL, MONEDAS, OPERACIONES, OPERACION_LABEL, PERIODOS, PERIODO_LABEL, TIPOS, TIPO_LABEL, cambiosDeFotos, fotosOrdenadas,
  type EstadoPropiedad, type FotoEnEdicion, type Moneda, type Operacion, type PeriodoPrecio, type Propiedad, type TipoPropiedad,
} from "@/lib/propiedades/propiedades";

interface Opcion { id: string; nombre: string }

const SELECT = "*, propiedad_fotos ( id, url, orden, es_portada )";
const aNumero = (v: string): number | null => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};
const aEntero = (v: string): number | null => { const n = aNumero(v); return n === null ? null : Math.round(n); };
const texto = (v: string): string | null => (v.trim() === "" ? null : v.trim());

/** Alta y edición de una propiedad. Con `propiedad` edita; sin ella crea. */
type PropiedadConFicha = Propiedad & { propietario_nombre?: string | null; propietario_telefono?: string | null; honorarios_pct?: number | null; aviso_origen?: string | null };

export default function PropiedadModal({ propiedad: propiedadBase, sucursales, asesores, miId, onClose, onGuardada }: {
  propiedad: Propiedad | null; sucursales: Opcion[]; asesores: Opcion[]; miId: string; onClose: () => void; onGuardada: (p: Propiedad) => void;
}) {
  const propiedad = propiedadBase as PropiedadConFicha | null;
  const edita = !!propiedad;
  const [titulo, setTitulo] = useState(propiedad?.titulo ?? "");
  const [codigo, setCodigo] = useState(propiedad?.codigo ?? "");
  const [tipo, setTipo] = useState<TipoPropiedad>(propiedad?.tipo ?? "departamento");
  const [operacion, setOperacion] = useState<Operacion>(propiedad?.operacion ?? "venta");
  const [estado, setEstado] = useState<EstadoPropiedad>(propiedad?.estado ?? "disponible");
  const [precio, setPrecio] = useState(propiedad?.precio != null ? String(propiedad.precio) : "");
  const [moneda, setMoneda] = useState<Moneda>(propiedad?.moneda ?? "USD");
  const [direccion, setDireccion] = useState(propiedad?.direccion ?? "");
  const [barrio, setBarrio] = useState(propiedad?.barrio ?? "");
  const [ambientes, setAmbientes] = useState(propiedad?.ambientes != null ? String(propiedad.ambientes) : "");
  const [banos, setBanos] = useState(propiedad?.banos != null ? String(propiedad.banos) : "");
  const [cocheras, setCocheras] = useState(propiedad?.cocheras != null ? String(propiedad.cocheras) : "");
  const [m2Cubiertos, setM2Cubiertos] = useState(propiedad?.superficie_cubierta != null ? String(propiedad.superficie_cubierta) : "");
  const [m2Totales, setM2Totales] = useState(propiedad?.superficie_total != null ? String(propiedad.superficie_total) : "");
  const [asesorId, setAsesorId] = useState(propiedad?.asesor_id ?? miId);
  const [sucursalId, setSucursalId] = useState(propiedad?.sucursal_id ?? "");
  const [descripcion, setDescripcion] = useState(propiedad?.descripcion ?? "");
  const [periodo, setPeriodo] = useState<PeriodoPrecio>(propiedad?.precio_periodo ?? "noche");
  const [fotos, setFotos] = useState<FotoEnEdicion[]>(() => (propiedad ? fotosOrdenadas(propiedad) : []));
  const [subiendoFotos, setSubiendoFotos] = useState(false);
  // Dueño y honorarios (ficha de la propiedad, sql_018). Solo se mandan si se completan o si la base ya los tiene.
  const [duenio, setDuenio] = useState(propiedad?.propietario_nombre ?? "");
  const [telDuenio, setTelDuenio] = useState(propiedad?.propietario_telefono ?? "");
  const [honorariosPct, setHonorariosPct] = useState(propiedad?.honorarios_pct != null ? String(propiedad.honorarios_pct) : "");
  const [avisoOrigen, setAvisoOrigen] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  // "Más datos" arranca abierto solo si la propiedad ya tiene cargado algo de ahí.
  const [masAbierto, setMasAbierto] = useState(!!(propiedad && (propiedad.descripcion || propiedad.direccion || propiedad.banos != null)));

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) { setError("Completá el título."); return; }
    if (subiendoFotos) { setError("Esperá a que terminen de subir las fotos."); return; }
    setGuardando(true);
    setError("");
    try {
      const datos = {
        titulo: titulo.trim(), codigo: texto(codigo), tipo, operacion, estado, precio: aNumero(precio), moneda,
        // El período solo se guarda en los temporarios (sql_013); en venta y alquiler común queda vacío.
        ...(operacion === "temporario" ? { precio_periodo: periodo } : propiedad?.precio_periodo ? { precio_periodo: null } : {}),
        direccion: texto(direccion), barrio: texto(barrio), ambientes: aEntero(ambientes), banos: aEntero(banos), cocheras: aEntero(cocheras),
        superficie_cubierta: aNumero(m2Cubiertos), superficie_total: aNumero(m2Totales), descripcion: texto(descripcion),
        asesor_id: asesorId || null, sucursal_id: sucursalId || null, updated_at: new Date().toISOString(),
        ...(propiedad && "propietario_nombre" in propiedad) || duenio.trim() || telDuenio.trim() || honorariosPct.trim()
          ? { propietario_nombre: texto(duenio), propietario_telefono: texto(telDuenio), honorarios_pct: aNumero(honorariosPct) } : {},
        ...(avisoOrigen ? { aviso_origen: avisoOrigen.slice(0, 300) } : {}),
      };
      let id = propiedad?.id ?? "";
      if (edita) {
        const { error: err } = await supabase2.from("propiedades").update(datos).eq("id", id);
        if (err) throw err;
      } else {
        const { data, error: err } = await supabase2.from("propiedades").insert({ ...datos, creado_por: miId }).select("id").single();
        if (err) throw err;
        id = data.id;
      }
      // Fotos: se borran las que se sacaron, se reordenan las que quedan y se suman las nuevas. La primera es la portada.
      const cambios = cambiosDeFotos(propiedad ? fotosOrdenadas(propiedad) : [], fotos);
      if (cambios.borrar.length) {
        const { error: errFoto } = await supabase2.from("propiedad_fotos").delete().in("id", cambios.borrar);
        if (errFoto) throw errFoto;
      }
      for (const f of cambios.actualizar) {
        const { error: errFoto } = await supabase2.from("propiedad_fotos").update({ orden: f.orden, es_portada: f.es_portada }).eq("id", f.id);
        if (errFoto) throw errFoto;
      }
      if (cambios.agregar.length) {
        const { error: errFoto } = await supabase2.from("propiedad_fotos").insert(cambios.agregar.map((f) => ({ ...f, propiedad_id: id })));
        if (errFoto) throw errFoto;
      }
      const { data: guardada, error: errLeer } = await supabase2.from("propiedades").select(SELECT).eq("id", id).single();
      if (errLeer) throw errLeer;
      onGuardada(guardada as Propiedad);
    } catch (err) {
      console.error(err);
      const mensaje = (err as { message?: string })?.message;
      setError(mensaje ? `No se pudo guardar: ${mensaje}` : "No se pudo guardar la propiedad.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={edita ? "Editar propiedad" : "Nueva propiedad"} onClick={() => !guardando && onClose()}>
      <form className="im-modal" onSubmit={guardar} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div>
            <h2>{edita ? "Editar propiedad" : "Nueva propiedad"}</h2>
            {!edita && <p className="im-modal-sub">Con título, barrio y precio ya queda publicada. Lo demás es opcional.</p>}
          </div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>
        {/* Formulario corto (Walter, 26/11/2026: "muy sobrecargado de campos"): arriba lo justo para publicar la propiedad y el
            resto plegado en "Más datos". Nada de lo que se guardaba se perdió. */}
        <div className="im-modal-b">
          {/* Clientes a los que les sirve (cruce automático, 7/12/2026). Si no hay ninguno, no ocupa lugar. */}
          {propiedad && <InteresadosPropiedad propiedad={propiedad} />}
          {/* Alquilada: acceso directo al contrato (alquileres con ajuste por IPC, 7/12/2026). */}
          {propiedad && propiedad.operacion === "alquiler" && propiedad.estado === "alquilada" && (
            <div className="im-field full"><Link href={`/panel/alquileres?nuevo=1&propiedad=${propiedad.id}`} className="flex items-center gap-2.5 rounded-lg border border-slate-100 dark:border-white/[0.08] px-3 py-2.5 text-[13px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
              <IconoPanel src="/icons/panel/convenio.png" alt="" className="w-5 h-5" />Cargar el contrato para que el panel avise cada ajuste<span className="ml-auto text-slate-400">→</span>
            </Link></div>
          )}
          {/* Traer los datos y las fotos de un aviso con un botón (13/12/2026, como el "aviso a stock" de Automotora). */}
          {!edita && <TraerDeAviso onTraidos={(d: DatosTraidos) => {
            setTitulo(d.titulo || titulo); setTipo(d.tipo === "otro" ? tipo : d.tipo); setOperacion(d.operacion);
            if (d.precio) { setPrecio(String(d.precio)); setMoneda(d.moneda); }
            if (d.barrio) setBarrio(d.barrio);
            if (d.ambientes) setAmbientes(String(d.ambientes));
            if (d.superficie_total) setM2Totales(String(d.superficie_total));
            if (d.superficie_cubierta) setM2Cubiertos(String(d.superficie_cubierta));
            if (d.banos) setBanos(String(d.banos));
            if (d.cocheras) setCocheras(String(d.cocheras));
            if (d.direccion) setDireccion(d.direccion);
            if (d.descripcion) setDescripcion(d.descripcion);
            if (d.fotos.length) setFotos(d.fotos.map((url) => ({ url })));
            if (d.direccion || d.descripcion || d.banos) setMasAbierto(true);
            setAvisoOrigen(d.publicacion);
          }} />}
          <div className="im-field full">
            <span className="im-label">Operación</span>
            <Segmento valor={operacion} opciones={OPERACIONES.map((o) => [o, OPERACION_LABEL[o]])} onCambio={(v) => setOperacion(v as Operacion)} etiqueta="Operación" />
          </div>
          <div className="im-field full"><label htmlFor="pr-titulo">Título *</label><input id="pr-titulo" className="im-input" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Depto 2 amb. con balcón" autoFocus /></div>
          <div className="im-field"><label htmlFor="pr-tipo">Tipo</label><select id="pr-tipo" className="im-input" value={tipo} onChange={(e) => setTipo(e.target.value as TipoPropiedad)}>{TIPOS.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></div>
          <div className="im-field"><label htmlFor="pr-barrio">Barrio</label><input id="pr-barrio" className="im-input" value={barrio} onChange={(e) => setBarrio(e.target.value)} placeholder="Palermo" /></div>
          <div className="im-field full">
            <label htmlFor="pr-precio">Precio{operacion === "alquiler" ? " por mes" : operacion === "temporario" ? ` ${PERIODO_LABEL[periodo].toLowerCase()}` : ""}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="pr-precio" className="im-input" style={{ flex: 1, minWidth: 0 }} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="148000" />
              <Segmento valor={moneda} opciones={MONEDAS.map((m) => [m, m === "USD" ? "USD" : "$"])} onCambio={(v) => setMoneda(v as Moneda)} etiqueta="Moneda" />
            </div>
          </div>
          {operacion === "temporario" && (
            <div className="im-field full">
              <span className="im-label">Se cobra</span>
              <Segmento valor={periodo} opciones={PERIODOS.map((p) => [p, PERIODO_LABEL[p]])} onCambio={(v) => setPeriodo(v as PeriodoPrecio)} etiqueta="Período del precio" />
            </div>
          )}
          <div className="im-field"><label htmlFor="pr-amb">Ambientes</label><input id="pr-amb" className="im-input" inputMode="numeric" value={ambientes} onChange={(e) => setAmbientes(e.target.value)} placeholder="3" /></div>
          <div className="im-field"><label htmlFor="pr-m2t">Metros totales</label><input id="pr-m2t" className="im-input" inputMode="decimal" value={m2Totales} onChange={(e) => setM2Totales(e.target.value)} placeholder="75" /></div>
          {edita && (
            <div className="im-field full">
              <span className="im-label">Estado</span>
              <Segmento valor={estado} opciones={ESTADOS.map((s) => [s, ESTADO_LABEL[s]])} onCambio={(v) => setEstado(v as EstadoPropiedad)} etiqueta="Estado" />
            </div>
          )}
          <FotosEditor fotos={fotos} onCambio={setFotos} onOcupado={setSubiendoFotos} />

          <details className="im-field full im-mas" open={masAbierto} onToggle={(e) => setMasAbierto((e.target as HTMLDetailsElement).open)}>
            <summary>Más datos <span>(opcional: dirección, baños, cocheras, asesor y lo que lee el bot)</span></summary>
            <div className="im-modal-b" style={{ padding: "12px 0 0" }}>
              <div className="im-field full"><label htmlFor="pr-dir">Dirección</label><input id="pr-dir" className="im-input" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Honduras 4800" /></div>
              <div className="im-field"><label htmlFor="pr-banos">Baños</label><input id="pr-banos" className="im-input" inputMode="numeric" value={banos} onChange={(e) => setBanos(e.target.value)} /></div>
              <div className="im-field"><label htmlFor="pr-coch">Cocheras</label><input id="pr-coch" className="im-input" inputMode="numeric" value={cocheras} onChange={(e) => setCocheras(e.target.value)} /></div>
              <div className="im-field"><label htmlFor="pr-m2c">Metros cubiertos</label><input id="pr-m2c" className="im-input" inputMode="decimal" value={m2Cubiertos} onChange={(e) => setM2Cubiertos(e.target.value)} /></div>
              <div className="im-field"><label htmlFor="pr-cod">Código interno</label><input id="pr-cod" className="im-input" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="PAL-014" /></div>
              <div className="im-field"><label htmlFor="pr-asesor">Asesor</label><select id="pr-asesor" className="im-input" value={asesorId} onChange={(e) => setAsesorId(e.target.value)}><option value="">Sin asignar</option>{asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></div>
              {sucursales.length > 0 && (
                <div className="im-field"><label htmlFor="pr-suc">Oficina</label><select id="pr-suc" className="im-input" value={sucursalId} onChange={(e) => setSucursalId(e.target.value)}><option value="">Sin oficina</option>{sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
              )}
              <div className="im-field"><label htmlFor="pr-duenio">Dueño</label><input id="pr-duenio" className="im-input" value={duenio} onChange={(e) => setDuenio(e.target.value)} placeholder="Nombre del propietario" /></div>
              <div className="im-field"><label htmlFor="pr-tel-duenio">WhatsApp del dueño</label><input id="pr-tel-duenio" className="im-input" inputMode="tel" value={telDuenio} onChange={(e) => setTelDuenio(e.target.value)} placeholder="11 5555 0000" /></div>
              <div className="im-field full"><label htmlFor="pr-hon">Honorarios {operacion === "alquiler" ? "(% de un mes; 100 = un mes)" : "(% del precio)"}</label><input id="pr-hon" className="im-input" inputMode="decimal" value={honorariosPct} onChange={(e) => setHonorariosPct(e.target.value)} placeholder={`${HONORARIOS_PCT_POR_DEFECTO[operacion]}`} /></div>
              <div className="im-field full"><label htmlFor="pr-desc">Descripción (la lee el bot)</label><textarea id="pr-desc" className="im-input" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Luminoso, al frente, con balcón corrido. Apto crédito." /></div>
            </div>
          </details>
          {error && <div className="im-error" role="alert">{error}</div>}
        </div>
        <div className="im-modal-f">
          <button type="button" className="im-btn" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" className="im-btn primary" disabled={guardando || subiendoFotos}>{subiendoFotos ? "Subiendo fotos..." : guardando ? "Guardando..." : edita ? "Guardar cambios" : "Crear propiedad"}</button>
        </div>
      </form>
    </div>
  );
}

