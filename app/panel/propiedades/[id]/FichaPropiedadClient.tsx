"use client";

// Ficha completa de la propiedad (13/12/2026). Arriba: fotos, precio y lo que se hace con ella (editar, presupuesto, reservar,
// compartir). Al costado: valor de mercado, clientes que la buscan, visitas y presupuestos. Abajo: el aviso para copiar.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import FotoPropiedad from "@/components/inmo/FotoPropiedad";
import IconoPanel from "@/components/panel/IconoPanel";
import { Pill, Tarjeta } from "@/components/inmo/PlataUI";
import ValorMercado from "@/components/panel/mercado/ValorMercado";
import AvisoPropiedad from "@/components/panel/AvisoPropiedad";
import CopiarTexto from "@/components/panel/CopiarTexto";
import InteresadosPropiedad from "@/components/panel/busqueda/InteresadosPropiedad";
import PropiedadModal from "../PropiedadModal";
import { AvisosPortales, HistorialPrecio, HonorariosYGastos, InformeDuenio, type DatosExtras, type PropiedadExtras } from "@/components/panel/ficha/ExtrasFicha";
import { armarAviso } from "@/lib/marketing/marketing";
import { valorDeMercado, type ParaComparar } from "@/lib/mercado/valorMercado";
import {
  ESTADO_LABEL, OPERACION_LABEL, TIPO_LABEL, etiquetasFicha, fotosOrdenadas, formatearPrecio, ubicacion, type Propiedad,
} from "@/lib/propiedades/propiedades";
import { ESTADO_PRESUPUESTO_LABEL, type EstadoPresupuesto } from "@/lib/presupuestos/presupuesto";

export interface VisitaFicha { id: string; nombre_cliente: string; telefono_cliente: string | null; fecha_visita: string; horario_visita: string; estado: string }
export interface PresupuestoFicha { id: string; cliente_nombre: string; total: number | null; moneda: string; estado: EstadoPresupuesto; created_at: string }
interface Opcion { id: string; nombre: string }

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const COLOR_ESTADO: Record<string, "verde" | "ambar" | "azul" | "gris" | "rojo"> = { disponible: "verde", reservada: "ambar", vendida: "azul", alquilada: "azul", pausada: "gris" };
const fechaCorta = (f: string) => new Date(`${f.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(/\./g, "");

export default function FichaPropiedadClient({ inicial, cartera, extras, visitas, presupuestos, sucursales, asesores, miId, empresa }: {
  inicial: Propiedad; cartera: ParaComparar[]; extras: DatosExtras; visitas: VisitaFicha[]; presupuestos: PresupuestoFicha[]; sucursales: Opcion[]; asesores: Opcion[]; miId: string; empresa: string | null;
}) {
  const router = useRouter();
  const [p, setP] = useState<PropiedadExtras>(inicial);
  const [gastos, setGastos] = useState(extras.gastos);
  const [avisos, setAvisos] = useState(extras.avisos);
  const proxima = visitas.filter((v) => v.estado !== "Cancelada" && v.fecha_visita >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.fecha_visita.localeCompare(b.fecha_visita))[0];
  const [editar, setEditar] = useState(false);
  const fotos = fotosOrdenadas(p);
  const [foto, setFoto] = useState(0);
  const valor = useMemo(() => valorDeMercado(p, cartera), [p, cartera]);
  const { monto, sufijo } = formatearPrecio(p);
  const etiquetas = etiquetasFicha(p);
  const asesor = asesores.find((a) => a.id === p.asesor_id)?.nombre ?? "Sin asesor";
  const oficina = sucursales.find((s) => s.id === p.sucursal_id)?.nombre ?? null;
  const aviso = armarAviso(p, { nombre: empresa });
  const datos: [string, string | null][] = [
    ["Tipo", TIPO_LABEL[p.tipo]],
    ["Ambientes", p.ambientes ? String(p.ambientes) : null],
    ["Dormitorios", p.dormitorios ? String(p.dormitorios) : null],
    ["Baños", p.banos ? String(p.banos) : null],
    ["Cocheras", p.cocheras ? String(p.cocheras) : null],
    ["m² cubiertos", p.superficie_cubierta ? miles.format(Number(p.superficie_cubierta)) : null],
    ["m² totales", p.superficie_total ? miles.format(Number(p.superficie_total)) : null],
    ["m² descubiertos", p.superficie_descubierta ? miles.format(Number(p.superficie_descubierta)) : null],
    ["Expensas", p.expensas ? `$ ${miles.format(Number(p.expensas))}` : null],
    ["Antigüedad", typeof p.antiguedad === "number" ? (p.antiguedad === 0 ? "A estrenar" : `${p.antiguedad} años`) : null],
  ];
  const visibles = datos.filter(([, v]) => v);
  const linkPresupuesto = `/panel/presupuestos?nuevo=1&propiedad=${p.id}`;

  return (
    <div className="im-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/panel/propiedades" className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"><ChevronLeft size={16} />Propiedades</Link>
        <div className="im-actions">
          <CopiarTexto texto={aviso.whatsapp} etiqueta="Copiar para WhatsApp" />
          {p.link_aviso && <a href={p.link_aviso} target="_blank" rel="noopener noreferrer" className="im-btn" style={{ height: 30, fontSize: 12.5 }}>Ver aviso publicado</a>}
          <Link href={linkPresupuesto} className="im-btn" style={{ height: 30, fontSize: 12.5 }}><IconoPanel src="/icons/panel/cotizaciones.png" alt="" className="w-3.5 h-3.5" />Presupuesto</Link>
          <button type="button" className="im-btn primary" style={{ height: 30, fontSize: 12.5 }} onClick={() => setEditar(true)}>Editar</button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-4 min-w-0">
          <section className="overflow-hidden rounded-xl bg-white border border-[#E7E9EE] shadow-[0_1px_2px_rgba(16,24,40,0.04)] dark:bg-[#131316] dark:border-white/[0.08]">
            <div className="relative [&_.im-photo]:rounded-none [&_.im-photo]:aspect-[16/10]">
              {fotos.length ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotos[Math.min(foto, fotos.length - 1)].url} alt={p.titulo} className="block aspect-[16/10] w-full object-cover" />
              ) : <FotoPropiedad propiedad={p} />}
              <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-800 shadow-sm">{OPERACION_LABEL[p.operacion]}</span>
              {fotos.length > 1 && <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-[11.5px] font-semibold text-white">{Math.min(foto, fotos.length - 1) + 1} / {fotos.length}</span>}
            </div>
            {fotos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-2.5 [scrollbar-width:thin]">
                {fotos.map((f, i) => (
                  <button key={f.id ?? f.url} type="button" onClick={() => setFoto(i)} aria-label={`Ver foto ${i + 1}`} aria-pressed={i === foto} className={`h-14 w-20 shrink-0 overflow-hidden rounded-md border-2 ${i === foto ? "border-[var(--im-brand,#2563eb)]" : "border-transparent opacity-80 hover:opacity-100"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            <div className="px-4 pb-4 pt-3 md:px-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-[20px] font-bold leading-tight text-slate-900 dark:text-white">{p.titulo}</h1>
                  <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">{[ubicacion(p) || null, p.codigo ? `Código ${p.codigo}` : null].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="text-right">
                  <p className="text-[22px] font-bold tabular-nums text-slate-900 dark:text-white">{monto}<span className="text-[14px] font-medium text-slate-500">{sufijo}</span></p>
                  <Pill color={COLOR_ESTADO[p.estado] ?? "gris"}>{ESTADO_LABEL[p.estado]}</Pill>
                </div>
              </div>
              {visibles.length > 0 && (
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3 md:grid-cols-5">
                  {visibles.map(([k, v]) => (
                    <div key={k} className="min-w-0 rounded-lg bg-slate-50 px-3 py-2 dark:bg-white/[0.04]">
                      <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{k}</dt>
                      <dd className="text-[14px] font-semibold tabular-nums text-slate-900 dark:text-white">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {etiquetas.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">{etiquetas.map((e) => <span key={e} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[12px] font-medium text-slate-700 dark:border-white/[0.12] dark:text-slate-200">{e}</span>)}</div>
              )}
              {p.descripcion && <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">{p.descripcion}</p>}
              <p className="mt-3 text-[12px] text-slate-500 dark:text-slate-400">Asesor: {asesor}{oficina ? ` · ${oficina}` : ""}</p>
            </div>
          </section>

          <HonorariosYGastos p={p} setP={setP} gastos={gastos} setGastos={setGastos} miId={miId} falta={extras.falta} />
          <HistorialPrecio p={p} precios={extras.precios} />

          <Tarjeta titulo="Aviso para publicar" icono="/icons/panel/marketing.png">
            <div className="px-4 py-4 md:px-5"><AvisoPropiedad propiedad={p} empresa={empresa} /></div>
          </Tarjeta>
        </div>

        <div className="space-y-4 min-w-0">
          <ValorMercado valor={valor} moneda={p.moneda} precio={p.precio} onAbrir={(id) => router.push(`/panel/propiedades/${id}`)} />

          <AvisosPortales p={p} avisos={avisos} setAvisos={setAvisos} falta={extras.falta} />
          <InformeDuenio p={p} setP={setP} avisos={avisos} visitas={visitas.filter((v) => v.estado !== "Cancelada").length} empresa={empresa} falta={extras.falta}
            proximaVisita={proxima ? `${fechaCorta(proxima.fecha_visita)} a las ${proxima.horario_visita?.slice(0, 5)}` : null} />

          <div className="[&>.im-field]:bg-white [&>.im-field]:dark:bg-[#131316] [&>.im-field]:rounded-xl"><InteresadosPropiedad propiedad={p} /></div>

          <Tarjeta titulo="Visitas" icono="/icons/panel/calendario.png" href="/panel/visitas" verTodo="Agenda">
            {visitas.length === 0 ? (
              <p className="px-4 py-4 md:px-5 text-[13px] text-slate-500 dark:text-slate-400">Todavía nadie pidió verla. Cuando el bot o un asesor agende una visita, aparece acá.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {visitas.slice(0, 6).map((v) => (
                  <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 md:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-slate-900 dark:text-white">{v.nombre_cliente}</span>
                      <span className="block text-[12px] text-slate-500 dark:text-slate-400">{fechaCorta(v.fecha_visita)} · {v.horario_visita?.slice(0, 5)}</span>
                    </span>
                    <Pill color={v.estado === "Confirmada" ? "verde" : v.estado === "Asistió" ? "azul" : v.estado === "Cancelada" ? "gris" : "ambar"}>{v.estado}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>

          <Tarjeta titulo="Presupuestos" icono="/icons/panel/cotizaciones.png" extra={<Link href={linkPresupuesto} className="text-[12.5px] font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200">+ Nuevo</Link>}>
            {presupuestos.length === 0 ? (
              <p className="px-4 py-4 md:px-5 text-[13px] text-slate-500 dark:text-slate-400">Armá cuánto necesita el cliente en total (precio, honorarios, escribano y sellos) y mandáselo por WhatsApp.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {presupuestos.map((x) => (
                  <li key={x.id}>
                    <Link href={`/panel/presupuestos?abrir=${x.id}`} className="flex items-center gap-3 px-4 py-2.5 md:px-5 hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-900 dark:text-white">{x.cliente_nombre}</span>
                      {x.total ? <span className="text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">{x.moneda === "USD" ? "USD" : "$"} {miles.format(Number(x.total))}</span> : null}
                      <Pill color={x.estado === "aceptado" ? "verde" : x.estado === "enviado" ? "azul" : x.estado === "rechazado" ? "gris" : "ambar"}>{ESTADO_PRESUPUESTO_LABEL[x.estado]}</Pill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      </div>

      {editar && (
        <PropiedadModal propiedad={p} sucursales={sucursales} asesores={asesores} miId={miId} onClose={() => setEditar(false)}
          onGuardada={(n) => { setP(n); setEditar(false); setFoto(0); router.refresh(); }} />
      )}
    </div>
  );
}
