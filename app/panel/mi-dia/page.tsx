import Link from "next/link";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { haceCuanto, hoyArgentina } from "@/lib/panel/inicio";
import { puedeVerFinanzas } from "@/lib/panel/permisosModulos";
import { COLUMNA_LEAD, claveDeEvento } from "@/lib/panel/dormidos";
import { armarMiDia, type PapelDia, type TareaDia, type VisitaDia } from "@/lib/panel/miDia";
import { filas, traerLeads, traerRecontactos } from "@/lib/panel/leadsServidor";
import { CAJA } from "@/components/inmo/PlataUI";
import { CANAL_TEXTO } from "@/lib/panel/dormidos";

export const metadata = { title: "Mi día | Inmobiliaria CRM" };

// Mi día del asesor (28/12/2026, traído de Pfaffen): lo que cada uno tiene que hacer hoy, en una pantalla. El dueño y el
// encargado pueden mirar el día de cualquiera del equipo (o de todos) con ?asesor=.
export default async function MiDiaPage({ searchParams }: { searchParams: Promise<{ asesor?: string }> }) {
  const { asesor } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const hoy = hoyArgentina();
  const [leads, recontactos, perfiles, visitas, tareas, papeles] = await Promise.all([
    traerLeads(supabase),
    traerRecontactos(supabase),
    filas<{ id: string; nombre: string | null; roles: string[] | null; activo: boolean | null }>(supabase.from("perfiles").select("id, nombre, roles, activo").limit(200), "perfiles"),
    filas<VisitaDia & { propiedad_codigo: string | null }>(supabase.from("visitas").select("id, vendedor_id, fecha_visita, horario_visita, estado, nombre_cliente, propiedad_codigo").eq("fecha_visita", hoy).limit(200), "visitas"),
    filas<Record<string, unknown>>(supabase.from("tareas_lead").select(`id, titulo, tipo, fecha_vencimiento, completada, ${Object.values(COLUMNA_LEAD).join(", ")}`).eq("completada", false).order("fecha_vencimiento").limit(500), "tareas"),
    filas<{ id: string; nombre: string; vence: string | null; estado: string; operaciones: { propiedad_descripcion: string | null; cliente_nombre: string; asesor_id: string | null } | null }>(
      supabase.from("operacion_papeles").select("id, nombre, vence, estado, operaciones ( propiedad_descripcion, cliente_nombre, asesor_id )").neq("estado", "listo").not("vence", "is", null).order("vence").limit(300), "papeles"),
  ]);
  const yo = perfiles.find((p) => p.id === user?.id);
  const veTodo = puedeVerFinanzas(yo?.roles ?? []);
  // El asesor ve solo lo suyo; el dueño elige (por defecto, su propio día; "todos" = el equipo entero).
  const elegido = veTodo ? (asesor === "todos" ? null : asesor || user?.id || null) : user?.id ?? null;
  const d = armarMiDia({
    visitas: visitas.map((v) => ({ ...v, propiedad: v.propiedad_codigo })),
    tareas: tareas.map((t) => ({ id: t.id as string, titulo: (t.titulo as string) ?? null, tipo: (t.tipo as string) ?? null, fecha_vencimiento: t.fecha_vencimiento as string, completada: t.completada as boolean, lead_clave: claveDeEvento(t) })) as TareaDia[],
    leads,
    papeles: papeles.map((p) => ({ id: p.id, nombre: p.nombre, vence: p.vence, estado: p.estado, operacion: p.operaciones?.propiedad_descripcion || p.operaciones?.cliente_nombre || "Operación", asesor_id: p.operaciones?.asesor_id ?? null })) as PapelDia[],
    recontactos,
  }, elegido, hoy);
  const leadDe = (clave: string | null) => (clave ? leads.find((l) => `${l.canal}:${l.id}` === clave) : undefined);
  const nombreElegido = elegido ? (perfiles.find((p) => p.id === elegido)?.nombre || "Asesor") : "Todo el equipo";
  const fecha = new Date(`${hoy}T12:00:00Z`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const equipo = perfiles.filter((p) => p.activo !== false && (p.roles ?? []).length > 0);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-4 md:px-8 md:py-6 space-y-5">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[12.5px] font-medium text-slate-500 first-letter:uppercase">{fecha}</p>
          <h1 className="inmo-display mt-1 text-[26px] md:text-[32px] leading-tight text-slate-900 dark:text-white">{elegido === user?.id ? "Mi día" : `El día de ${nombreElegido.split(" ")[0]}`}</h1>
          <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">{d.total === 0 ? "Nada pendiente para hoy. Buen momento para buscar propiedades nuevas." : `${d.total} ${d.total === 1 ? "cosa" : "cosas"} para hoy, en orden.`}</p>
        </div>
        {veTodo && (
          <nav className="flex gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="Elegir asesor">
            {[{ id: user?.id ?? "", nombre: "Yo" }, ...equipo.filter((p) => p.id !== user?.id).map((p) => ({ id: p.id, nombre: (p.nombre || "Sin nombre").split(" ")[0] })), { id: "todos", nombre: "Todos" }].map((p) => {
              const activo = (p.id === "todos" && elegido === null) || p.id === elegido;
              return <Link key={p.id} href={`/panel/mi-dia?asesor=${p.id}`} aria-current={activo ? "page" : undefined}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition active:scale-95 ${activo ? "bg-[#15231F] text-[#F5F1EA] dark:bg-[#F5F1EA] dark:text-[#15231F]" : "bg-white text-slate-600 border border-[#EDE7DD] dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300"}`}>{p.nombre}</Link>;
            })}
          </nav>
        )}
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Resumen del día">
        <Numero titulo="Visitas hoy" valor={d.visitas.length} />
        <Numero titulo="Tareas" valor={d.tareas.length} alerta={d.tareas.some((t) => t.vencida)} />
        <Numero titulo="Sin responder" valor={d.sinResponder.length} alerta={d.sinResponder.length > 0} />
        <Numero titulo="Para recontactar" valor={d.recontactar.length} />
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <Bloque titulo="Visitas de hoy" href="/panel/visitas" ver="Agenda">
            {d.visitas.length === 0 ? <Nada texto="Sin visitas para hoy." /> : (
              <ol className="relative ml-2 border-l border-[#E8E1D5] dark:border-white/10">
                {d.visitas.map((v) => (
                  <li key={v.id} className="relative pl-5 pb-4 last:pb-1">
                    <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--marca)] ring-4 ring-white dark:ring-[#18211D]" />
                    <p className="inmo-cifra text-[15px] text-slate-900 dark:text-white">{(v.horario_visita || "--:--").slice(0, 5)}</p>
                    <p className="text-[14px] font-medium text-slate-800 dark:text-slate-100">{v.nombre_cliente}</p>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{v.propiedad ? `Propiedad ${v.propiedad}` : "Propiedad a definir"} · {v.estado}</p>
                  </li>
                ))}
              </ol>
            )}
          </Bloque>
          <Bloque titulo="Charlas que esperan respuesta" href="/panel/leads" ver="Leads">
            {d.sinResponder.length === 0 ? <Nada texto="Todas las charlas respondidas." /> : (
              <Lista>{d.sinResponder.slice(0, 8).map((l) => (
                <Fila key={`${l.canal}:${l.id}`} href={`/panel/leads?lead=${l.id}&origen=${l.canal}`} titulo={l.nombre} detalle={`${CANAL_TEXTO[l.canal]} · ${haceCuanto(l.last_message_at)}`}
                  derecha={<span className="rounded-full bg-[var(--marca)] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">{(l as { unread_count?: number }).unread_count}</span>} />
              ))}</Lista>
            )}
          </Bloque>
        </div>
        <div className="space-y-5">
          <Bloque titulo="Tareas" href="/panel/leads" ver="Ver leads">
            {d.tareas.length === 0 ? <Nada texto="Sin tareas para hoy." /> : (
              <Lista>{d.tareas.slice(0, 8).map((t) => {
                const l = leadDe(t.lead_clave);
                return <Fila key={t.id} href={l ? `/panel/leads?lead=${l.id}&origen=${l.canal}` : "/panel/leads"} titulo={t.titulo || t.tipo || "Tarea"} detalle={l?.nombre ?? null}
                  derecha={<span className={`text-[12px] font-semibold ${t.vencida ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`}>{t.vencida ? "Atrasada" : new Date(t.fecha_vencimiento).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })}</span>} />;
              })}</Lista>
            )}
          </Bloque>
          <Bloque titulo="Volver a escribir" href="/panel/recontactos" ver="Recontactos">
            {d.recontactar.length === 0 ? <Nada texto="Nadie dormido en tu cartera." /> : (
              <Lista>{d.recontactar.map((l) => <Fila key={`${l.canal}:${l.id}`} href={`/panel/leads?lead=${l.id}&origen=${l.canal}`} titulo={l.nombre} detalle={`${CANAL_TEXTO[l.canal]} · ${l.dias} días sin hablar`} />)}</Lista>
            )}
          </Bloque>
          {d.papeles.length > 0 && (
            <Bloque titulo="Papeles que vencen" href="/panel/papeles" ver="Papeles">
              <Lista>{d.papeles.slice(0, 6).map((p) => (
                <Fila key={p.id} href="/panel/papeles" titulo={p.nombre} detalle={p.operacion}
                  derecha={<span className={`text-[12px] font-semibold ${p.vencido ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`}>{p.vencido ? "Vencido" : new Date(`${p.vence}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" })}</span>} />
              ))}</Lista>
            </Bloque>
          )}
        </div>
      </div>
    </div>
  );
}

function Numero({ titulo, valor, alerta = false }: { titulo: string; valor: number; alerta?: boolean }) {
  return (
    <div className={`${CAJA} p-4`}>
      <p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">{titulo}</p>
      <p className={`inmo-cifra mt-1.5 text-[28px] leading-none ${alerta && valor > 0 ? "text-[#B4532A] dark:text-[#E9A27F]" : "text-slate-900 dark:text-white"}`}>{valor}</p>
    </div>
  );
}

function Bloque({ titulo, href, ver, children }: { titulo: string; href: string; ver: string; children: ReactNode }) {
  return (
    <section className={`${CAJA} p-4 md:p-5`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="inmo-display text-[17px] text-slate-900 dark:text-white">{titulo}</h2>
        <Link href={href} className="text-[12.5px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">{ver}</Link>
      </div>
      {children}
    </section>
  );
}

const Lista = ({ children }: { children: ReactNode }) => <ul className="-my-1 divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">{children}</ul>;
const Nada = ({ texto }: { texto: string }) => <p className="py-3 text-[13px] text-slate-500 dark:text-slate-400">{texto}</p>;

function Fila({ href, titulo, detalle, derecha }: { href: string; titulo: string; detalle: string | null; derecha?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 py-2.5 rounded-lg transition active:scale-[0.99] hover:bg-[#FAF8F4] dark:hover:bg-white/[0.03] -mx-2 px-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium text-slate-900 dark:text-white">{titulo}</p>
          {detalle && <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{detalle}</p>}
        </div>
        {derecha}
      </Link>
    </li>
  );
}
