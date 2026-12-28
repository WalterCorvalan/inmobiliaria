import Link from "next/link";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import { puedeVerFinanzas } from "@/lib/panel/permisosModulos";
import { filas, traerLeads } from "@/lib/panel/leadsServidor";
import { montoTexto } from "@/lib/finanzas/finanzas";
import { resumenOperaciones, type OperacionCerrada } from "@/lib/finanzas/operaciones";
import { canalesDeOperaciones, contarEnRango, contarPor, enRango, PERIODOS, porMesContado, rangoPeriodo, rankingEquipo, variacion, type Periodo } from "@/lib/reportes/reportes";
import { CAJA, Vacio } from "@/components/inmo/PlataUI";
import { Iniciales } from "@/components/inmo/Comun";
import { CANAL_TEXTO } from "@/lib/panel/dormidos";
import type { CanalLead } from "@/lib/panel/inicio";

export const metadata = { title: "Reportes | Inmobiliaria CRM" };

const textoCanal = (c: string) => CANAL_TEXTO[c as CanalLead] ?? "Sin dato";

// Reportes (28/12/2026, traído de Pfaffen): cómo viene el período contra el anterior, de qué canal llegan los leads y las
// operaciones, el ranking del equipo y los últimos 6 meses. Lo ven el dueño y el encargado.
export default async function ReportesPage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const { periodo: pedido } = await searchParams;
  const periodo: Periodo = PERIODOS.some((p) => p.id === pedido) ? (pedido as Periodo) : "mes";
  const hoy = hoyArgentina();
  const { actual, anterior } = rangoPeriodo(periodo, hoy);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const perfiles = await filas<{ id: string; nombre: string | null; roles: string[] | null; activo: boolean | null }>(supabase.from("perfiles").select("id, nombre, roles, activo").limit(200), "perfiles");
  if (!puedeVerFinanzas(perfiles.find((p) => p.id === user?.id)?.roles ?? [])) {
    return <div className="mx-auto max-w-[720px] px-4 py-10"><section className={CAJA}><Vacio titulo="Reportes del equipo" texto="Esta pantalla la ven el dueño y el encargado. Tus números están en Mi día y en Comisiones." /></section></div>;
  }
  const [leadsTodos, visitas, ops] = await Promise.all([
    traerLeads(supabase),
    filas<{ vendedor_id: string | null; fecha_visita: string; estado: string }>(supabase.from("visitas").select("vendedor_id, fecha_visita, estado").gte("fecha_visita", anterior.desde).limit(5000), "visitas"),
    filas<OperacionCerrada>(supabase.from("operaciones").select("*").order("fecha", { ascending: false }).limit(3000), "operaciones"),
  ]);
  const leads = leadsTodos.filter((l) => !l.es_basura);
  const hechas = visitas.filter((v) => v.estado !== "Cancelada");

  const n = {
    leads: [contarEnRango(leads.map((l) => l.created_at), actual), contarEnRango(leads.map((l) => l.created_at), anterior)],
    visitas: [contarEnRango(hechas.map((v) => v.fecha_visita), actual), contarEnRango(hechas.map((v) => v.fecha_visita), anterior)],
    ops: [contarEnRango(ops.map((o) => o.fecha), actual), contarEnRango(ops.map((o) => o.fecha), anterior)],
  };
  const conversion = (o: number, l: number) => (l ? Math.round((o / l) * 1000) / 10 : 0);
  const res = resumenOperaciones(ops, actual.desde, actual.hasta);
  const resAnt = resumenOperaciones(ops, anterior.desde, anterior.hasta);
  const leadsPeriodo = leads.filter((l) => enRango(l.created_at, actual));
  const porCanal = contarPor(leadsPeriodo, (l) => l.canal);
  const opsPeriodo = ops.filter((o) => enRango(o.fecha, actual));
  const canalOps = canalesDeOperaciones(opsPeriodo, leads);
  const equipo = perfiles.filter((p) => (p.roles ?? []).length > 0).map((p) => ({ id: p.id, nombre: p.nombre || "Sin nombre" }));
  const ranking = rankingEquipo(equipo, { leads, visitas, operaciones: ops }, actual);
  const meses = porMesContado(leads.map((l) => l.created_at), hoy, 6);
  const mesesOps = porMesContado(ops.map((o) => o.fecha), hoy, 6);
  const maxMes = Math.max(1, ...meses.map((m) => m.n));
  const etiquetaAnterior = periodo === "anio" ? "el año pasado" : periodo === "trimestre" ? "los 3 meses anteriores" : periodo === "mes" ? "los mismos días del mes pasado" : "el mes anterior";

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 py-4 md:px-8 md:py-6 space-y-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="inmo-display text-[24px] md:text-[30px] leading-tight text-slate-900 dark:text-white">Reportes</h1>
          <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">Comparado con {etiquetaAnterior}.</p>
        </div>
        <nav className="flex gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="Período">
          {PERIODOS.map((p) => (
            <Link key={p.id} href={`/panel/reportes?periodo=${p.id}`} aria-current={p.id === periodo ? "page" : undefined}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition active:scale-95 ${p.id === periodo ? "bg-[#15231F] text-[#F5F1EA] dark:bg-[#F5F1EA] dark:text-[#15231F]" : "bg-white text-slate-600 border border-[#EDE7DD] dark:bg-white/[0.04] dark:border-white/[0.08] dark:text-slate-300"}`}>{p.texto}</Link>
          ))}
        </nav>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Números del período">
        <Kpi titulo="Leads nuevos" valor={String(n.leads[0])} cambio={variacion(n.leads[0], n.leads[1])} />
        <Kpi titulo="Visitas" valor={String(n.visitas[0])} cambio={variacion(n.visitas[0], n.visitas[1])} />
        <Kpi titulo="Operaciones" valor={String(n.ops[0])} cambio={variacion(n.ops[0], n.ops[1])} detalle={`${res.ventas} ventas · ${res.alquileres} alquileres`} />
        <Kpi titulo="De lead a operación" valor={`${conversion(n.ops[0], n.leads[0]).toLocaleString("es-AR")}%`} cambio={null} detalle={`Antes ${conversion(n.ops[1], n.leads[1]).toLocaleString("es-AR")}%`} />
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <Caja titulo="Honorarios">
          <div className="space-y-4">
            {(["USD", "ARS"] as const).map((m) => (
              <div key={m}>
                <p className="text-[12.5px] text-slate-500">{m === "USD" ? "En dólares" : "En pesos"}</p>
                <p className="inmo-cifra mt-1 text-[26px] leading-none text-slate-900 dark:text-white">{montoTexto(res.honorarios[m], m)}</p>
                <p className="mt-1 text-[12px] text-slate-500">Antes {montoTexto(resAnt.honorarios[m], m)} · quedan {montoTexto(res.paraLaInmobiliaria[m], m)} para la inmobiliaria</p>
              </div>
            ))}
          </div>
        </Caja>
        <Caja titulo="De dónde vienen los leads">
          {porCanal.length === 0 ? <Nada /> : <Barras filas={porCanal.map((c) => ({ texto: textoCanal(c.clave), n: c.n }))} />}
        </Caja>
        <Caja titulo="De dónde vienen las operaciones">
          {canalOps.length === 0 ? <Nada texto="Sin operaciones en el período." /> : <Barras filas={canalOps.map((c) => ({ texto: textoCanal(c.clave), n: c.n }))} oscuro />}
          {canalOps.some((c) => c.clave === "sin_dato") && <p className="mt-3 text-[11.5px] text-slate-500">“Sin dato”: el cliente no aparece en ningún lead con el mismo teléfono o nombre.</p>}
        </Caja>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Caja titulo="Ranking del equipo">
          {ranking.length === 0 ? <Nada texto="Nadie del equipo tuvo movimiento en el período." /> : (
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[440px] text-[13.5px]">
                <thead><tr className="text-left text-[11.5px] font-medium text-slate-500"><th className="px-1 pb-2 font-medium">Asesor</th><th className="px-1 pb-2 text-right font-medium">Leads</th><th className="px-1 pb-2 text-right font-medium">Visitas</th><th className="px-1 pb-2 text-right font-medium">Operaciones</th><th className="px-1 pb-2 text-right font-medium">Conversión</th></tr></thead>
                <tbody className="divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">
                  {ranking.map((f, i) => (
                    <tr key={f.id}>
                      <td className="px-1 py-2.5"><span className="flex items-center gap-2.5"><span className="w-4 text-[12px] text-slate-400 tabular-nums">{i + 1}</span><Iniciales nombre={f.nombre} className="w-7 h-7 text-[11px]" /><span className="font-medium text-slate-900 dark:text-white">{f.nombre}</span></span></td>
                      <td className="px-1 text-right tabular-nums text-slate-600 dark:text-slate-300">{f.leads}</td>
                      <td className="px-1 text-right tabular-nums text-slate-600 dark:text-slate-300">{f.visitas}</td>
                      <td className="px-1 text-right tabular-nums font-semibold text-slate-900 dark:text-white">{f.operaciones}</td>
                      <td className="px-1 text-right tabular-nums text-slate-600 dark:text-slate-300">{f.conversion === null ? "-" : `${f.conversion}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Caja>
        <Caja titulo="Últimos 6 meses">
          <div className="flex items-end gap-2 h-[170px]" role="img" aria-label={`Leads por mes: ${meses.map((m) => `${m.etiqueta} ${m.n}`).join(", ")}`}>
            {meses.map((m, i) => (
              <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[11px] text-slate-500 tabular-nums">{m.n}</span>
                <div className={`w-full max-w-[38px] rounded-t-[8px] ${i === meses.length - 1 ? "bg-[var(--marca)]" : "bg-[#E8E1D5] dark:bg-white/10"}`} style={{ height: `${Math.max(4, (m.n / maxMes) * 120)}px` }} />
                <span className="text-[11.5px] text-slate-500">{m.etiqueta}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-slate-500">Leads nuevos por mes. Operaciones: {mesesOps.map((m) => m.n).join(" · ")}.</p>
        </Caja>
      </div>
    </div>
  );
}

function Kpi({ titulo, valor, cambio, detalle }: { titulo: string; valor: string; cambio: number | null; detalle?: string }) {
  return (
    <div className={`${CAJA} p-4 md:p-5`}>
      <p className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">{titulo}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="inmo-cifra text-[26px] md:text-[30px] leading-none text-slate-900 dark:text-white">{valor}</p>
        {cambio !== null && <span className={`text-[12px] font-semibold tabular-nums ${cambio >= 0 ? "text-[#1F6B57] dark:text-emerald-300" : "text-[#B4532A] dark:text-[#E9A27F]"}`}>{cambio >= 0 ? "+" : ""}{cambio}%</span>}
      </div>
      {detalle && <p className="mt-1.5 truncate text-[12px] text-slate-500 dark:text-slate-400">{detalle}</p>}
    </div>
  );
}

function Caja({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className={`${CAJA} p-4 md:p-5`}><h2 className="inmo-display mb-4 text-[17px] text-slate-900 dark:text-white">{titulo}</h2>{children}</section>;
}
const Nada = ({ texto = "Sin leads en el período." }: { texto?: string }) => <p className="text-[13px] text-slate-500">{texto}</p>;

function Barras({ filas, oscuro = false }: { filas: { texto: string; n: number }[]; oscuro?: boolean }) {
  const total = filas.reduce((a, b) => a + b.n, 0) || 1;
  return (
    <ul className="space-y-3">
      {filas.map((f) => (
        <li key={f.texto}>
          <div className="flex items-baseline justify-between text-[13px]"><span className="text-slate-700 dark:text-slate-200">{f.texto}</span><span className="tabular-nums text-slate-500">{f.n} · {Math.round((f.n / total) * 100)}%</span></div>
          <div className="mt-1.5 h-2 rounded-full bg-[#F0EBE2] dark:bg-white/[0.06]"><div className={`h-full rounded-full ${oscuro ? "bg-[#A87B2F]" : "bg-[var(--marca)]"}`} style={{ width: `${(f.n / total) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
