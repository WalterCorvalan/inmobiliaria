"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import Segmento from "@/components/inmo/Segmento";
import IconoPanel from "@/components/panel/IconoPanel";
import CopiarTexto from "@/components/panel/CopiarTexto";
import { Cifra, FONDOS, Pestanas, Pill, Tarjeta, Vacio } from "@/components/inmo/PlataUI";
import { valorDeMercado, type ParaComparar } from "@/lib/mercado/valorMercado";
import { TIPOS, TIPO_LABEL, type TipoPropiedad } from "@/lib/propiedades/propiedades";
import {
  CONSERVACION, CONSERVACION_LABEL, ESTADO_TASACION_LABEL, m2Ponderados, mensajeTasacion, tasar,
  type Conservacion, type EstadoTasacion,
} from "@/lib/tasaciones/tasacion";
import { CANAL_LABEL } from "@/lib/desdeChats/desdeChats";

export interface Tasacion {
  id: string; propietario_nombre: string; propietario_telefono: string | null; operacion: "venta" | "alquiler"; tipo: TipoPropiedad;
  direccion: string | null; barrio: string | null; ciudad: string | null; ambientes: number | null; dormitorios: number | null; banos: number | null; cocheras: number | null;
  superficie_cubierta: number | null; superficie_semicubierta: number | null; superficie_descubierta: number | null; antiguedad: number | null; conservacion: Conservacion | null;
  moneda: "USD" | "ARS"; precio_m2_referencia: number | null; valor_sugerido: number | null; valor_minimo: number | null; valor_maximo: number | null; comparables: number | null;
  fecha_visita: string | null; estado: EstadoTasacion; propiedad_id: string | null; canal_origen: string | null; conversacion_id: string | null; asesor_id: string | null; notas: string | null; created_at: string;
}
interface Opcion { id: string; nombre: string }
type Pestana = "abiertas" | "captada" | "perdida" | "todas";

const COLOR: Record<EstadoTasacion, "ambar" | "azul" | "verde" | "gris" | "violeta"> = { pendiente: "ambar", visitada: "azul", entregada: "violeta", captada: "verde", perdida: "gris" };
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number | null | undefined, m: string) => (n ? `${m === "USD" ? "USD" : "$"} ${miles.format(n)}` : "—");
const fechaCorta = (f: string) => new Date(f.length > 10 ? f : `${f}T12:00:00Z`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" }).replace(/\./g, "");
const telWa = (t: string | null) => (t || "").replace(/\D/g, "");

export default function TasacionesClient({ iniciales, cartera, asesores, miId, hoy, aviso, abrirId, nueva, empresa }: {
  iniciales: Tasacion[]; cartera: ParaComparar[]; asesores: Opcion[]; miId: string; hoy: string; aviso: string | null; abrirId: string | null;
  nueva: { nombre: string; telefono: string } | null; empresa: string | null;
}) {
  const router = useRouter();
  const [lista, setLista] = useState(iniciales);
  const [pestana, setPestana] = useState<Pestana>("abiertas");
  const [modal, setModal] = useState<{ t: Tasacion | null; prellenar?: typeof nueva } | null>(() => {
    if (nueva) return { t: null, prellenar: nueva };
    const t = abrirId ? iniciales.find((x) => x.id === abrirId) : null;
    return t ? { t } : null;
  });
  const asesor = (id: string | null) => asesores.find((v) => v.id === id)?.nombre ?? "Sin asesor";

  const abiertas = lista.filter((x) => x.estado === "pendiente" || x.estado === "visitada" || x.estado === "entregada");
  const captadas = lista.filter((x) => x.estado === "captada");
  const perdidas = lista.filter((x) => x.estado === "perdida");
  const paraVisitar = lista.filter((x) => x.estado === "pendiente");
  const visibles = { abiertas, captada: captadas, perdida: perdidas, todas: lista }[pestana];
  const tasa = useMemo(() => {
    const def = captadas.length + perdidas.length;
    return def ? Math.round((captadas.length / def) * 100) : null;
  }, [captadas.length, perdidas.length]);
  const delChat = lista.filter((x) => x.canal_origen && x.estado === "pendiente").length;

  return (
    <div className="im-page">
      <div className="im-head">
        <div><h1>Tasaciones</h1><p>Dueños que quieren vender o alquilar: la visita, el valor comparado con tu cartera y, si la tomás, la propiedad cargada.</p></div>
        <div className="im-actions"><button type="button" className="im-btn primary" onClick={() => setModal({ t: null })}>+ Nueva tasación</button></div>
      </div>
      {aviso && <div className="im-error" role="alert">{aviso}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra icono="/icons/panel/peritajes.png" fondo={FONDOS.azul} titulo="Para visitar" valor={paraVisitar.length} detalle={delChat ? `${delChat} entraron por el chat` : "Al día"} tono={delChat ? "mal" : undefined} />
        <Cifra icono="/icons/panel/calendario.png" fondo={FONDOS.violeta} titulo="En curso" valor={abiertas.length - paraVisitar.length} detalle="Visitadas o entregadas al dueño" />
        <Cifra icono="/icons/panel/consignaciones.png" fondo={FONDOS.verde} titulo="Las tomamos" valor={captadas.length} detalle={tasa === null ? "Todavía ninguna definida" : `${tasa} % de las definidas`} />
        <Cifra icono="/icons/panel/papelera.png" fondo={FONDOS.rosa} titulo="No las tomamos" valor={perdidas.length} detalle="Para ver qué pasó" />
      </div>

      <Tarjeta titulo="Tasaciones" icono="/icons/panel/peritajes.png">
        <Pestanas<Pestana> valor={pestana} onCambio={setPestana} etiqueta="Estado de la tasación" opciones={[
          { id: "abiertas", texto: "Abiertas", n: abiertas.length }, { id: "captada", texto: "Las tomamos", n: captadas.length },
          { id: "perdida", texto: "No las tomamos", n: perdidas.length }, { id: "todas", texto: "Todas", n: lista.length },
        ]} />
        {visibles.length === 0 ? (
          <Vacio titulo="No hay tasaciones acá" texto="Cuando un dueño te pida tasar, cargala con “Nueva tasación”. Si escribe por el chat, el bot la deja anotada sola." />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {visibles.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => setModal({ t: x })} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left md:px-5 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                  <span className="hidden sm:flex w-10 h-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 dark:bg-white/[0.05]"><IconoPanel src="/icons/panel/peritajes.png" alt="" className="w-5 h-5" /></span>
                  <span className="min-w-0 flex-1 basis-[220px]">
                    <span className="block truncate text-[13.5px] font-semibold text-slate-900 dark:text-white">{TIPO_LABEL[x.tipo]} para {x.operacion === "venta" ? "vender" : "alquilar"}{x.direccion ? ` · ${x.direccion}` : x.barrio ? ` · ${x.barrio}` : ""}</span>
                    <span className="block truncate text-[12.5px] text-slate-500 dark:text-slate-400">{x.propietario_nombre} · {asesor(x.asesor_id)}{x.canal_origen ? ` · por ${CANAL_LABEL[x.canal_origen] ?? x.canal_origen}` : ""}</span>
                  </span>
                  <span className="w-[150px] shrink-0">
                    <span className="block text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(x.valor_sugerido, x.moneda)}</span>
                    <span className="block text-[11.5px] text-slate-500 dark:text-slate-400">{x.fecha_visita ? `Visita ${fechaCorta(x.fecha_visita)}` : `Pedida ${fechaCorta(x.created_at)}`}</span>
                  </span>
                  <span className="w-[130px] shrink-0"><Pill color={COLOR[x.estado]}>{ESTADO_TASACION_LABEL[x.estado]}</Pill></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      {modal && (
        <TasacionModal inicial={modal.t} prellenar={modal.prellenar ?? null} cartera={cartera} asesores={asesores} miId={miId} hoy={hoy} empresa={empresa}
          onClose={() => setModal(null)}
          onGuardada={(x, irA) => {
            setLista((prev) => (prev.some((y) => y.id === x.id) ? prev.map((y) => (y.id === x.id ? x : y)) : [x, ...prev]));
            setModal(null);
            if (irA) router.push(irA);
          }} />
      )}
    </div>
  );
}

const num = (v: string): number | null => {
  const n = Number(v.replace(/\./g, "").replace(",", ".").trim());
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};
const txt = (n: number | null | undefined) => (n == null ? "" : String(n));

function TasacionModal({ inicial, prellenar, cartera, asesores, miId, hoy, empresa, onClose, onGuardada }: {
  inicial: Tasacion | null; prellenar: { nombre: string; telefono: string } | null; cartera: ParaComparar[]; asesores: Opcion[]; miId: string; hoy: string; empresa: string | null;
  onClose: () => void; onGuardada: (x: Tasacion, irA?: string) => void;
}) {
  const [nombre, setNombre] = useState(inicial?.propietario_nombre ?? prellenar?.nombre ?? "");
  const [telefono, setTelefono] = useState(inicial?.propietario_telefono ?? prellenar?.telefono ?? "");
  const [operacion, setOperacion] = useState<"venta" | "alquiler">(inicial?.operacion ?? "venta");
  const [tipo, setTipo] = useState<TipoPropiedad>(inicial?.tipo ?? "departamento");
  const [direccion, setDireccion] = useState(inicial?.direccion ?? "");
  const [barrio, setBarrio] = useState(inicial?.barrio ?? "");
  const [ciudad, setCiudad] = useState(inicial?.ciudad ?? "");
  const [ambientes, setAmbientes] = useState(txt(inicial?.ambientes));
  const [dormitorios, setDormitorios] = useState(txt(inicial?.dormitorios));
  const [banos, setBanos] = useState(txt(inicial?.banos));
  const [cubierta, setCubierta] = useState(txt(inicial?.superficie_cubierta));
  const [semi, setSemi] = useState(txt(inicial?.superficie_semicubierta));
  const [descubierta, setDescubierta] = useState(txt(inicial?.superficie_descubierta));
  const [antiguedad, setAntiguedad] = useState(txt(inicial?.antiguedad));
  const [conservacion, setConservacion] = useState<Conservacion>(inicial?.conservacion ?? "bueno");
  const [moneda, setMoneda] = useState<"USD" | "ARS">(inicial?.moneda ?? "USD");
  const [referencia, setReferencia] = useState(txt(inicial?.precio_m2_referencia));
  const [valorFinal, setValorFinal] = useState(txt(inicial?.valor_sugerido));
  const [fechaVisita, setFechaVisita] = useState(inicial?.fecha_visita ?? "");
  const [estado, setEstado] = useState<EstadoTasacion>(inicial?.estado ?? "pendiente");
  const [asesorId, setAsesorId] = useState(inicial?.asesor_id ?? miId);
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const m2 = m2Ponderados({ cubierta: num(cubierta), semicubierta: num(semi), descubierta: num(descubierta) });
  // Comparables: las parecidas de la cartera (mismo tipo, operación y moneda), del barrio o la ciudad si hay.
  const valor = useMemo(() => valorDeMercado({ tipo, operacion, precio: null, moneda, barrio: barrio || null, ciudad: ciudad || null, superficie_total: null, superficie_cubierta: m2 || null }, cartera),
    [tipo, operacion, moneda, barrio, ciudad, m2, cartera]);
  const resultado = tasar({
    cubierta: num(cubierta), semicubierta: num(semi), descubierta: num(descubierta), conservacion, antiguedad: num(antiguedad), moneda,
    comparables: (valor?.comparables ?? []).map((c) => ({ precio: Number(c.precio), m2: c.m2 })), precioM2Referencia: num(referencia),
  });
  const final = num(valorFinal) ?? resultado?.sugerido ?? null;
  const mensaje = mensajeTasacion({ propietario_nombre: nombre, direccion: direccion || barrio || null, operacion, moneda, valor_sugerido: final, valor_minimo: resultado?.minimo, valor_maximo: resultado?.maximo, m2, comparables: resultado?.comparables, empresa });
  const tel = telWa(telefono);

  const fila = () => ({
    propietario_nombre: nombre.trim().slice(0, 120), propietario_telefono: telefono.trim() || null, operacion, tipo, direccion: direccion.trim() || null, barrio: barrio.trim() || null, ciudad: ciudad.trim() || null,
    ambientes: num(ambientes), dormitorios: num(dormitorios), banos: num(banos), superficie_cubierta: num(cubierta), superficie_semicubierta: num(semi), superficie_descubierta: num(descubierta),
    antiguedad: num(antiguedad), conservacion, moneda, precio_m2_referencia: num(referencia), valor_sugerido: final, valor_minimo: resultado?.minimo ?? null, valor_maximo: resultado?.maximo ?? null,
    comparables: resultado?.comparables ?? null, fecha_visita: fechaVisita || null, asesor_id: asesorId || null, notas: notas.trim().slice(0, 800) || null, updated_at: new Date().toISOString(),
  });

  const guardar = async (nuevoEstado: EstadoTasacion = estado, irAFicha = false) => {
    if (!nombre.trim()) { setError("Completá el nombre del dueño."); return; }
    setGuardando(true);
    setError("");
    const datos = { ...fila(), estado: nuevoEstado };
    const r = inicial
      ? await supabase2.from("tasaciones").update(datos).eq("id", inicial.id).select("*").single()
      : await supabase2.from("tasaciones").insert(datos).select("*").single();
    if (r.error) { setGuardando(false); setError(`No se pudo guardar: ${r.error.message}`); return; }
    let t = r.data as Tasacion;
    // "La tomamos": se carga como propiedad (pausada, para completar fotos y publicarla) y se abre su ficha.
    if (irAFicha && !t.propiedad_id) {
      const titulo = `${TIPO_LABEL[tipo]}${num(ambientes) ? ` ${num(ambientes)} ambientes` : ""}${barrio ? `, ${barrio}` : ""}`;
      const p = await supabase2.from("propiedades").insert({
        titulo, tipo, operacion, estado: "pausada", precio: final, moneda, direccion: direccion.trim() || null, barrio: barrio.trim() || null, ciudad: ciudad.trim() || null,
        ambientes: num(ambientes), dormitorios: num(dormitorios), banos: num(banos), superficie_cubierta: num(cubierta), superficie_total: m2 || num(cubierta),
        asesor_id: asesorId || null, creado_por: miId || null, descripcion: notas.trim() || null,
      }).select("id").single();
      if (p.error) { setGuardando(false); setError(`Se guardó la tasación, pero no se pudo cargar la propiedad: ${p.error.message}`); onGuardada(t); return; }
      await supabase2.from("tasaciones").update({ propiedad_id: p.data.id }).eq("id", t.id);
      t = { ...t, propiedad_id: p.data.id };
      onGuardada(t, `/panel/propiedades/${p.data.id}`);
      return;
    }
    onGuardada(t);
  };

  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={inicial ? "Tasación" : "Nueva tasación"} onClick={() => !guardando && onClose()}>
      <form className="im-modal" style={{ maxWidth: 780 }} onSubmit={(e) => { e.preventDefault(); guardar(); }} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h">
          <div><h2>{inicial ? "Tasación" : "Nueva tasación"}</h2><p className="im-modal-sub">{inicial?.canal_origen ? `Entró por ${CANAL_LABEL[inicial.canal_origen] ?? inicial.canal_origen}. Completá los datos en la visita.` : "Con los m² y el barrio ya te da un valor comparando con tu cartera."}</p></div>
          <button type="button" className="im-btn" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
        </div>
        <div className="im-modal-b">
          <div className="im-field full">
            <span className="im-label">Quiere</span>
            <Segmento valor={operacion} opciones={[["venta", "Vender"], ["alquiler", "Alquilar"]]} onCambio={(v) => { setOperacion(v as "venta" | "alquiler"); setMoneda(v === "venta" ? "USD" : "ARS"); }} etiqueta="Qué quiere hacer" />
          </div>
          <div className="im-field"><label htmlFor="ta-nom">Dueño *</label><input id="ta-nom" className="im-input" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" /></div>
          <div className="im-field"><label htmlFor="ta-tel">WhatsApp</label><input id="ta-tel" className="im-input" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="11 5555 0000" /></div>
          <div className="im-field"><label htmlFor="ta-tipo">Tipo</label><select id="ta-tipo" className="im-input" value={tipo} onChange={(e) => setTipo(e.target.value as TipoPropiedad)}>{TIPOS.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></div>
          <div className="im-field"><label htmlFor="ta-dir">Dirección</label><input id="ta-dir" className="im-input" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Cuba 2300 4° B" /></div>
          <div className="im-field"><label htmlFor="ta-barrio">Barrio</label><input id="ta-barrio" className="im-input" value={barrio} onChange={(e) => setBarrio(e.target.value)} placeholder="Belgrano" /></div>
          <div className="im-field"><label htmlFor="ta-ciudad">Ciudad o partido</label><input id="ta-ciudad" className="im-input" value={ciudad} onChange={(e) => setCiudad(e.target.value)} placeholder="CABA" /></div>
          <div className="im-field"><label htmlFor="ta-amb">Ambientes</label><input id="ta-amb" className="im-input" inputMode="numeric" value={ambientes} onChange={(e) => setAmbientes(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ta-dorm">Dormitorios</label><input id="ta-dorm" className="im-input" inputMode="numeric" value={dormitorios} onChange={(e) => setDormitorios(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ta-cub">m² cubiertos</label><input id="ta-cub" className="im-input" inputMode="decimal" value={cubierta} onChange={(e) => setCubierta(e.target.value)} placeholder="60" /></div>
          <div className="im-field"><label htmlFor="ta-semi">m² semicubiertos</label><input id="ta-semi" className="im-input" inputMode="decimal" value={semi} onChange={(e) => setSemi(e.target.value)} placeholder="Balcón, galería" /></div>
          <div className="im-field"><label htmlFor="ta-desc">m² descubiertos</label><input id="ta-desc" className="im-input" inputMode="decimal" value={descubierta} onChange={(e) => setDescubierta(e.target.value)} placeholder="Patio, terraza" /></div>
          <div className="im-field"><label htmlFor="ta-ant">Antigüedad (años)</label><input id="ta-ant" className="im-input" inputMode="numeric" value={antiguedad} onChange={(e) => setAntiguedad(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ta-banos">Baños</label><input id="ta-banos" className="im-input" inputMode="numeric" value={banos} onChange={(e) => setBanos(e.target.value)} /></div>
          <div className="im-field full">
            <span className="im-label">Estado de la propiedad</span>
            <Segmento valor={conservacion} opciones={CONSERVACION.map((c) => [c, CONSERVACION_LABEL[c]])} onCambio={(v) => setConservacion(v as Conservacion)} etiqueta="Estado de conservación" />
          </div>

          <div className="im-field full rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
            {resultado ? (
              <>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Valor sugerido</p>
                    <p className="text-[22px] font-bold tabular-nums text-slate-900 dark:text-white">{plata(resultado.sugerido, moneda)}{operacion === "alquiler" && <span className="text-[13px] font-medium text-slate-500"> /mes</span>}</p>
                    <p className="text-[12px] tabular-nums text-slate-500 dark:text-slate-400">Rango {plata(resultado.minimo, moneda)} a {plata(resultado.maximo, moneda)}</p>
                  </div>
                  <div className="text-right text-[12px] text-slate-600 dark:text-slate-300">
                    <p>{String(resultado.m2).replace(".", ",")} m² ponderados</p>
                    <p>{plata(resultado.precioM2Base, moneda)}/m² {resultado.ajustePct ? `${resultado.ajustePct > 0 ? "+" : ""}${String(resultado.ajustePct).replace(".", ",")} % por estado y antigüedad` : ""}</p>
                    <p>{resultado.comparables ? `${resultado.comparables} ${resultado.comparables === 1 ? "propiedad parecida" : "propiedades parecidas"}${valor?.zona ? ` (${valor.zona})` : ""}` : "Con tu precio por m² de referencia"}</p>
                  </div>
                </div>
                {valor && valor.comparables.length > 0 && (
                  <details className="mt-2"><summary className="cursor-pointer text-[12px] font-semibold text-slate-600 dark:text-slate-300">Ver las comparadas</summary>
                    <ul className="mt-1.5 space-y-1">{valor.comparables.map((c, i) => <li key={c.id ?? i} className="flex justify-between gap-3 text-[12px] text-slate-600 dark:text-slate-300"><span className="truncate">{c.titulo}{c.barrio ? ` · ${c.barrio}` : ""} · {miles.format(c.m2)} m²</span><span className="tabular-nums">{plata(Number(c.precio), moneda)} · {plata(Math.round(c.precioM2), moneda)}/m²</span></li>)}</ul>
                  </details>
                )}
              </>
            ) : (
              <p className="text-[12.5px] text-slate-600 dark:text-slate-300">{m2 > 0 ? "No hay propiedades parecidas con precio en tu cartera para comparar. Poné un precio por m² de referencia y lo calcula igual." : "Cargá los m² cubiertos y te sugiere un valor comparando con tu cartera."}</p>
            )}
          </div>
          <div className="im-field"><label htmlFor="ta-ref">Precio por m² de referencia</label><input id="ta-ref" className="im-input" inputMode="decimal" value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Si no hay parecidas" /></div>
          <div className="im-field">
            <label htmlFor="ta-final">Valor que le das</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="ta-final" className="im-input" style={{ flex: 1, minWidth: 0 }} inputMode="decimal" value={valorFinal} onChange={(e) => setValorFinal(e.target.value)} placeholder={resultado ? String(resultado.sugerido) : ""} />
              <Segmento valor={moneda} opciones={[["USD", "USD"], ["ARS", "$"]]} onCambio={(v) => setMoneda(v as "USD" | "ARS")} etiqueta="Moneda" />
            </div>
          </div>
          <div className="im-field"><label htmlFor="ta-fecha">Día de la visita</label><input id="ta-fecha" type="date" className="im-input" value={fechaVisita} min={inicial ? undefined : hoy} onChange={(e) => setFechaVisita(e.target.value)} /></div>
          <div className="im-field"><label htmlFor="ta-ase">Asesor</label><select id="ta-ase" className="im-input" value={asesorId} onChange={(e) => setAsesorId(e.target.value)}><option value="">Sin asignar</option>{asesores.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select></div>
          {inicial && (
            <div className="im-field full">
              <span className="im-label">En qué está</span>
              <Segmento valor={estado} opciones={(["pendiente", "visitada", "entregada", "captada", "perdida"] as const).map((s) => [s, ESTADO_TASACION_LABEL[s]])} onCambio={(v) => setEstado(v as EstadoTasacion)} etiqueta="Estado" />
            </div>
          )}
          <div className="im-field full"><label htmlFor="ta-notas">Notas</label><textarea id="ta-notas" className="im-input" rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Cocina a reciclar, balcón al frente, quiere vender antes de marzo" /></div>
          {final ? (
            <div className="im-field full">
              <div className="flex items-center justify-between gap-2">
                <span className="im-label">Mensaje para el dueño</span>
                <div className="flex gap-1.5">
                  <CopiarTexto texto={mensaje} />
                  {tel && <a href={`https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer" className="im-btn" style={{ height: 30, fontSize: 12.5 }}><IconoPanel src="/icons/panel/whatsapp.png" alt="" className="w-3.5 h-3.5" />Mandar</a>}
                </div>
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-sans text-[12.5px] leading-relaxed text-slate-700 dark:bg-white/[0.04] dark:text-slate-200">{mensaje}</pre>
            </div>
          ) : null}
          {error && <div className="im-error full" role="alert">{error}</div>}
        </div>
        <div className="im-modal-f" style={{ flexWrap: "wrap" }}>
          {inicial?.propiedad_id ? (
            <a href={`/panel/propiedades/${inicial.propiedad_id}`} className="im-btn" style={{ marginRight: "auto" }}>Ver la propiedad</a>
          ) : (
            <button type="button" className="im-btn" style={{ marginRight: "auto" }} disabled={guardando} onClick={() => guardar("captada", true)} title="Se carga en Propiedades (pausada) para sumarle fotos y publicarla">La tomamos: cargarla</button>
          )}
          <button type="button" className="im-btn" onClick={onClose} disabled={guardando}>Cancelar</button>
          <button type="submit" className="im-btn primary" disabled={guardando}>{guardando ? "Guardando..." : inicial ? "Guardar cambios" : "Guardar tasación"}</button>
        </div>
      </form>
    </div>
  );
}
