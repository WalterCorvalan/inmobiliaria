"use client";

// Ficha del lead con el diseño nuevo del panel completo de Pfaffen (traída el 26/11/2026). La de antes es FichaLeads.tsx.
// Versión de inmobiliaria: sin cotizaciones, señas, ventas ni peritajes (este CRM no los tiene). "Avanzar la operación"
// lleva a Visitas y Propiedades. Para el cliente: "asesor" y "oficina".

// Ficha del lead SOLO para /panel/leads (pedido de Walter del 12/10/2026). Las bandejas de WhatsApp, Instagram,
// Messenger y Rodi siguen con el detalle de siempre.
// No tiene lógica propia: el estado, la carga y los cambios viven en LeadDetailModal.tsx, que la dibuja con
// variante="leads" y le pasa todo en `f`. Si cambia una regla (estado, vendedor, tareas), se cambia allá.
// Diseño: el mismo de las vistas de detalle del panel (components/panel/detalle/DetalleUI.tsx), sobrio. La primera
// versión con degradés no se adaptaba al resto (Walter, 12/10 a la tarde). Cada dato aparece una sola vez: grado de
// interés, origen, vendedor y sucursal arriba; un solo botón de WhatsApp.
// 14/10/2026 (Walter: "mejor UX/UI, más fácil de ver y de usar"): contacto al costado del nombre, la etapa como pasos
// que se tocan, "Próximo paso" primero, las acciones de venta arriba a la derecha, el auto compacto y, en el celular,
// una barra fija con Llamar, WhatsApp y Cotizar.
// 10/11/2026 (Walter, diseño nuevo): tarjetas muy redondeadas e íconos de color (DetalleUIMaterial.tsx), botones redondos
// para llamar, WhatsApp, mail y agendar, y la actividad como línea de tiempo con tarjetas. En el celular el auto va antes
// que el próximo paso. Se probó un recuadro de color con "lo más importante" y no gustó (repetía datos).
import { useState } from "react";
import Link from "next/link";
import { etiquetaOrigen } from "@/lib/panel/origenesCliente";
import {
  ArrowLeft, MoreHorizontal, Phone, Mail, Flame, Clock, Snowflake, Minus, CalendarDays, Square, History, LifeBuoy, Receipt, ArrowRight, MapPin, Trash2, RotateCcw, Edit2, Check, Plus, UserRound, MessageCircle, Search,
} from "lucide-react";
import { IconoWhatsapp } from "@/components/ui/IconosCanales";
import { Compartido } from "@/components/ui/movimiento";
import { BTN, Etiqueta, BloqueDestacado, TituloSeccion, type IconoSeccion } from "@/components/panel/detalle/DetalleUIMaterial";

// Sección sin recuadro gris: la tarjeta blanca ya la separa. Título con el ícono de color del menú.
function Seccion({ titulo, icono, accion, children }: { titulo: React.ReactNode; icono?: IconoSeccion; accion?: React.ReactNode; children: React.ReactNode }) {
  // Rediseño (Walter, 19/11/2026: "que se pueda leer más cómodo, sin que parezca que hay mucho"):
  // sin la caja gris adentro de la tarjeta blanca; la tarjeta ya marca dónde empieza y termina cada sección.
  return <div><TituloSeccion icono={icono} accion={accion}>{titulo}</TituloSeccion><div className="mt-3">{children}</div></div>;
}

// Color e ícono de cada paso del historial según lo que dice.
function estiloEvento(texto: string): { icono: typeof Phone; clase: string } {
  const t = (texto || "").toLowerCase();
  if (/llam|tel[eé]fono/.test(t)) return { icono: Phone, clase: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300" };
  if (/tarea|agend|test drive|visita/.test(t)) return { icono: CalendarDays, clase: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" };
  if (/vendedor|asign/.test(t)) return { icono: UserRound, clase: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300" };
  if (/perdid|basura/.test(t)) return { icono: Trash2, clase: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" };
  if (/venta|seña|cotiz|cliente/.test(t)) return { icono: Receipt, clase: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" };
  if (/estado|etapa|interes|contact/.test(t)) return { icono: ArrowRight, clase: "bg-blue-100 text-[#0145F2] dark:bg-blue-500/20 dark:text-sky-300" };
  return { icono: History, clase: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300" };
}
import SelectorWeb from "@/components/ui/SelectorWeb";
import IconoPanel, { type NombreIconoPanel } from "@/components/panel/IconoPanel";
import ResumenResaltado from "@/components/panel/conversaciones/ResumenResaltado";
import { telefonoEnTexto } from "@/lib/panel/resaltarResumen";
import { nombreParaFicha } from "@/lib/panel/nombreLead";
import AvatarLead from "@/components/panel/conversaciones/AvatarLead";
import BusquedaLead from "@/components/panel/busqueda/BusquedaLead";
import { etapaDe } from "@/lib/panel/etapasLead";
import { COLOR_BOTON_CANAL, linkConversacionDelLead, type CanalConversacion } from "@/lib/panel/botonesCanal";

// Renglón de "Datos del cliente": nombre a la izquierda y el campo a la derecha, con una línea fina entre renglones.
function RenglonDato({ icono, titulo, children }: { icono: NombreIconoPanel; titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid sm:grid-cols-[160px_minmax(0,1fr)] gap-1.5 sm:gap-4 py-3 border-b border-slate-100 dark:border-white/[0.07] last:border-0">
      <p className="flex items-center gap-2 text-[13px] font-medium text-slate-600 dark:text-slate-300 sm:min-h-[34px]"><IconoPanel nombre={icono} medida="md" /> {titulo}</p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// Mismos datos sin tipar que LeadDetailModal.tsx (filas de 5 tablas distintas según el canal).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Fila = any;

const card = "rounded-xl bg-white dark:bg-[#111] border border-[#E8E9ED] dark:border-white/10 p-4 sm:p-5";
// Botones chicos de contacto del encabezado (antes círculos grandes con el texto abajo).
const botonContacto = "flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-white dark:bg-white/[0.03] text-[12px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5";
const inputClass = "w-full bg-white dark:bg-white/[0.03] border border-[#CBD2DD] dark:border-white/25 rounded-2xl px-3.5 py-2.5 text-sm outline-none focus:border-[#0145F2] focus:bg-white";
const pastilla = "inline-flex items-center gap-1.5 max-w-full rounded-full border border-transparent bg-[#F3F4F7] dark:bg-white/[0.07] px-3 py-1.5 text-slate-800 dark:text-slate-100 hover:border-[#0145F2]/50 cursor-pointer";
const pastillaAlerta = "inline-flex items-center gap-1.5 max-w-full rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-2.5 py-1 text-rose-700 dark:text-rose-300 cursor-pointer";
const accionChica = "flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-1 py-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-[#0145F2] hover:text-[#0145F2] dark:hover:text-sky-300";
// Las listas usan SelectorWeb y no el <select> del navegador, que abría con el azul de Windows (Walter, 2/11/2026).
const selectPastilla = "gap-1 text-xs font-semibold outline-none cursor-pointer";

const GRADOS: Record<string, { label: string; icono: typeof Flame; color: string }> = {
  "": { label: "Sin calificar", icono: Minus, color: "text-slate-400" },
  caliente: { label: "Caliente", icono: Flame, color: "text-rose-500" },
  tibio: { label: "Tibio", icono: Clock, color: "text-amber-500" },
  frio: { label: "Frío", icono: Snowflake, color: "text-sky-500" },
};
const ICONO_TAREA: Record<string, typeof Phone> = { Llamar: Phone, "Enviar Email": Mail, "Enviar SMS": MessageCircle, "Enviar WhatsApp": MessageCircle };
const HORA = { hour: "2-digit", minute: "2-digit", hour12: false } as const;
const redondo = "flex flex-col items-center gap-1.5 text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white";
const circulo = "w-12 h-12 rounded-full grid place-items-center shadow-sm transition-transform hover:scale-105";

function hace(fecha: string | null | undefined): string {
  if (!fecha) return "";
  const min = Math.round((Date.now() - new Date(fecha).getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d < 30 ? `hace ${d} d` : new Date(fecha).toLocaleDateString("es-AR");
}

/** "Hoy 10:00", "Mañana 11:00", "Ayer 09:30" o "14 oct 16:00". */
function cuando(fecha: string): string {
  const f = new Date(fecha);
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dif = Math.round((dia(f) - dia(new Date())) / 86400000);
  const etiqueta = dif === 0 ? "Hoy" : dif === 1 ? "Mañana" : dif === -1 ? "Ayer" : f.toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
  return `${etiqueta} ${f.toLocaleTimeString("es-AR", HORA)}`;
}

export default function FichaLeadsNueva({ f, modales }: { f: Fila; modales: React.ReactNode }) {
  const [verTodo, setVerTodo] = useState(false);
  const [editandoDatos, setEditandoDatos] = useState(false);
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [menuAcciones, setMenuAcciones] = useState(false);
  // Hora de referencia para "vencida" y "próximos" (fija mientras la ficha está abierta).
  const [ahora] = useState(() => Date.now());
  const {
    lead, leadId, origen, nombre, telefono, linkWhatsApp, email, vendedores, sucursales, motivos, eventos,
    tareasAbiertas, ESTADOS_LEAD, ETIQUETA_ORIGEN, ICONO_ORIGEN, COLOR_ICONO_ORIGEN, CANALES_ORIGEN,
  } = f;

  const grado = GRADOS[lead.calificacion || ""] || GRADOS[""];
  const IconoGrado = grado.icono;
  const IconoCanal = ICONO_ORIGEN[origen];
  const qs = `lead_origen=${origen}&lead_id=${leadId}`;
  const linkChat = linkConversacionDelLead(origen, leadId);
  const telefonoDelResumen = lead.handoff_resumen ? telefonoEnTexto(lead.handoff_resumen) : null;
  // Historial: los últimos 3 y "Ver todo" (Walter, 20/10/2026).
  const historial = verTodo ? eventos : eventos.slice(0, 3);
  const mostrado = nombreParaFicha(nombre, lead.handoff_resumen);
  // Datos del cliente (Walter, 21/10/2026: "como antes, todo a la vista; el botón Editar confunde"): los campos se ven
  // siempre y se editan ahí mismo; al tocar algo aparece "Guardar cambios". Se guarda solo lo que cambió.
  const cancelarDatos = () => { f.setNotas(lead.notas || ""); f.setDomicilio(lead.domicilio || ""); setEditandoDatos(false); };
  const guardarDatos = async () => {
    setGuardandoDatos(true);
    try {
      if ((f.notas || "") !== (lead.notas || "")) await f.guardarNotas();
      if ((f.domicilio || "") !== (lead.domicilio || "")) await f.guardarDomicilio();
      setEditandoDatos(false);
    } catch {
      // El aviso ya lo mostró quien guarda (LeadDetailModal); queda abierto para reintentar.
    } finally {
      setGuardandoDatos(false);
    }
  };

  // Próximo paso: la tarea vencida o la que sigue (las tareas ya vienen ordenadas: vencidas, hoy, próximas).
  const proxima = tareasAbiertas[0] as Fila | undefined;
  const restoTareas = tareasAbiertas.slice(1);
  const etapas = (ESTADOS_LEAD as Fila[]).filter((e) => e.value !== "perdido");
  const indiceEtapa = etapas.findIndex((e) => e.value === etapaDe(lead.estado_lead));
  const perdido = lead.estado_lead === "perdido";
  const telLimpio = telefono ? String(telefono).replace(/[^\d+]/g, "") : "";
  const filaTarea = (t: Fila, grande = false) => {
    const Icono = ICONO_TAREA[t.tipo] || CalendarDays;
    const vencida = new Date(t.fecha_vencimiento).getTime() < ahora;
    return (
      <div key={t.id} className={`flex items-center gap-3 ${grande ? "py-1" : "py-2.5"}`}>
        <span className={`shrink-0 rounded-full flex items-center justify-center ${grande ? "w-10 h-10" : "w-8 h-8"} ${vencida ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600" : "bg-[#0145F2]/10 text-[#0145F2] dark:text-sky-300"}`}>
          <Icono className={grande ? "w-5 h-5" : "w-4 h-4"} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`${grande ? "text-base font-bold" : "text-sm"} text-slate-800 dark:text-slate-100 truncate`}>{t.titulo || t.tipo}</p>
          <p className={`text-xs ${vencida ? "text-rose-500 font-semibold" : "text-slate-400"}`}>{vencida ? "Vencida · " : ""}{t.titulo ? `${t.tipo} · ` : ""}{cuando(t.fecha_vencimiento)}</p>
        </div>
        <button onClick={() => f.toggleCompletada(t)} className={grande ? "shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/10" : "shrink-0 text-slate-300 hover:text-emerald-500"} aria-label="Marcar la tarea como hecha">
          {grande ? <><Check className="w-4 h-4" /> Hecha</> : <Square className="w-5 h-5" />}
        </button>
      </div>
    );
  };

  return (
    <div className="diseno-material w-full h-full overflow-y-auto custom-scrollbar bg-[#F7F7F8] dark:bg-[#0c0c0f]">
      {/* Todo el ancho de la pantalla, sin franjas vacías a los costados (Walter, 20/11/2026; antes tenía un máximo de 1152 px). */}
      <div className="p-3 sm:p-5 xl:px-8 pb-24 sm:pb-5 space-y-3">
        {/* ================= ENCABEZADO =================
            14/10/2026 (Walter: "mejor UX/UI"): contacto al costado del nombre (no una fila entera), la etapa como pasos
            que se tocan, y abajo los datos del lead en una línea. */}
        <div className={card}>
          <div className="flex items-center justify-between gap-3 mb-2 sm:mb-4">
            <button onClick={f.onClose} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0145F2]">
              <ArrowLeft className="w-4 h-4" /> Volver a la lista
            </button>
            {/* 17/10/2026 (Walter): sin menú de tres puntos; Lead basura a la vista y "Pedir asistencia" al lado.
                31/10/2026 (Walter): "Ir a la conversación" primero, del color del chat al que lleva (lib/panel/botonesCanal.ts).
                20/10/2026 (Walter): en el celular no entran, ahí van a un botón ⋯. */}
            <div className="hidden sm:flex items-center gap-1.5">
              {linkChat && (
                <Link href={linkChat} className={`flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-medium ${COLOR_BOTON_CANAL[origen as CanalConversacion]}`}><IconoCanal className="w-3.5 h-3.5" /> Ir a la conversación</Link>
              )}
              {telefono && <a href={`tel:${telLimpio}`} className={botonContacto}><Phone className="w-3.5 h-3.5 text-sky-600" /> Llamar</a>}
              {linkWhatsApp && <a href={linkWhatsApp} target="_blank" rel="noreferrer" className={botonContacto}><IconoWhatsapp className="w-3.5 h-3.5 text-[#25D366]" /> WhatsApp</a>}
              {email && <a href={`mailto:${email}`} className={botonContacto}><Mail className="w-3.5 h-3.5 text-violet-600" /> Mail</a>}
              <button type="button" onClick={() => f.setShowTareaModal(true)} className={botonContacto}><CalendarDays className="w-3.5 h-3.5 text-amber-600" /> Agendar</button>
            </div>
            <div className="relative">
              <button onClick={() => setMenuAcciones((v) => !v)} aria-label="Más acciones" aria-expanded={menuAcciones} className="grid place-items-center w-8 h-8 rounded-lg border border-[#E4E6EB] dark:border-white/10 text-slate-600 dark:text-slate-300"><MoreHorizontal className="w-4 h-4" /></button>
              {menuAcciones && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuAcciones(false)} />
                  <div className="absolute right-0 top-full mt-1 z-40 w-56 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1a1a1a] shadow-lg py-1">
                    {linkChat && (
                      <Link href={linkChat} onClick={() => setMenuAcciones(false)} className={`sm:hidden mx-2 my-1 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ${COLOR_BOTON_CANAL[origen as CanalConversacion]}`}><IconoCanal className="w-4 h-4" /> Ir a la conversación</Link>
                    )}
                    {!(lead.asistencia_solicitada && !lead.asistencia_atendida) && (
                      <button onClick={() => { setMenuAcciones(false); f.setShowAsistenciaModal(true); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-orange-600 dark:text-orange-300 hover:bg-slate-50 dark:hover:bg-white/5"><LifeBuoy className="w-4 h-4" /> Pedir asistencia</button>
                    )}
                    <button onClick={() => { setMenuAcciones(false); f.toggleBasura(); }} disabled={f.guardandoBasura} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-50">
                      {lead.es_basura ? <><RotateCcw className="w-4 h-4" /> Sacar de Lead basura</> : <><Trash2 className="w-4 h-4" /> Mandar a Lead basura</>}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <AvatarLead nombre={mostrado.nombre} fotoUrl={f.fotoUrl} clase="w-11 h-11 sm:w-12 sm:h-12">
                <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 flex items-center justify-center">
                  <IconoCanal className={`w-3 h-3 ${COLOR_ICONO_ORIGEN[origen]}`} />
                </span>
              </AvatarLead>
              <div className="min-w-0 flex-1">
                <Compartido destino como="h1" id={`nombre-lead-${leadId}`} className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">{mostrado.nombre}</Compartido>
                {mostrado.usuario && <p className="text-[11px] text-slate-400 truncate">{mostrado.usuario.startsWith("@") ? mostrado.usuario : `@${mostrado.usuario}`}</p>}
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {origen === "manual" ? "Cargado a mano" : `Consulta por ${ETIQUETA_ORIGEN[origen]}`} · {hace(lead.last_message_at || lead.created_at)}
                </p>
                {f.editandoTelefono ? (
                  <span className="mt-1 flex items-center gap-1.5">
                    <input autoFocus value={f.telefonoForm} onChange={(e) => f.setTelefonoForm(e.target.value)} placeholder="11 2345 6789" className="bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1 text-sm outline-none w-40" />
                    {/* Botones con texto: el check chiquito no se veía (Walter, 21/10/2026). */}
                    <button onClick={() => f.guardarTelefono()} disabled={f.guardandoTelefono} className="px-3 py-1 rounded-lg bg-[#0145F2] text-white text-xs font-bold disabled:opacity-50">{f.guardandoTelefono ? "Guardando…" : "Guardar"}</button>
                    <button onClick={() => f.setEditandoTelefono(false)} className="px-3 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300">Cancelar</button>
                  </span>
                ) : (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-200">
                    <Phone className="w-3.5 h-3.5 text-slate-400" /> {telefono || "Sin teléfono"}
                    <button onClick={() => { f.setTelefonoForm(telefono); f.setEditandoTelefono(true); }} className="flex items-center gap-1 text-xs font-semibold text-[#0145F2] dark:text-sky-400 hover:underline" aria-label="Editar teléfono"><Edit2 className="w-3 h-3" /> {telefono ? "Cambiar" : "Agregar"}</button>
                    {!telefono && telefonoDelResumen && (
                      <button onClick={() => f.guardarTelefono(telefonoDelResumen)} disabled={f.guardandoTelefono} className="text-xs font-semibold text-[#0145F2] dark:text-[#6B92FF] hover:underline disabled:opacity-50">Guardar {telefonoDelResumen} (lo dejó en la charla)</button>
                    )}
                  </p>
                )}
              </div>
            </div>
            <div className="flex sm:hidden items-start justify-around gap-4 shrink-0">
              {telefono && <a href={`tel:${telLimpio}`} className={redondo}><span className={`${circulo} bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300`}><Phone className="w-5 h-5" /></span>Llamar</a>}
              {linkWhatsApp && <a href={linkWhatsApp} target="_blank" rel="noreferrer" className={redondo}><span className={`${circulo} bg-[#25D366] text-white`}><IconoWhatsapp className="w-5 h-5" /></span>WhatsApp</a>}
              {email && <a href={`mailto:${email}`} className={redondo}><span className={`${circulo} bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300`}><Mail className="w-5 h-5" /></span>Mail</a>}
              <button type="button" onClick={() => f.setShowTareaModal(true)} className={redondo}><span className={`${circulo} bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300`}><CalendarDays className="w-5 h-5" /></span>Agendar</button>
            </div>
          </div>

          {/* Etapa: pasos que se tocan. "Perdido" va aparte. */}
          <div className="mt-3 sm:mt-5 flex flex-col sm:flex-row sm:items-center gap-2">
            {/* Etapas de venta del rubro (7/12/2026): en el celular se desliza de costado para que entren las seis. */}
            <div className="flex-1 grid gap-1 overflow-x-auto -mx-1 px-1 pb-0.5" style={{ gridTemplateColumns: `repeat(${etapas.length}, minmax(76px, 1fr))` }}>
              {etapas.map((e: Fila, i: number) => {
                const hecha = !perdido && i <= indiceEtapa;
                const actual = !perdido && i === indiceEtapa;
                return (
                  <button key={e.value} type="button" disabled={f.guardandoEstado || actual} onClick={() => f.cambiarEstado(e.value)}
                    className={`text-left rounded-lg px-2.5 sm:px-3 py-1.5 border transition-colors disabled:cursor-default ${actual ? "bg-[#0145F2] border-[#0145F2] text-white" : hecha ? "bg-[#0145F2]/10 border-[#0145F2]/20 text-[#0145F2] dark:text-sky-300" : "bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 hover:border-[#0145F2]/40"}`}>
                    <span className="block h-0.5 rounded-full mb-1 bg-current opacity-50" />
                    <span className="block text-[10px] sm:text-[11px] font-bold leading-tight">{e.label}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" disabled={f.guardandoEstado || perdido} onClick={() => f.cambiarEstado("perdido")}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold border ${perdido ? "bg-rose-600 border-rose-600 text-white" : "border-rose-200 dark:border-rose-500/30 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"}`}>
              {perdido ? "Descartado" : "Descartar"}
            </button>
          </div>
          {perdido && lead.motivo_cierre_id && (
            <p className="mt-2"><Etiqueta tono="peligro">Motivo: {motivos.find((m: Fila) => m.id === lead.motivo_cierre_id)?.nombre || "sin motivo"}</Etiqueta></p>
          )}

          {/* Interés, vendedor, sucursal y origen en una línea corta que se toca para cambiar (Walter, 20/10/2026).
              Sin vendedor se marca en rojo. Sin dato, cada uno invita a completarlo: "Asignar vendedor", "Asignar oficina",
              "Especificar origen" (Walter, 21/10/2026). */}
          <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-slate-100 dark:border-white/10">
            <label className={pastilla} title="Grado de interés">
              <IconoGrado className={`w-3.5 h-3.5 shrink-0 ${grado.color}`} />
              <SelectorWeb ariaLabel="Grado de interés" placeholder="Sin calificar" valor={lead.calificacion || ""} deshabilitado={f.guardandoCalificacion} onCambio={f.cambiarCalificacion} claseBoton={selectPastilla} claseFlecha="w-3 h-3"
                opciones={Object.entries(GRADOS).map(([v, g]) => ({ valor: v, etiqueta: g.label }))} />
            </label>
            <label className={lead.vendedor_id ? pastilla : pastillaAlerta} title="Asesor">
              <UserRound className="w-3.5 h-3.5 shrink-0 opacity-70" />
              <SelectorWeb ariaLabel="Asesor" valor={lead.vendedor_id || ""} deshabilitado={f.guardandoVendedor} onCambio={f.cambiarVendedor} claseBoton={selectPastilla} claseFlecha="w-3 h-3"
                opciones={[{ valor: "", etiqueta: "Asignar asesor" }, ...vendedores.map((v: Fila) => ({ valor: v.id, etiqueta: v.nombre }))]} />
            </label>
            {/* messenger_conversaciones no tiene la columna sucursal_id: guardarla daría error. */}
            {origen !== "messenger" && (
              <label className={pastilla} title="Oficina">
                <MapPin className="w-3.5 h-3.5 shrink-0 opacity-70" />
                <SelectorWeb ariaLabel="Oficina" valor={lead.sucursal_id || ""} deshabilitado={f.guardandoSucursal} onCambio={f.cambiarSucursal} claseBoton={selectPastilla} claseFlecha="w-3 h-3"
                  opciones={[{ valor: "", etiqueta: "Asignar oficina" }, ...sucursales.map((s: Fila) => ({ valor: s.id, etiqueta: s.nombre }))]} />
              </label>
            )}
            <label className={pastilla} title="Origen">
              <IconoCanal className={`w-3.5 h-3.5 shrink-0 ${COLOR_ICONO_ORIGEN[origen]}`} />
              {/* El canal por el que escribió ya es la primera opción: no se repite abajo ("Instagram" salía dos veces, Walter 29/10/2026). Si canal_origen trae ese mismo canal (los webhooks lo guardan al crear la charla) o uno que no está en la lista, se muestra esa primera opción: el <select> viejo hacía lo mismo solo. */}
              <SelectorWeb ariaLabel="Origen" valor={CANALES_ORIGEN.some((c: string) => c === lead.canal_origen && (origen === "manual" || etiquetaOrigen(c) !== ETIQUETA_ORIGEN[origen])) ? (lead.canal_origen as string) : ""} deshabilitado={f.guardandoCanalOrigen} onCambio={f.cambiarCanalOrigen} claseBoton={selectPastilla} claseFlecha="w-3 h-3"
                opciones={[{ valor: "", etiqueta: origen === "manual" ? "Especificar origen" : ETIQUETA_ORIGEN[origen] },
                  ...CANALES_ORIGEN.filter((c: string) => origen === "manual" || etiquetaOrigen(c) !== ETIQUETA_ORIGEN[origen]).map((c: string) => ({ valor: c, etiqueta: etiquetaOrigen(c) }))]} />
            </label>
          </div>
        </div>

        {lead.asistencia_solicitada && !lead.asistencia_atendida && (
          <div className="rounded-2xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <LifeBuoy className="w-5 h-5 mt-0.5 shrink-0 text-orange-600" />
              <div>
                <p className="text-sm font-bold text-orange-700 dark:text-orange-300">Asistencia pedida{lead.asistencia_para ? ` a ${vendedores.find((v: Fila) => v.id === lead.asistencia_para)?.nombre || ""}` : ""}</p>
                {lead.asistencia_nota && <p className="text-xs text-orange-700/80 dark:text-orange-200 mt-0.5">{lead.asistencia_nota}</p>}
              </div>
            </div>
            <button onClick={f.marcarAsistenciaAtendida} className="shrink-0 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 px-3 py-1.5 rounded-lg">Marcar atendida</button>
          </div>
        )}

        {/* ================= CUERPO =================
            En el celular y la tablet es una sola columna en el orden que pidió Walter (2/11/2026): resumen de la IA,
            Avanzar la venta, datos del cliente, próximo paso y al final el historial. Las dos columnas
            se "abren" (contents) y cada tarjeta lleva su order; desde lg vuelven las dos columnas de siempre. */}
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
          <div className="contents lg:block lg:space-y-3 lg:min-w-0">
            {lead.handoff_resumen && (
              <div className={`${card} order-1 lg:order-none`}>
                <Seccion titulo="Qué pidió el cliente (resumen de la IA)" icono="rodi" accion={lead.handoff_reason ? <Etiqueta tono="info"><UserRound className="w-3 h-3" /> {lead.handoff_reason === "cliente_pidio_humano" ? "Pidió hablar con una persona" : "IA en pausa"}</Etiqueta> : null}>
                  <BloqueDestacado><ResumenResaltado texto={lead.handoff_resumen} /></BloqueDestacado>
                </Seccion>
              </div>
            )}

            {/* Datos del cliente siempre a la vista: los cuatro de cómo compra (los completa solo el lector de charlas), notas y
                domicilio. Se tocan ahí mismo y "Guardar cambios" aparece recién al cambiar algo (Walter, 21/10/2026). */}
            <div className={`${card} order-3 lg:order-none`}>
              <Seccion titulo="Datos del cliente" icono="mi-perfil">
                <div className="space-y-3">
                  {/* Renglones con una línea fina entre uno y otro, sin recuadros (estilo SaaS, Walter 19/11/2026). */}
                  <div>
                    <RenglonDato icono="registro-cambios" titulo="Notas">
                      <textarea rows={2} value={f.notas} onChange={(e) => { f.setNotas(e.target.value); setEditandoDatos(true); }} className={inputClass} placeholder="Lo que haya que recordar de este cliente" aria-label="Notas" />
                    </RenglonDato>
                    <RenglonDato icono="visitas" titulo="Domicilio">
                      <input value={f.domicilio} onChange={(e) => { f.setDomicilio(e.target.value); setEditandoDatos(true); }} className={inputClass} placeholder="Calle, número y localidad" aria-label="Domicilio" />
                    </RenglonDato>
                  </div>
                  {editandoDatos && (
                    <div className="flex gap-2">
                      <button onClick={guardarDatos} disabled={guardandoDatos} className={BTN.primario}>{guardandoDatos ? "Guardando…" : "Guardar cambios"}</button>
                      <button onClick={cancelarDatos} disabled={guardandoDatos} className={BTN.secundario}>Deshacer</button>
                    </div>
                  )}
                </div>
              </Seccion>
            </div>

            {/* Próximo paso, debajo de los datos (Walter, 17/10/2026: qué pidió, cómo compra, notas, próximo paso).
                Vacío: botones rápidos que abren la tarea ya armada (20/10/2026). */}
            <div className={`${card} order-5 lg:order-none`}>
              <Seccion titulo="Próximo paso" icono="calendario" accion={<button onClick={() => f.setShowTareaModal(true)} className="flex items-center gap-1 text-xs font-bold text-[#0145F2] dark:text-sky-400"><Plus className="w-3.5 h-3.5" /> Nueva tarea</button>}>
                {f.cargandoDetalle ? <p className="text-xs text-slate-400">Cargando…</p> : proxima ? filaTarea(proxima, true) : (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 px-4 py-3">
                    <p className="text-sm font-bold text-slate-800 dark:text-white">Sin próximo paso</p>
                    <p className="text-xs text-slate-400">Agendá un llamado o un mensaje para no perder al cliente.</p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button onClick={() => f.abrirTareaRapida("Llamar", 1)} className={`${BTN.secundario} flex-none px-3`}><Phone className="w-4 h-4" /> Llamar mañana</button>
                      <button onClick={() => f.abrirTareaRapida("Enviar WhatsApp", 2)} className={`${BTN.secundario} flex-none px-3`}><MessageCircle className="w-4 h-4" /> WhatsApp en 2 días</button>
                    </div>
                  </div>
                )}
                {restoTareas.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/10">
                    {restoTareas.map((t: Fila) => filaTarea(t))}
                  </div>
                )}
              </Seccion>
            </div>

            <div className={`${card} order-7 lg:order-none`}>
              <Seccion titulo="Actividad" icono="registro-cambios" accion={eventos.length > 3 || f.hayMasEventos ? <button onClick={() => setVerTodo((v) => !v)} className="text-xs font-bold text-[#0145F2] dark:text-sky-400">{verTodo ? "Ver menos" : `Ver todo (${eventos.length}${f.hayMasEventos ? "+" : ""})`}</button> : null}>
                {f.cargandoDetalle ? <p className="text-xs text-slate-400">Cargando…</p> : eventos.length === 0 ? <p className="text-xs text-slate-400">Lead creado {hace(lead.created_at)}.</p> : (
                  <ol className="relative space-y-2.5 before:absolute before:left-[17px] before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-white/10">
                    {historial.map((ev: Fila, i: number) => {
                      const { icono: IconoEv, clase } = estiloEvento(ev.descripcion);
                      return (
                        <li key={ev.id || i} className="relative flex gap-3">
                          <span className={`relative z-10 mt-1.5 w-9 h-9 shrink-0 rounded-full grid place-items-center ring-4 ring-white dark:ring-[#111] ${clase}`}><IconoEv className="w-4 h-4" /></span>
                          <div className="flex-1 min-w-0 rounded-[18px] bg-[#F3F4F7] dark:bg-white/[0.05] px-3.5 py-2.5">
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{ev.descripcion}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{ev.autor?.nombre || "Sistema"} · {hace(ev.created_at)}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {verTodo && f.hayMasEventos && <button onClick={f.cargarMasEventos} className="mt-2 text-xs font-bold text-[#0145F2] dark:text-sky-400">Ver los anteriores</button>}
              </Seccion>
            </div>
          </div>

          {/* ================= COLUMNA DERECHA ================= */}
          <div className="contents lg:block lg:space-y-3 lg:min-w-0 lg:sticky lg:top-4">
            {/* Acciones de venta arriba: antes estaban al final y había que bajar para encontrarlas. */}
            <div className={`${card} order-2 lg:order-none`}>
              <Seccion titulo="Avanzar la operación" icono="ventas">
                {/* Inmobiliaria: lo que sigue después del chat es la visita a la propiedad. */}
                <Link href={`/panel/visitas?nuevo=1&${qs}`} className={`${BTN.primario} w-full`}><CalendarDays className="w-4 h-4" /> Agendar visita</Link>
                <div className="grid grid-cols-3 gap-1.5 mt-2">
                  <Link href="/panel/propiedades" className={accionChica}><Search className="w-4 h-4" /> Propiedades</Link>
                  <button type="button" onClick={() => f.setShowAsistenciaModal(true)} className={accionChica}><LifeBuoy className="w-4 h-4" /> Asistencia</button>
                  <button type="button" onClick={() => f.setShowTareaModal(true)} className={accionChica}><CalendarDays className="w-4 h-4" /> Tarea</button>
                </div>
                {/* Crédito hipotecario (29/11/2026): antes de la visita, ver si el cliente califica. */}
                <Link href={`/panel/credito?${qs}&nombre=${encodeURIComponent(nombre || "")}&tel=${encodeURIComponent(telefono || "")}`}
                  className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 dark:border-white/10 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
                  <IconoPanel nombre="financiaciones" medida="md" />
                  <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900 dark:text-white">¿Califica para un crédito?</span><span className="block truncate text-[11.5px] text-slate-500 dark:text-slate-400">Historial en el BCRA y cuota UVA</span></span>
                  <span className="text-slate-400">→</span>
                </Link>
              </Seccion>
            </div>
            {/* Qué busca y qué propiedades le sirven (cruce automático, 7/12/2026). */}
            <div className={`${card} order-4 lg:order-none`}>
              <BusquedaLead origen={origen} leadId={leadId} nombre={mostrado.nombre || nombre} telefono={telefono || null} linkWhatsApp={linkWhatsApp || null} asesorId={lead.vendedor_id || null} />
            </div>
          </div>
        </div>
      </div>

      {/* Celular: contacto siempre a mano, abajo. "Ir a la conversación" en vez de Cotizar (Walter, 2/11/2026: Cotizar ya está
          en Avanzar la venta); un lead cargado a mano no tiene chat y sigue con Cotizar. */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-20 bg-white/95 dark:bg-[#111]/95 backdrop-blur border-t border-slate-200 dark:border-white/10 px-3 py-2.5 flex gap-2">
        {telefono && <a href={`tel:${telLimpio}`} className={BTN.secundario}><Phone className="w-4 h-4" /> Llamar</a>}
        {/* Un lead de WhatsApp ya se contesta en su conversación: no se repite el botón verde (eran dos iguales). */}
        {linkWhatsApp && !(linkChat && origen === "whatsapp") && <a href={linkWhatsApp} target="_blank" rel="noreferrer" className={BTN.whatsapp}><IconoWhatsapp className="w-4 h-4" /> WhatsApp</a>}
        {linkChat
          ? <Link href={linkChat} className={`flex-1 flex items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2.5 rounded-xl text-sm font-bold shadow-sm ${COLOR_BOTON_CANAL[origen as CanalConversacion]}`}><IconoCanal className="w-4 h-4 shrink-0" /> {telefono && linkWhatsApp && origen !== "whatsapp" ? "Ir al chat" : "Ir a la conversación"}</Link>
          : <button type="button" onClick={() => f.setShowTareaModal(true)} className={BTN.primario}><CalendarDays className="w-4 h-4" /> Agendar</button>}
      </div>

      {modales}
    </div>
  );
}
