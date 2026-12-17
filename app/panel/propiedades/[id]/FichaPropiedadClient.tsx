"use client";

// Ficha completa de la propiedad (13/12/2026). Lo que Automotora trajo del CRM de Pfaffen (ficha, gastos, marketing,
// historial), llevado a una inmobiliaria y con el diseño de Inmobiliaria: cajas blancas con línea fina, los dibujos en color
// y el color de la marca. En el celular las pestañas se deslizan y los botones quedan abajo, a mano del pulgar.
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, Trash2 } from "lucide-react";
import { supabase2 } from "@/lib/supabase/client";
import { mostrarToast as toast } from "@/lib/toast";
import IconoPanel, { type NombreIconoPanel } from "@/components/panel/IconoPanel";
import FotoPropiedad from "@/components/inmo/FotoPropiedad";
import Segmento from "@/components/inmo/Segmento";
import { Pill, Vacio } from "@/components/inmo/PlataUI";
import InteresadosPropiedad from "@/components/panel/busqueda/InteresadosPropiedad";
import ValorMercado from "@/components/mercado/ValorMercado";
import PropiedadModal from "../PropiedadModal";
import { SelloPortal } from "../TraerDeAviso";
import {
  ESTADO_LABEL, OPERACION_LABEL, TIPO_LABEL, antiguedad, diasPublicada, especificaciones, formatearPrecio, ubicacion,
  type EstadoPropiedad, type Moneda, type Propiedad,
} from "@/lib/propiedades/propiedades";
import {
  CATEGORIAS_GASTO, CATEGORIA_GASTO_LABEL, lineaDeTiempo, puntosPrecio, rentabilidad, resumenPrecios, textoInformeDuenio,
  type CambioPrecio, type CategoriaGasto, type EventoPropiedad, type GastoPropiedad, type TipoEvento,
} from "@/lib/propiedades/ficha";
import { ALERTA_AVISO_LABEL, PORTALES, PORTAL_LABEL, alertaAviso, tasaConsulta, type Portal } from "@/lib/marketing/marketing";
import { linkWhatsapp } from "@/lib/presupuestos/presupuesto";
import { CANAL_LABEL, diaCorto } from "@/lib/chats/desdeLosChats";

type Fila = Record<string, unknown>;
export type PropiedadFicha = Propiedad & { honorarios_pct?: number | null; honorarios_monto?: number | null; propietario_nombre?: string | null; propietario_telefono?: string | null; fecha_captacion?: string | null };
export interface ConsultaPropiedad { id: string; canal: string; nombre: string; resumen: string | null; calificacion: string | null; fecha: string }
export interface AvisoPropiedad { id: string; propiedad_id: string; portal: Portal; url: string | null; estado: string; costo_mensual: number | null; visitas: number; consultas: number; contactos: number; publicado_at: string }
export interface DatosFicha {
  propiedad: PropiedadFicha;
  sucursales: { id: string; nombre: string }[];
  asesores: { id: string; nombre: string }[];
  inmobiliaria: string;
  gastos: GastoPropiedad[];
  precios: CambioPrecio[];
  avisos: AvisoPropiedad[];
  visitas: Fila[]; reservas: Fila[]; operaciones: Fila[]; presupuestos: Fila[];
  consultas: ConsultaPropiedad[];
  faltaMigracion: boolean;
}

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const plata = (n: number, m: Moneda | string) => `${n < 0 ? "-" : ""}${m === "USD" ? "USD " : "$ "}${miles.format(Math.abs(Math.round(n)))}`;
const fechaCorta = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });
const hoyISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const n = (v: string) => { const x = Number(v.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(x) ? x : 0; };

const ESTADO_PILL: Record<EstadoPropiedad, "verde" | "ambar" | "gris" | "rojo"> = { disponible: "verde", reservada: "ambar", vendida: "gris", alquilada: "gris", pausada: "rojo" };
const ICONO_EVENTO: Record<TipoEvento, NombreIconoPanel> = {
  alta: "consignaciones", precio: "finanzas", aviso: "marketing", consulta: "mensajes", visita: "visitas", reserva: "senas", operacion: "ventas", gasto: "cobros", presupuesto: "cotizaciones", tasacion: "peritajes",
};
const FONDO_EVENTO: Record<TipoEvento, string> = {
  alta: "bg-emerald-50 dark:bg-emerald-500/15", precio: "bg-violet-50 dark:bg-violet-500/15", aviso: "bg-pink-50 dark:bg-pink-500/15", consulta: "bg-sky-50 dark:bg-sky-500/15",
  visita: "bg-sky-50 dark:bg-sky-500/15", reserva: "bg-amber-50 dark:bg-amber-500/15", operacion: "bg-emerald-50 dark:bg-emerald-500/15", gasto: "bg-slate-100 dark:bg-white/10",
  presupuesto: "bg-amber-50 dark:bg-amber-500/15", tasacion: "bg-violet-50 dark:bg-violet-500/15",
};
const CAJA = "rounded-xl bg-white dark:bg-[#131316] border border-[#E7E9EE] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(16,24,40,0.04)]";
const ESTADO_PRES: Record<string, string> = { borrador: "Borrador", enviado: "Enviado", aceptado: "Aceptado", perdido: "Perdido", vencido: "Vencido" };

type Pestana = "resumen" | "plata" | "marketing" | "historial" | "interesados";

export default function FichaPropiedadClient({ datos, miId }: { datos: DatosFicha; miId: string }) {
  const [p, setP] = useState<PropiedadFicha>(datos.propiedad);
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const [gastos, setGastos] = useState<GastoPropiedad[]>(datos.gastos);
  const [avisos, setAvisos] = useState<AvisoPropiedad[]>(datos.avisos);
  const [editar, setEditar] = useState(false);
  const [fotoActiva, setFotoActiva] = useState(0);
  const router = useRouter();
  const [ahora] = useState(() => Date.now());

  const dias = diasPublicada(p.created_at, ahora);
  const fotos = [...(p.propiedad_fotos ?? [])].sort((a, b) => Number(b.es_portada) - Number(a.es_portada) || a.orden - b.orden);
  const oficina = datos.sucursales.find((x) => x.id === p.sucursal_id)?.nombre ?? "Sin oficina";
  const asesor = datos.asesores.find((x) => x.id === p.asesor_id)?.nombre ?? "Sin asignar";
  const precio = formatearPrecio(p);
  const activos = avisos.filter((a) => a.estado === "publicado");
  const vistas = avisos.reduce((t, a) => t + a.visitas, 0);
  const consultasPortales = avisos.reduce((t, a) => t + a.consultas + a.contactos, 0);
  const consultas = datos.consultas.length + consultasPortales;
  const hoy = hoyISO();
  const proxima = datos.visitas.filter((v) => s(v.fecha_visita) >= hoy && s(v.estado) !== "Cancelada").sort((a, b) => `${s(a.fecha_visita)}${s(a.horario_visita)}`.localeCompare(`${s(b.fecha_visita)}${s(b.horario_visita)}`))[0];
  const interesados = datos.consultas.length + datos.visitas.length + datos.presupuestos.length + datos.reservas.length;

  const informe = useMemo(() => textoInformeDuenio({
    duenio: p.propietario_nombre ?? null, titulo: p.titulo, inmobiliaria: datos.inmobiliaria, dias, vistas, consultas, visitas: datos.visitas.filter((v) => s(v.estado) !== "Cancelada").length,
    proximaVisita: proxima ? `${diaCorto(s(proxima.fecha_visita))} a las ${s(proxima.horario_visita).slice(0, 5)}` : null,
  }), [p, datos, dias, vistas, consultas, proxima]);
  const linkDuenio = linkWhatsapp(p.propietario_telefono, informe);

  const PESTANAS: { valor: Pestana; texto: string; n?: number }[] = [
    { valor: "resumen", texto: "Resumen" },
    { valor: "plata", texto: "Honorarios y gastos", n: gastos.length },
    { valor: "marketing", texto: "Avisos", n: activos.length },
    { valor: "historial", texto: "Historial" },
    { valor: "interesados", texto: "Interesados", n: interesados },
  ];

  return (
    <div className="im-page pb-28 md:pb-6">
      <Link href="/panel/propiedades" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"><ArrowLeft className="w-4 h-4" /> Volver a Propiedades</Link>
      {datos.faltaMigracion && <div className="im-error mb-3" role="alert">Falta correr la migración sql_018 en la base: la ficha se ve, pero sin gastos, avisos ni historial de precios.</div>}

      {/* Encabezado: fotos a la izquierda; título, precio, datos y botones a la derecha. */}
      <div className={`${CAJA} p-3 md:p-4 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]`}>
        <div className="min-w-0">
          <div className="relative rounded-lg overflow-hidden">
            {fotos.length ? (
              // eslint-disable-next-line @next/next/no-img-element -- fotos de cualquier dirección que cargue la inmobiliaria
              <img src={fotos[Math.min(fotoActiva, fotos.length - 1)].url} alt={p.titulo} className="w-full aspect-[16/10] object-cover bg-slate-100" />
            ) : <FotoPropiedad propiedad={p} sinCartel />}
            <span className="absolute top-3 left-3 flex gap-1.5"><Pill color={ESTADO_PILL[p.estado]}>{ESTADO_LABEL[p.estado]}</Pill><span className="rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-semibold text-white">{OPERACION_LABEL[p.operacion]}</span></span>
            {fotos.length > 1 && <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-black/55 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full"><Camera className="w-3 h-3" />{fotoActiva + 1}/{fotos.length}</span>}
          </div>
          {fotos.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto [scrollbar-width:none]">
              {fotos.map((f, i) => (
                <button key={f.id} type="button" onClick={() => setFotoActiva(i)} aria-label={`Foto ${i + 1}`} className={`shrink-0 w-16 h-11 rounded-md overflow-hidden ring-2 ${i === fotoActiva ? "ring-[var(--marca,#0145F2)]" : "ring-transparent opacity-70 hover:opacity-100"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura */}
                  <img src={f.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="min-w-0 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-slate-500 dark:text-slate-400">{TIPO_LABEL[p.tipo]}{p.codigo ? ` · ${p.codigo}` : ""}</p>
              <h1 className="mt-0.5 text-[21px] md:text-[24px] font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">{p.titulo}</h1>
              <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{ubicacion(p) || "Sin dirección"}</p>
            </div>
          </div>
          <div className="mt-4 rounded-lg bg-[#F6F7F9] dark:bg-white/[0.05] px-4 py-3">
            <p className="text-[27px] font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">{precio.monto}{precio.sufijo && <span className="text-[14px] font-medium text-slate-500"> {precio.sufijo}</span>}</p>
            {p.expensas ? <p className="mt-1 text-[12.5px] text-slate-500 dark:text-slate-400">+ $ {miles.format(p.expensas)} de expensas</p> : null}
          </div>
          {especificaciones(p).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">{especificaciones(p).map((e) => <span key={e} className="rounded-full bg-slate-100 dark:bg-white/10 px-2.5 py-1 text-[12px] font-medium text-slate-700 dark:text-slate-200">{e}</span>)}</div>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            <Dato k="Dueño" v={p.propietario_nombre || "Sin cargar"} />
            <Dato k="Asesor" v={asesor} />
            <Dato k="Oficina" v={oficina} />
            <Dato k="Captada" v={p.fecha_captacion ? fechaCorta(p.fecha_captacion) : fechaCorta(p.created_at)} />
          </dl>
          <div className="mt-auto pt-4 hidden md:flex flex-wrap gap-2">
            <Botones onEditar={() => setEditar(true)} propiedadId={p.id} operacion={p.operacion} linkDuenio={linkDuenio} />
          </div>
        </div>
      </div>

      {/* Números rápidos */}
      <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Numero icono="calendario" fondo="bg-slate-100 dark:bg-white/10" titulo="Días publicada" valor={String(dias)} punto={antiguedad(dias)} />
        <Numero icono="leads" fondo="bg-sky-50 dark:bg-sky-500/15" titulo="Consultas" valor={String(consultas)} detalle={`${datos.consultas.length} por chat · ${consultasPortales} en portales`} />
        <Numero icono="visitas" fondo="bg-violet-50 dark:bg-violet-500/15" titulo="Visitas" valor={String(datos.visitas.length)} detalle={proxima ? `Próxima: ${diaCorto(s(proxima.fecha_visita))}` : "Sin visitas próximas"} />
        <Numero icono="marketing" fondo="bg-pink-50 dark:bg-pink-500/15" titulo="Personas que vieron los avisos" valor={miles.format(vistas)} detalle={`${activos.length} ${activos.length === 1 ? "aviso activo" : "avisos activos"}`} />
      </div>

      {/* Pestañas */}
      <div className="mt-5 mb-4 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-[#E6E7EE] dark:border-white/10" role="tablist" aria-label="Partes de la ficha">
        {PESTANAS.map((t) => {
          const activa = pestana === t.valor;
          return (
            <button key={t.valor} type="button" role="tab" aria-selected={activa} onClick={() => setPestana(t.valor)}
              className={`relative shrink-0 flex items-center gap-2 px-3 pb-2.5 pt-1 text-[13.5px] font-semibold whitespace-nowrap ${activa ? "text-slate-900 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"}`}>
              {t.texto}
              {t.n !== undefined && <span className={`rounded-full px-2 py-px text-[11px] tabular-nums ${activa ? "bg-[var(--marca,#0145F2)] text-white" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400"}`}>{t.n}</span>}
              {activa && <span className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full bg-[var(--marca,#0145F2)]" />}
            </button>
          );
        })}
      </div>

      {pestana === "resumen" && <PestanaResumen p={p} datos={datos} proxima={proxima} />}
      {pestana === "plata" && <PestanaPlata p={p} gastos={gastos} setGastos={setGastos} miId={miId} onEditar={() => setEditar(true)} />}
      {pestana === "marketing" && <PestanaAvisos p={p} avisos={avisos} setAvisos={setAvisos} informe={informe} linkDuenio={linkDuenio} />}
      {pestana === "historial" && <PestanaHistorial p={p} datos={datos} gastos={gastos} avisos={avisos} />}
      {pestana === "interesados" && <PestanaInteresados p={p} datos={datos} />}

      {/* Celular: botones fijos abajo, arriba de la barra del menú. */}
      <div className="md:hidden fixed inset-x-0 bottom-[calc(65px+env(safe-area-inset-bottom))] z-30 border-t border-[#E7E9EE] dark:border-white/10 bg-white/95 dark:bg-[#0b0b0d]/95 backdrop-blur px-3 py-2.5">
        <div className="grid grid-cols-3 gap-2">
          <Botones onEditar={() => setEditar(true)} propiedadId={p.id} operacion={p.operacion} linkDuenio={linkDuenio} compacto />
        </div>
      </div>

      {editar && <PropiedadModal propiedad={p} sucursales={datos.sucursales} asesores={datos.asesores} miId={miId} onClose={() => setEditar(false)}
        onGuardada={(nueva) => { setP((y) => ({ ...y, ...nueva })); setEditar(false); router.refresh(); }} />}
    </div>
  );
}

function Botones({ onEditar, propiedadId, operacion, linkDuenio, compacto }: { onEditar: () => void; propiedadId: string; operacion: string; linkDuenio: string | null; compacto?: boolean }) {
  const base = compacto ? "flex flex-col items-center justify-center gap-1 h-14 rounded-lg text-[11.5px] font-semibold" : "flex items-center gap-2 h-10 px-3.5 rounded-lg text-[13px] font-semibold";
  const borde = "border border-[#E4E6EB] dark:border-white/10 bg-white dark:bg-[#111] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/[0.05]";
  return (
    <>
      <Link href={`/panel/presupuestos?nuevo=1&propiedad=${propiedadId}`} className={`${base} bg-[#0145F2] hover:bg-[#0138c9] text-white boton-principal`}><IconoPanel nombre="cotizaciones" medida={compacto ? "md" : "sm"} className="brightness-0 invert" />{compacto ? "Presupuesto" : `Armar presupuesto${operacion === "venta" ? " de compra" : " de alquiler"}`}</Link>
      {linkDuenio
        ? <a href={linkDuenio} target="_blank" rel="noopener noreferrer" className={`${base} ${borde}`}><IconoPanel nombre="whatsapp" medida={compacto ? "md" : "sm"} />{compacto ? "Al dueño" : "Informe al dueño"}</a>
        : <button type="button" onClick={onEditar} className={`${base} ${borde}`} title="Cargá el WhatsApp del dueño"><IconoPanel nombre="whatsapp" medida={compacto ? "md" : "sm"} className="grayscale opacity-70" />{compacto ? "Al dueño" : "Cargar el dueño"}</button>}
      <button type="button" onClick={onEditar} className={`${base} ${borde}`}><IconoPanel nombre="configuracion" medida={compacto ? "md" : "sm"} />Editar</button>
    </>
  );
}

function Dato({ k, v }: { k: string; v: ReactNode }) {
  return <div className="min-w-0"><dt className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">{k}</dt><dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100 truncate">{v}</dd></div>;
}

function Numero({ icono, fondo, titulo, valor, detalle, punto }: { icono: NombreIconoPanel; fondo: string; titulo: string; valor: string; detalle?: string; punto?: "ok" | "atencion" | "estancada" }) {
  const PUNTO = { ok: "bg-emerald-500", atencion: "bg-amber-400", estancada: "bg-rose-500" } as const;
  return (
    <div className={`${CAJA} p-3.5 md:p-4 min-w-0`}>
      <div className="flex items-center gap-2.5">
        <span className={`w-9 h-9 shrink-0 rounded-lg grid place-items-center ${fondo}`}><IconoPanel nombre={icono} medida="md" /></span>
        <p className="text-[12px] font-medium leading-tight text-slate-500 dark:text-slate-400 line-clamp-2">{titulo}</p>
      </div>
      <p className="mt-2.5 flex items-center gap-2 text-[22px] font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">{punto && <span className={`w-2 h-2 rounded-full ${PUNTO[punto]}`} />}{valor}</p>
      {detalle && <p className="mt-1.5 text-[11.5px] text-slate-500 dark:text-slate-400 truncate">{detalle}</p>}
    </div>
  );
}

function Caja({ titulo, icono, extra, children, className = "" }: { titulo: string; icono: NombreIconoPanel; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${CAJA} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.06] px-4 py-3">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-slate-900 dark:text-white"><IconoPanel nombre={icono} medida="md" />{titulo}</h2>
        {extra}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

// ---------- Resumen ----------
function PestanaResumen({ p, datos, proxima }: { p: PropiedadFicha; datos: DatosFicha; proxima: Fila | undefined }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-4 min-w-0">
        <Caja titulo="Valor de mercado" icono="reportes">
          <ValorMercado busqueda={{ tipo: p.tipo, operacion: p.operacion, barrio: p.barrio || p.ciudad || "", m2: p.superficie_cubierta || p.superficie_total, ambientes: p.ambientes }} precioActual={p.precio} monedaActual={p.moneda} />
        </Caja>
        <Caja titulo="Descripción" icono="contenido-sitio">
          <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-line">{p.descripcion || "Sin descripción. Cargala en Editar: es lo que lee el bot cuando la ofrece."}</p>
        </Caja>
      </div>
      <div className="space-y-4 min-w-0">
        <Caja titulo="Próxima visita" icono="visitas" extra={<Link href="/panel/visitas" className="text-[12.5px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white">Agenda →</Link>}>
          {proxima ? (
            <div className="flex items-center gap-3">
              <span className="w-12 shrink-0 rounded-lg bg-violet-50 dark:bg-violet-500/15 py-1.5 text-center"><span className="block text-[10.5px] font-semibold uppercase text-violet-700 dark:text-violet-300">{diaCorto(s(proxima.fecha_visita))?.split(" ")[0]}</span><span className="block text-[18px] font-semibold tabular-nums text-slate-900 dark:text-white leading-tight">{s(proxima.fecha_visita).slice(8, 10)}</span></span>
              <div className="min-w-0"><p className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">{s(proxima.nombre_cliente)}</p><p className="text-[12.5px] text-slate-500 dark:text-slate-400">{s(proxima.horario_visita).slice(0, 5)} hs · {s(proxima.estado)}</p></div>
            </div>
          ) : <p className="text-[13px] text-slate-500 dark:text-slate-400">No hay visitas agendadas. Cuando el bot agende una, aparece acá.</p>}
        </Caja>
        <Caja titulo="Clientes que la buscan" icono="clientes">
          <InteresadosPropiedad propiedad={p} />
          <p className="text-[12px] text-slate-500 dark:text-slate-400">Sale del cruce con lo que busca cada lead. Si no aparece nadie, todavía no hay búsquedas que coincidan.</p>
        </Caja>
        {datos.presupuestos.length > 0 && (
          <Caja titulo="Presupuestos" icono="cotizaciones" extra={<Link href="/panel/presupuestos" className="text-[12.5px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white">Ver todos →</Link>}>
            <ul className="space-y-2">{datos.presupuestos.slice(0, 4).map((x) => (
              <li key={s(x.id)}><Link href={`/panel/presupuestos?ver=${s(x.id)}`} className="flex items-center justify-between gap-3 text-[13px]"><span className="truncate font-medium text-slate-800 dark:text-slate-100">{s(x.cliente_nombre)}</span><Pill color={x.estado === "aceptado" ? "verde" : x.estado === "enviado" ? "azul" : x.estado === "borrador" ? "ambar" : "gris"}>{ESTADO_PRES[s(x.estado)] ?? s(x.estado)}</Pill></Link></li>
            ))}</ul>
          </Caja>
        )}
      </div>
    </div>
  );
}

// ---------- Honorarios y gastos ----------
function PestanaPlata({ p, gastos, setGastos, miId, onEditar }: { p: PropiedadFicha; gastos: GastoPropiedad[]; setGastos: (f: (g: GastoPropiedad[]) => GastoPropiedad[]) => void; miId: string; onEditar: () => void }) {
  const r = rentabilidad(p, gastos);
  const [cat, setCat] = useState<CategoriaGasto>("portales");
  const [detalle, setDetalle] = useState("");
  const [monto, setMonto] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("ARS");
  const [guardando, setGuardando] = useState(false);
  const monedas = Object.keys(r.porMoneda) as Moneda[];

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = n(monto);
    if (!detalle.trim() || m <= 0) { toast("Completá el detalle y el monto", "error"); return; }
    setGuardando(true);
    const fila = { propiedad_id: p.id, fecha: hoyISO(), categoria: cat, detalle: detalle.trim().slice(0, 200), monto: m, moneda, creado_por: miId || null };
    const { data, error } = await supabase2.from("propiedad_gastos").insert(fila).select("*").single();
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

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <div className={`${CAJA} p-4`}>
          <div className="flex items-center gap-2.5"><span className="w-9 h-9 rounded-lg grid place-items-center bg-emerald-50 dark:bg-emerald-500/15"><IconoPanel nombre="comisiones" medida="md" /></span><p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">Honorarios si se cierra al precio publicado</p></div>
          <p className="mt-3 text-[24px] font-semibold tabular-nums text-slate-900 dark:text-white leading-none">{r.honorarios ? plata(r.honorarios.monto, r.honorarios.moneda) : "—"}</p>
          <p className="mt-1.5 text-[12px] text-slate-500 dark:text-slate-400">{r.honorarios ? r.honorarios.base : "Cargá el precio para calcularlos"} · <button type="button" onClick={onEditar} className="font-semibold text-slate-700 dark:text-slate-200 underline-offset-2 hover:underline">Cambiar</button></p>
        </div>
        <div className={`${CAJA} p-4`}>
          <div className="flex items-center gap-2.5"><span className="w-9 h-9 rounded-lg grid place-items-center bg-rose-50 dark:bg-rose-500/15"><IconoPanel nombre="cobros" medida="md" /></span><p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">Gastado en esta propiedad</p></div>
          <div className="mt-3 space-y-1">{monedas.filter((m) => r.porMoneda[m]!.gastos > 0).map((m) => <p key={m} className="text-[22px] font-semibold tabular-nums text-slate-900 dark:text-white leading-none">{plata(r.porMoneda[m]!.gastos, m)}</p>)}{!gastos.length && <p className="text-[22px] font-semibold text-slate-900 dark:text-white leading-none">—</p>}</div>
          <p className="mt-1.5 text-[12px] text-slate-500 dark:text-slate-400">{r.gastosSobreHonorariosPct != null ? `${r.gastosSobreHonorariosPct} % de los honorarios` : "Pesos y dólares van por separado"}</p>
        </div>
        <div className={`${CAJA} p-4`}>
          <div className="flex items-center gap-2.5"><span className="w-9 h-9 rounded-lg grid place-items-center bg-sky-50 dark:bg-sky-500/15"><IconoPanel nombre="finanzas" medida="md" /></span><p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">Te queda</p></div>
          <div className="mt-3 space-y-1">{monedas.map((m) => <p key={m} className={`text-[22px] font-semibold tabular-nums leading-none ${r.porMoneda[m]!.resultado < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>{plata(r.porMoneda[m]!.resultado, m)}</p>)}{!monedas.length && <p className="text-[22px] font-semibold text-slate-900 dark:text-white leading-none">—</p>}</div>
          <p className="mt-1.5 text-[12px] text-slate-500 dark:text-slate-400">Honorarios menos gastos, en cada moneda</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Caja titulo="Cargar un gasto" icono="cobros">
          <form onSubmit={agregar} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">{CATEGORIAS_GASTO.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold border ${cat === c ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white" : "border-[#E4E6EB] dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5"}`}>{CATEGORIA_GASTO_LABEL[c]}</button>
            ))}</div>
            <input className="im-input w-full" aria-label="Detalle" placeholder="Ej: destacado en Zonaprop por 30 días" value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={200} />
            <div className="flex gap-2">
              <input className="im-input" style={{ flex: 1, minWidth: 0 }} aria-label="Monto" inputMode="decimal" placeholder="Monto" value={monto} onChange={(e) => setMonto(e.target.value)} />
              <Segmento valor={moneda} opciones={[["ARS", "$"], ["USD", "USD"]]} onCambio={(v) => setMoneda(v as Moneda)} etiqueta="Moneda" />
            </div>
            <button type="submit" className="im-btn primary w-full justify-center" disabled={guardando}>{guardando ? "Guardando..." : "Agregar gasto"}</button>
          </form>
        </Caja>
        <Caja titulo="Gastos" icono="finanzas" extra={<span className="text-[12px] text-slate-500">{gastos.length} cargados</span>}>
          {r.gastosPorCategoria.length > 0 && (
            <div className="mb-4 space-y-2">{r.gastosPorCategoria.map((g) => {
              const max = Math.max(...r.gastosPorCategoria.filter((x) => x.moneda === g.moneda).map((x) => x.total));
              return (
                <div key={`${g.categoria}${g.moneda}`}>
                  <div className="flex justify-between text-[12.5px]"><span className="font-medium text-slate-700 dark:text-slate-200">{CATEGORIA_GASTO_LABEL[g.categoria]}</span><span className="tabular-nums font-semibold text-slate-900 dark:text-white">{plata(g.total, g.moneda)}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-white/10"><div className="h-full rounded-full bg-[var(--marca,#0145F2)]" style={{ width: `${Math.max(6, (g.total / max) * 100)}%` }} /></div>
                </div>
              );
            })}</div>
          )}
          {gastos.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] -mx-4 border-t border-slate-100 dark:border-white/[0.06]">
              {gastos.map((g) => (
                <li key={g.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1"><p className="text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">{g.detalle}</p><p className="text-[11.5px] text-slate-500 dark:text-slate-400">{CATEGORIA_GASTO_LABEL[g.categoria]} · {fechaCorta(g.fecha)}</p></div>
                  <span className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{plata(Number(g.monto), g.moneda)}</span>
                  <button type="button" onClick={() => void borrar(g.id)} className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" aria-label={`Borrar ${g.detalle}`}><Trash2 className="w-4 h-4" /></button>
                </li>
              ))}
            </ul>
          ) : <Vacio titulo="Sin gastos todavía" texto="Cargá lo que pagás por esta propiedad (portales, fotos, cartel) para saber cuánto te queda de los honorarios." />}
        </Caja>
      </div>
    </div>
  );
}

// ---------- Avisos ----------
function PestanaAvisos({ p, avisos, setAvisos, informe, linkDuenio }: { p: PropiedadFicha; avisos: AvisoPropiedad[]; setAvisos: (f: (a: AvisoPropiedad[]) => AvisoPropiedad[]) => void; informe: string; linkDuenio: string | null }) {
  const [editando, setEditando] = useState<{ portal: Portal; url: string; visitas: string; consultas: string; costo: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [ahora] = useState(() => Date.now());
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
    const fila = { propiedad_id: p.id, portal: editando.portal, url: url || null, visitas: Math.round(n(editando.visitas)), consultas: Math.round(n(editando.consultas)), contactos: 0, costo_mensual: n(editando.costo) || null, estado: "publicado", updated_at: new Date().toISOString() };
    const q = ya ? supabase2.from("propiedad_avisos").update(fila).eq("id", ya.id).select("*").single() : supabase2.from("propiedad_avisos").insert(fila).select("*").single();
    const { data, error } = await q;
    setGuardando(false);
    if (error) { toast(`No se pudo guardar: ${error.message}`, "error"); return; }
    setAvisos((lista) => (ya ? lista.map((a) => (a.id === ya.id ? (data as AvisoPropiedad) : a)) : [...lista, data as AvisoPropiedad]));
    setEditando(null);
    toast("Aviso guardado", "success");
  };
  const pausar = async (a: AvisoPropiedad) => {
    const estado = a.estado === "publicado" ? "pausado" : "publicado";
    const { error } = await supabase2.from("propiedad_avisos").update({ estado }).eq("id", a.id);
    if (error) { toast(`No se pudo cambiar: ${error.message}`, "error"); return; }
    setAvisos((lista) => lista.map((x) => (x.id === a.id ? { ...x, estado } : x)));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Caja titulo="Dónde está publicada" icono="marketing" extra={libres.length > 0 && <button type="button" className="im-btn" onClick={() => abrir(libres[0])}>Sumar aviso</button>}>
        {avisos.length ? (
          <ul className="space-y-2.5">
            {avisos.map((a) => {
              const diasPub = Math.max(1, Math.floor((ahora - Date.parse(a.publicado_at)) / 86_400_000));
              const alerta = a.estado === "publicado" ? alertaAviso({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos, dias: diasPub }) : null;
              return (
                <li key={a.id} className="rounded-lg border border-slate-100 dark:border-white/[0.08] p-3">
                  <div className="flex items-center gap-3">
                    <SelloPortal sitio={a.portal} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900 dark:text-white">{PORTAL_LABEL[a.portal]}{a.estado !== "publicado" && <Pill color="gris">Pausado</Pill>}</p>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{diasPub} días{a.costo_mensual ? ` · ${plata(Number(a.costo_mensual), "ARS")} por mes` : " · gratis"}</p>
                    </div>
                    <div className="hidden sm:grid grid-cols-3 gap-4 text-right">
                      <Metrica k="Vistas" v={miles.format(a.visitas)} /><Metrica k="Consultas" v={miles.format(a.consultas + a.contactos)} /><Metrica k="Cada 100" v={`${tasaConsulta({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos })}`} />
                    </div>
                  </div>
                  <div className="sm:hidden mt-2.5 grid grid-cols-3 gap-2 rounded-md bg-slate-50 dark:bg-white/[0.04] py-2 text-center">
                    <Metrica k="Vistas" v={miles.format(a.visitas)} /><Metrica k="Consultas" v={miles.format(a.consultas + a.contactos)} /><Metrica k="Cada 100" v={`${tasaConsulta({ visitas: a.visitas, preguntas: a.consultas, contactos: a.contactos })}`} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    {alerta ? <Pill color={alerta === "rinde_bien" ? "verde" : alerta === "sin_visitas" ? "ambar" : "rojo"}>{ALERTA_AVISO_LABEL[alerta]}</Pill> : <span className="text-[11.5px] text-slate-400">{a.estado === "publicado" ? "Se evalúa a los 7 días" : "No suma vistas mientras está pausado"}</span>}
                    <span className="flex gap-1.5">
                      {a.url && <a href={a.url} target="_blank" rel="noopener noreferrer" className="im-btn !py-1.5 !text-[12px]">Ver aviso</a>}
                      <button type="button" className="im-btn !py-1.5 !text-[12px]" onClick={() => abrir(a.portal)}>Actualizar números</button>
                      <button type="button" className="im-btn !py-1.5 !text-[12px]" onClick={() => void pausar(a)}>{a.estado === "publicado" ? "Pausar" : "Reactivar"}</button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <Vacio titulo="Todavía no está en ningún portal" texto="Sumá dónde la publicaste (Zonaprop, Argenprop, Mercado Libre, redes) para ver qué aviso trae más consultas." />}
        {editando && (
          <div className="mt-4 rounded-lg border border-[#E4E6EB] dark:border-white/10 bg-[#F8F9FB] dark:bg-white/[0.03] p-3 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">{PORTALES.map((x) => (
              <button key={x} type="button" onClick={() => setEditando({ ...editando, portal: x })} aria-pressed={editando.portal === x} className={`flex items-center gap-1.5 rounded-full pl-1 pr-3 py-1 text-[12px] font-semibold border ${editando.portal === x ? "border-slate-900 dark:border-white bg-white dark:bg-white/10 text-slate-900 dark:text-white" : "border-transparent text-slate-500"}`}><SelloPortal sitio={x} chico />{PORTAL_LABEL[x]}</button>
            ))}</div>
            <input className="im-input w-full" aria-label="Link del aviso" inputMode="url" placeholder="https://... (opcional)" value={editando.url} onChange={(e) => setEditando({ ...editando, url: e.target.value })} />
            <div className="grid grid-cols-3 gap-2">
              <input className="im-input" aria-label="Vistas" inputMode="numeric" placeholder="Vistas" value={editando.visitas} onChange={(e) => setEditando({ ...editando, visitas: e.target.value })} />
              <input className="im-input" aria-label="Consultas" inputMode="numeric" placeholder="Consultas" value={editando.consultas} onChange={(e) => setEditando({ ...editando, consultas: e.target.value })} />
              <input className="im-input" aria-label="Costo por mes en pesos" inputMode="numeric" placeholder="$ por mes" value={editando.costo} onChange={(e) => setEditando({ ...editando, costo: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2"><button type="button" className="im-btn" onClick={() => setEditando(null)}>Cancelar</button><button type="button" className="im-btn primary" onClick={() => void guardar()} disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button></div>
            <p className="text-[11.5px] text-slate-400">Los números los ves en el panel de cada portal. Cuando conectes tu cuenta, se cargan solos.</p>
          </div>
        )}
      </Caja>
      <Caja titulo="Informe para el dueño" icono="whatsapp">
        <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-slate-700 dark:text-slate-200 rounded-lg bg-[#E7F8EE] dark:bg-emerald-500/10 p-3">{informe}</pre>
        <div className="mt-3 flex gap-2">
          {linkDuenio ? <a href={linkDuenio} target="_blank" rel="noopener noreferrer" className="im-btn primary flex-1 justify-center">Mandar por WhatsApp</a> : <span className="text-[12.5px] text-slate-500">Cargá el WhatsApp del dueño en Editar para mandárselo con un toque.</span>}
          <button type="button" className="im-btn" onClick={() => { void navigator.clipboard?.writeText(informe); toast("Copiado", "success"); }}>Copiar</button>
        </div>
      </Caja>
    </div>
  );
}

function Metrica({ k, v }: { k: string; v: string }) {
  return <span><span className="block text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{v}</span><span className="block text-[10.5px] text-slate-400">{k}</span></span>;
}

// ---------- Historial ----------
function PestanaHistorial({ p, datos, gastos, avisos }: { p: PropiedadFicha; datos: DatosFicha; gastos: GastoPropiedad[]; avisos: AvisoPropiedad[] }) {
  const hoy = hoyISO();
  const puntos = puntosPrecio(datos.precios, p.moneda, p.precio, hoy);
  const res = resumenPrecios(datos.precios, p.moneda);
  const eventos: EventoPropiedad[] = lineaDeTiempo([
    { fecha: p.created_at, tipo: "alta", titulo: "Entró a la cartera", detalle: p.propietario_nombre ? `Dueño: ${p.propietario_nombre}` : null },
    ...datos.precios.filter((c) => c.precio_anterior != null).map((c) => ({ fecha: c.created_at, tipo: "precio" as const, titulo: `${Number(c.precio_nuevo) < Number(c.precio_anterior) ? "Bajó" : "Subió"} el precio a ${plata(Number(c.precio_nuevo), c.moneda)}`, detalle: `Antes: ${plata(Number(c.precio_anterior), c.moneda)}` })),
    ...avisos.map((a) => ({ fecha: a.publicado_at, tipo: "aviso" as const, titulo: `Publicada en ${PORTAL_LABEL[a.portal]}` })),
    ...datos.consultas.map((c) => ({ fecha: c.fecha, tipo: "consulta" as const, titulo: `Consulta de ${c.nombre} por ${CANAL_LABEL[c.canal] ?? c.canal}`, detalle: c.resumen?.split("\n")[0] ?? null, href: `/panel/${c.canal}?conversacion=${c.id}` })),
    ...datos.visitas.map((v) => ({ fecha: s(v.created_at) || `${s(v.fecha_visita)}T12:00:00`, tipo: "visita" as const, titulo: `Visita de ${s(v.nombre_cliente)}`, detalle: `${diaCorto(s(v.fecha_visita))} ${s(v.horario_visita).slice(0, 5)} · ${s(v.estado)}` })),
    ...datos.reservas.map((r) => ({ fecha: s(r.created_at) || s(r.fecha), tipo: "reserva" as const, titulo: `Reserva de ${s(r.cliente_nombre)}`, detalle: plata(Number(r.monto), s(r.moneda)) })),
    ...datos.operaciones.map((o) => ({ fecha: s(o.created_at) || s(o.fecha), tipo: "operacion" as const, titulo: `${s(o.tipo) === "venta" ? "Vendida" : "Alquilada"} a ${s(o.cliente_nombre)}` })),
    ...datos.presupuestos.map((x) => ({ fecha: s(x.created_at), tipo: "presupuesto" as const, titulo: `Presupuesto para ${s(x.cliente_nombre)}`, detalle: ESTADO_PRES[s(x.estado)] ?? null, href: `/panel/presupuestos?ver=${s(x.id)}` })),
    ...gastos.map((g) => ({ fecha: g.created_at ?? `${g.fecha}T12:00:00`, tipo: "gasto" as const, titulo: g.detalle, detalle: plata(Number(g.monto), g.moneda) })),
  ]);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Caja titulo="Historial de precio" icono="finanzas">
        <GraficoPrecio puntos={puntos} moneda={p.moneda} />
        <div className="mt-4 grid grid-cols-3 gap-2">
          <MiniDato k="Precio inicial" v={res.primerPrecio ? plata(res.primerPrecio, p.moneda) : "—"} />
          <MiniDato k="Veces que bajó" v={String(res.bajas)} />
          <MiniDato k="Bajó en total" v={res.bajado ? plata(res.bajado, p.moneda) : "—"} />
        </div>
      </Caja>
      <Caja titulo="Todo lo que pasó" icono="registro-cambios">
        {eventos.length ? (
          <ol className="relative space-y-3 before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200 dark:before:bg-white/10">
            {eventos.slice(0, 40).map((e, i) => {
              const cuerpo = (
                <>
                  <span className={`relative z-10 w-9 h-9 shrink-0 rounded-lg grid place-items-center ring-4 ring-white dark:ring-[#131316] ${FONDO_EVENTO[e.tipo]}`}><IconoPanel nombre={ICONO_EVENTO[e.tipo]} medida="sm" /></span>
                  <span className="min-w-0 pt-0.5"><span className="block text-[13px] font-semibold text-slate-800 dark:text-slate-100">{e.titulo}</span>{e.detalle && <span className="block text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2">{e.detalle}</span>}<span className="block text-[11px] text-slate-400">{fechaCorta(e.fecha)}</span></span>
                </>
              );
              return <li key={i}>{e.href ? <Link href={e.href} className="flex gap-3 hover:opacity-80">{cuerpo}</Link> : <div className="flex gap-3">{cuerpo}</div>}</li>;
            })}
          </ol>
        ) : <Vacio titulo="Sin movimientos" texto="Acá aparece todo lo que le pase: cambios de precio, avisos, consultas y visitas." />}
      </Caja>
    </div>
  );
}

function MiniDato({ k, v }: { k: string; v: string }) {
  return <div className="rounded-lg border border-slate-100 dark:border-white/[0.08] px-3 py-2 min-w-0"><p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{k}</p><p className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white truncate">{v}</p></div>;
}

/** Línea del precio en el tiempo (SVG propio: liviano y con los colores de la marca). */
function GraficoPrecio({ puntos, moneda }: { puntos: { fecha: string; precio: number }[]; moneda: Moneda }) {
  if (puntos.length < 2) return <p className="text-[13px] text-slate-500 dark:text-slate-400">Cargá el precio para ver su historial.</p>;
  const W = 520, H = 170, PX = 8, PY = 18;
  const precios = puntos.map((x) => x.precio);
  const min = Math.min(...precios), max = Math.max(...precios);
  const rango = max - min || max * 0.1 || 1;
  const x = (i: number) => PX + (i / (puntos.length - 1)) * (W - PX * 2);
  const y = (v: number) => PY + (1 - (v - (min - rango * 0.15)) / (rango * 1.3)) * (H - PY * 2);
  // Escalones: el precio queda igual hasta el próximo cambio.
  let d = `M ${x(0)} ${y(puntos[0].precio)}`;
  for (let i = 1; i < puntos.length; i++) d += ` H ${x(i)} V ${y(puntos[i].precio)}`;
  const area = `${d} V ${H} H ${x(0)} Z`;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[170px]" role="img" aria-label="Historial de precio">
        <defs><linearGradient id="g-precio" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--marca,#0145F2)" stopOpacity=".18" /><stop offset="100%" stopColor="var(--marca,#0145F2)" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={0} x2={W} y1={H * t} y2={H * t} stroke="currentColor" className="text-slate-100 dark:text-white/[0.06]" />)}
        <path d={area} fill="url(#g-precio)" />
        <path d={d} fill="none" stroke="var(--marca,#0145F2)" strokeWidth={2.5} strokeLinejoin="round" />
        {puntos.map((pt, i) => <circle key={i} cx={x(i)} cy={y(pt.precio)} r={i === puntos.length - 1 ? 5 : 3.5} fill="var(--marca,#0145F2)" stroke="white" strokeWidth={2} />)}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-slate-500 dark:text-slate-400"><span>{fechaCorta(puntos[0].fecha)} · {plata(puntos[0].precio, moneda)}</span><span className="font-semibold text-slate-800 dark:text-slate-100">Hoy · {plata(puntos[puntos.length - 1].precio, moneda)}</span></div>
    </div>
  );
}

// ---------- Interesados ----------
function PestanaInteresados({ p, datos }: { p: PropiedadFicha; datos: DatosFicha }) {
  const CALIF: Record<string, "rojo" | "ambar" | "azul"> = { caliente: "rojo", tibio: "ambar", frio: "azul" };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Caja titulo="Consultas por chat" icono="mensajes" extra={<span className="text-[12px] text-slate-500">{datos.consultas.length}</span>}>
        {datos.consultas.length ? (
          <ul className="space-y-2.5">{datos.consultas.map((c) => (
            <li key={`${c.canal}${c.id}`}><Link href={`/panel/${c.canal}?conversacion=${c.id}`} className="flex gap-3 rounded-lg p-2 -m-2 hover:bg-slate-50 dark:hover:bg-white/[0.03]">
              <span className="w-9 h-9 shrink-0 rounded-lg grid place-items-center bg-slate-50 dark:bg-white/[0.06]"><IconoPanel nombre={c.canal === "rodi" ? "rodi" : c.canal as NombreIconoPanel} medida="md" /></span>
              <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">{c.nombre}</span>{c.calificacion && CALIF[c.calificacion] && <Pill color={CALIF[c.calificacion]}>{c.calificacion}</Pill>}</span>
                <span className="block text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2">{c.resumen?.split("\n")[0]}</span></span>
            </Link></li>
          ))}</ul>
        ) : <Vacio titulo="Nadie la nombró en un chat" texto="Cuando el bot hable de esta propiedad con alguien, aparece acá." />}
      </Caja>
      <Caja titulo="Visitas" icono="visitas" extra={<span className="text-[12px] text-slate-500">{datos.visitas.length}</span>}>
        {datos.visitas.length ? (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] -my-2">{datos.visitas.map((v) => (
            <li key={s(v.id)} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">{s(v.nombre_cliente)}</span><span className="block text-[12px] text-slate-500 dark:text-slate-400">{diaCorto(s(v.fecha_visita))} · {s(v.horario_visita).slice(0, 5)} hs</span></span>
              <Pill color={s(v.estado) === "Asistió" ? "verde" : s(v.estado) === "Confirmada" ? "azul" : s(v.estado) === "Cancelada" ? "gris" : "ambar"}>{s(v.estado)}</Pill></li>
          ))}</ul>
        ) : <Vacio titulo="Sin visitas" texto="Las visitas que agende el bot o el equipo para esta propiedad aparecen acá." />}
      </Caja>
      <Caja titulo="Clientes que la buscan" icono="clientes" className="lg:col-span-2">
        <InteresadosPropiedad propiedad={p} />
        <p className="text-[12px] text-slate-500 dark:text-slate-400">Cruce automático con lo que busca cada lead (operación, zona, precio y ambientes).</p>
      </Caja>
      {(datos.reservas.length > 0 || datos.presupuestos.length > 0) && (
        <Caja titulo="Reservas y presupuestos" icono="senas" className="lg:col-span-2">
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] -my-2">
            {datos.reservas.map((r) => <li key={s(r.id)} className="flex items-center justify-between gap-3 py-2.5 text-[13px]"><span className="font-medium text-slate-800 dark:text-slate-100">Reserva · {s(r.cliente_nombre)}</span><span className="tabular-nums font-semibold">{plata(Number(r.monto), s(r.moneda))}</span></li>)}
            {datos.presupuestos.map((x) => <li key={s(x.id)}><Link href={`/panel/presupuestos?ver=${s(x.id)}`} className="flex items-center justify-between gap-3 py-2.5 text-[13px]"><span className="font-medium text-slate-800 dark:text-slate-100">Presupuesto · {s(x.cliente_nombre)}</span><Pill color={x.estado === "aceptado" ? "verde" : x.estado === "enviado" ? "azul" : "ambar"}>{ESTADO_PRES[s(x.estado)] ?? s(x.estado)}</Pill></Link></li>)}
          </ul>
        </Caja>
      )}
    </div>
  );
}
