"use client";
// Franja del plan en el panel (fase 2, 13/12/2026): cuántos días de prueba quedan o, si ya terminó, que hay que activar el
// plan. El cobro con Mercado Pago todavía no está prendido: el enlace lleva a Planes, que lo explica.
import Link from "next/link";
import type { EstadoPlanPanel } from "@/app/panel/PanelLayoutClient";

export default function AvisoPlan({ plan }: { plan: EstadoPlanPanel }) {
  if (plan.estado === "activo") return null;
  const vencido = plan.estado === "vencido";
  const nombre = plan.plan === "pro" ? "Pro" : "Básico";
  const texto = vencido
    ? `Terminó tu prueba gratis del plan ${nombre}.`
    : `Prueba gratis del plan ${nombre}: ${plan.diasRestantes === 1 ? "queda 1 día" : `quedan ${plan.diasRestantes} días`}.`;
  return (
    <div className={`print:hidden shrink-0 flex items-center gap-2 px-4 md:px-8 py-1.5 border-b text-[12px] ${vencido ? "bg-rose-50 border-rose-200/70 text-rose-900 dark:bg-rose-500/10 dark:border-rose-500/20 dark:text-rose-200" : "bg-sky-50 border-sky-200/70 text-sky-900 dark:bg-sky-500/10 dark:border-sky-500/20 dark:text-sky-200"}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${vencido ? "bg-rose-500" : "bg-sky-500"}`} aria-hidden="true" />
      <p className="truncate"><b className="font-semibold">{texto}</b></p>
      <Link href="/panel/planes" className="ml-auto shrink-0 font-semibold underline underline-offset-2">{vencido ? "Activar el plan" : "Ver planes"}</Link>
    </div>
  );
}
