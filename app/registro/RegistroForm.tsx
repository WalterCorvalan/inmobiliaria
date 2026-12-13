"use client";

import { useActionState, useEffect, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { registrarInmobiliaria, type ResultadoRegistro } from "./acciones";
import { PLANES, precioTexto, type Plan } from "@/lib/planes";
import { salirDeLaDemoEnNavegador } from "@/lib/demo/modo";

const CAMPO = "w-full px-3.5 py-3 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-base text-slate-900 dark:text-white outline-none transition-colors focus:border-[#0145F2] placeholder:text-slate-400";
const ETIQUETA = "text-[12.5px] font-semibold text-slate-700 dark:text-slate-300";

export default function RegistroForm({ planInicial, abierto, dias }: { planInicial: Plan; abierto: boolean; dias: number }) {
  const [estado, enviar, enviando] = useActionState<ResultadoRegistro, FormData>(registrarInmobiliaria, null);
  const [plan, setPlan] = useState<Plan>(planInicial);
  const [verClave, setVerClave] = useState(false);
  const previo = estado?.campos ?? {};
  // Quien venía mirando el panel de ejemplo deja de verlo: desde acá es su cuenta real.
  useEffect(() => { salirDeLaDemoEnNavegador(); }, []);

  return (
    <div className="w-full max-w-md">
      <h2 className="text-[24px] font-extrabold tracking-tight text-slate-900 dark:text-white">Creá tu cuenta</h2>
      <p className="mt-1 text-[14px] text-slate-500 dark:text-slate-400">¿Ya tenés una? <a href="/panel/login" className="font-semibold text-[#0145F2] hover:underline">Entrá acá</a></p>

      {!abierto && (
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">El alta todavía no está abierta. Mientras tanto podés recorrer <a href="/demo" className="font-semibold underline">la demo</a>.</p>
      )}

      <form action={enviar} className="mt-6 space-y-4" noValidate>
        <fieldset>
          <legend className={ETIQUETA}>Plan</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2.5">
            {(["basico", "pro"] as Plan[]).map((id) => (
              <label key={id} className={`cursor-pointer rounded-xl border px-3.5 py-3 transition-colors ${plan === id ? "border-[#0145F2] bg-[#0145F2]/[0.04] ring-1 ring-[#0145F2]" : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-white/5"}`}>
                <input type="radio" name="plan" value={id} checked={plan === id} onChange={() => setPlan(id)} className="sr-only" />
                <span className="flex items-center justify-between text-[14px] font-bold text-slate-900 dark:text-white">{PLANES[id].nombre}{id === "pro" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">Recomendado</span>}</span>
                <span className="mt-0.5 block text-[13px] tabular-nums text-slate-600 dark:text-slate-300">{precioTexto(PLANES[id].precioMensual)}<span className="text-slate-400"> /mes</span></span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] text-slate-500">Los primeros {dias} días son gratis. Podés cambiar de plan cuando quieras.</p>
        </fieldset>

        <div>
          <label htmlFor="inmobiliaria" className={ETIQUETA}>Nombre de la inmobiliaria</label>
          <input id="inmobiliaria" name="inmobiliaria" required maxLength={80} defaultValue={previo.inmobiliaria} autoComplete="organization" placeholder="Ej: Propiedades del Centro" className={`mt-1.5 ${CAMPO}`} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="nombre" className={ETIQUETA}>Tu nombre</label>
            <input id="nombre" name="nombre" required maxLength={80} defaultValue={previo.nombre} autoComplete="name" placeholder="Nombre y apellido" className={`mt-1.5 ${CAMPO}`} />
          </div>
          <div>
            <label htmlFor="telefono" className={ETIQUETA}>Tu WhatsApp</label>
            <input id="telefono" name="telefono" required inputMode="tel" maxLength={20} defaultValue={previo.telefono} autoComplete="tel" placeholder="385 412 3456" className={`mt-1.5 ${CAMPO}`} />
          </div>
        </div>
        <div>
          <label htmlFor="email" className={ETIQUETA}>Email</label>
          <input id="email" name="email" type="email" required maxLength={120} defaultValue={previo.email} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="vos@tuinmobiliaria.com" className={`mt-1.5 ${CAMPO}`} />
        </div>
        <div>
          <label htmlFor="clave" className={ETIQUETA}>Contraseña</label>
          <div className="relative mt-1.5">
            <input id="clave" name="clave" type={verClave ? "text" : "password"} required minLength={8} maxLength={72} autoComplete="new-password" placeholder="Mínimo 8 caracteres" className={`${CAMPO} pr-11`} />
            <button type="button" onClick={() => setVerClave((v) => !v)} aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:text-slate-600">
              {verClave ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <label className="flex items-start gap-2.5 text-[13px] text-slate-600 dark:text-slate-300">
          <input type="checkbox" name="acepto" value="si" required className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0145F2]" />
          <span>Acepto que mis datos se usen para darme el servicio. Al terminar la prueba elijo si sigo pagando el abono.</span>
        </label>

        {estado?.error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{estado.error}</p>
        )}

        <button type="submit" disabled={enviando || !abierto} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0145F2] py-3.5 text-[15px] font-bold text-white shadow-sm transition hover:brightness-95 active:brightness-90 disabled:cursor-not-allowed disabled:opacity-60">
          {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
          {enviando ? "Creando tu cuenta..." : `Empezar los ${dias} días gratis`}
        </button>
      </form>
    </div>
  );
}
