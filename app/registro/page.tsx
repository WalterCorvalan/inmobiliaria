import type { Metadata } from "next";
import RegistroForm from "./RegistroForm";
import { esModoDemo } from "@/lib/demo/modo";
import { diasDePrueba } from "@/lib/registro/alta";
import { PLANES } from "@/lib/planes";

export const metadata: Metadata = { title: "Crear cuenta | Inmobiliaria CRM", robots: { index: false, follow: false } };
// Siempre al pedir: depende de si la base ya está conectada y de la variable DIAS_PRUEBA.
export const dynamic = "force-dynamic";

// Alta sola (fase 2, 13/12/2026): la inmobiliaria se registra, arranca la prueba gratis y entra a su panel vacío, separado
// de todas las demás.
export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  const dias = diasDePrueba();
  const puntos = [
    "Bot de WhatsApp que ofrece tus propiedades",
    "Leads de todos los canales en un solo lugar",
    "Visitas, reservas y operaciones",
    "Tus datos son tuyos: nadie más los ve",
  ];
  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-[1fr_1.05fr] bg-[#F4F5F7] dark:bg-[#0a0a0f]">
      <aside className="relative overflow-hidden bg-[#0B1020] text-white px-6 py-10 sm:px-10 lg:px-14 lg:py-16 flex flex-col justify-between">
        <div className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full bg-[#0145F2]/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-[#C2552D]/25 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <a href="/demo" className="inline-flex items-center gap-2 text-[13px] font-semibold text-white/70 hover:text-white">← Volver a la demo</a>
          <p className="mt-10 text-[12px] font-bold uppercase tracking-[0.14em] text-[#F4A27F]">Inmobiliaria CRM</p>
          <h1 className="mt-3 text-[30px] sm:text-[38px] leading-[1.08] font-extrabold tracking-tight">Probalo {dias} días gratis<br className="hidden sm:block" /> con tu inmobiliaria.</h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">Creás tu cuenta en un minuto, cargás tus propiedades y tu equipo, y conectás tu WhatsApp. Sin tarjeta para empezar.</p>
          <ul className="mt-8 space-y-3">
            {puntos.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[14.5px] text-white/90">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-300/30" aria-hidden="true">✓</span>{p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-10 text-[12.5px] text-white/50">Abono mensual fijo en pesos, sin comisión por operación. Básico $ {PLANES.basico.precioMensual.toLocaleString("es-AR")} · Pro $ {PLANES.pro.precioMensual.toLocaleString("es-AR")} por mes.</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <RegistroForm planInicial={plan === "pro" ? "pro" : "basico"} abierto={!esModoDemo()} dias={dias} />
      </main>
    </div>
  );
}
