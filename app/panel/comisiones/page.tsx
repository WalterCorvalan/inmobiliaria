import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { hoyArgentina } from "@/lib/panel/inicio";
import { puedeVerFinanzas } from "@/lib/panel/permisosModulos";
import { filas } from "@/lib/panel/leadsServidor";
import { montoTexto, rangoDelMes, type MonedaFin } from "@/lib/finanzas/finanzas";
import { repartoHonorarios, type OperacionCerrada } from "@/lib/finanzas/operaciones";
import { comisionesPorAsesor, totalComisiones } from "@/lib/finanzas/comisiones";
import { CAJA, Cifra, Vacio } from "@/components/inmo/PlataUI";
import { Iniciales } from "@/components/inmo/Comun";

export const metadata = { title: "Comisiones | Inmobiliaria CRM" };

const MES_LARGO = (mes: string) => new Date(`${mes}-15T12:00:00Z`).toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });
function moverMes(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}
/** "USD 900 · $ 180.000" sin sumar monedas (o "-" si no hay nada). */
function ambas(t: Record<MonedaFin, number>): string {
  const partes = (["USD", "ARS"] as const).filter((m) => t[m] > 0).map((m) => montoTexto(t[m], m));
  return partes.length ? partes.join(" · ") : "-";
}

// Comisiones de los asesores (28/12/2026, traído de Pfaffen): cuánto le toca a cada uno por las operaciones del mes. Sale
// de Operaciones (honorarios y parte del asesor), así que no hay nada que cargar acá. El asesor ve solo lo suyo.
export default async function ComisionesPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes: mesPedido } = await searchParams;
  const hoy = hoyArgentina();
  const mes = /^\d{4}-\d{2}$/.test(mesPedido ?? "") ? (mesPedido as string) : hoy.slice(0, 7);
  const { desde, hasta } = rangoDelMes(`${mes}-01`);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [ops, perfiles] = await Promise.all([
    filas<OperacionCerrada>(supabase.from("operaciones").select("*").gte("fecha", desde).lte("fecha", hasta).order("fecha", { ascending: false }).limit(1000), "operaciones"),
    filas<{ id: string; nombre: string | null; roles: string[] | null }>(supabase.from("perfiles").select("id, nombre, roles").limit(200), "perfiles"),
  ]);
  const yo = perfiles.find((p) => p.id === user?.id);
  const veTodo = puedeVerFinanzas(yo?.roles ?? []);
  const lista = comisionesPorAsesor(veTodo ? ops : ops.filter((o) => o.asesor_id === user?.id), desde, hasta);
  const total = totalComisiones(lista);
  const honorarios = lista.reduce((t, a) => ({ USD: t.USD + a.honorarios.USD, ARS: t.ARS + a.honorarios.ARS }), { USD: 0, ARS: 0 });
  const cantidad = lista.reduce((n, a) => n + a.operaciones.length, 0);
  const nombreDe = (id: string | null) => (id ? perfiles.find((p) => p.id === id)?.nombre || "Asesor" : "Sin asesor");
  const esActual = mes === hoy.slice(0, 7);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-4 md:px-8 md:py-6 space-y-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="inmo-display text-[24px] md:text-[30px] leading-tight text-slate-900 dark:text-white">{veTodo ? "Comisiones del equipo" : "Mis comisiones"}</h1>
          <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">Sale de cada operación cerrada: honorarios y la parte del asesor. Dólares y pesos van por separado.</p>
        </div>
        <nav className="flex items-center gap-1 self-start rounded-full border border-[#EDE7DD] bg-white p-1 dark:border-white/[0.08] dark:bg-white/[0.04]" aria-label="Elegir mes">
          <Link href={`/panel/comisiones?mes=${moverMes(mes, -1)}`} className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-slate-600 hover:bg-[#F3EFE8] active:scale-95 transition dark:text-slate-300 dark:hover:bg-white/[0.06]" aria-label="Mes anterior">‹</Link>
          <span className="min-w-[128px] text-center text-[13.5px] font-semibold text-slate-900 first-letter:uppercase dark:text-white">{MES_LARGO(mes)}</span>
          {esActual ? <span className="px-3 py-1.5 text-[13px] text-slate-300 dark:text-slate-600" aria-hidden>›</span>
            : <Link href={`/panel/comisiones?mes=${moverMes(mes, 1)}`} className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-slate-600 hover:bg-[#F3EFE8] active:scale-95 transition dark:text-slate-300 dark:hover:bg-white/[0.06]" aria-label="Mes siguiente">›</Link>}
        </nav>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Totales del mes">
        <Cifra titulo={veTodo ? "Comisiones a pagar" : "Tu comisión del mes"} valor={total.USD > 0 || total.ARS === 0 ? montoTexto(total.USD, "USD") : montoTexto(total.ARS, "ARS")} detalle={total.USD > 0 && total.ARS > 0 ? `y ${montoTexto(total.ARS, "ARS")}` : "En su moneda, sin convertir"} tono="ok" />
        <Cifra titulo="Honorarios cobrados" valor={honorarios.USD > 0 || honorarios.ARS === 0 ? montoTexto(honorarios.USD, "USD") : montoTexto(honorarios.ARS, "ARS")} detalle={honorarios.USD > 0 && honorarios.ARS > 0 ? `y ${montoTexto(honorarios.ARS, "ARS")}` : "Por las operaciones del mes"} />
        <Cifra titulo="Operaciones cerradas" valor={cantidad} detalle={`${lista.reduce((n, a) => n + a.ventas, 0)} ventas · ${lista.reduce((n, a) => n + a.alquileres, 0)} alquileres`} />
      </section>

      {lista.length === 0 ? (
        <section className={CAJA}><Vacio titulo="Sin operaciones este mes" texto="Cuando cierres una venta o un alquiler en Operaciones, la comisión aparece acá sola." /></section>
      ) : (
        <div className="space-y-4">
          {lista.map((a, i) => (
            <section key={a.asesor_id ?? "sin"} className={`${CAJA} overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-3 px-4 py-4 md:px-5">
                <Iniciales nombre={nombreDe(a.asesor_id)} className="w-10 h-10 text-[13px]" />
                <div className="min-w-0 flex-1">
                  <h2 className="inmo-display text-[17px] text-slate-900 dark:text-white">{nombreDe(a.asesor_id)}{veTodo && i === 0 && lista.length > 1 && <span className="ml-2 align-middle text-[11px] font-semibold uppercase tracking-wide text-[#A87B2F]">Primero del mes</span>}</h2>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{a.operaciones.length} {a.operaciones.length === 1 ? "operación" : "operaciones"} · honorarios {ambas(a.honorarios)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11.5px] font-medium text-slate-500">Comisión</p>
                  <p className="inmo-cifra text-[20px] text-[#1F6B57] dark:text-emerald-300">{ambas(a.comision)}</p>
                </div>
              </div>
              <ul className="border-t border-[#F0EBE2] dark:border-white/[0.06] divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">
                {a.operaciones.map((o) => {
                  const r = repartoHonorarios(o);
                  return (
                    <li key={o.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3 md:px-5 md:grid-cols-[90px_1fr_140px_140px] md:items-center">
                      <span className="hidden md:block text-[12.5px] text-slate-500 tabular-nums">{new Date(`${o.fecha}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-slate-900 dark:text-white">{o.propiedad_descripcion || "Propiedad"}</p>
                        <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{o.tipo === "venta" ? "Venta" : "Alquiler"} · {o.cliente_nombre}</p>
                      </div>
                      <p className="hidden md:block text-right text-[13px] text-slate-600 tabular-nums dark:text-slate-300">{montoTexto(r.total, o.moneda)}<span className="block text-[11.5px] text-slate-400">honorarios</span></p>
                      <p className="text-right text-[14px] font-semibold text-slate-900 tabular-nums dark:text-white">{montoTexto(r.asesor, o.moneda)}<span className="block text-[11.5px] font-normal text-slate-400">{o.asesor_pct ?? 0}% del asesor</span></p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
