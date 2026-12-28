"use client";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { supabase2 } from "@/lib/supabase/client";
import { COLUMNA_LEAD, claveLead, DIAS_DESCANSO, leadsDormidos, linkWhatsapp, mensajeRecontacto, OPCIONES_DIAS, TIPO_EVENTO_RECONTACTO, type LeadDormido } from "@/lib/panel/dormidos";
import type { LeadServidor } from "@/lib/panel/leadsServidor";
import { nombreCompleto } from "@/lib/clientes/clientes";
import { CAJA, Pill, Vacio } from "@/components/inmo/PlataUI";
import { AvisoDeshacer, CANAL_TEXTO, Chip, Iniciales } from "@/components/inmo/Comun";

export interface ClienteParaLlamar { id: string; nombre: string; apellido: string | null; telefono: string | null; tipo: string | null; vendedor_id: string | null; proximo_contacto: string; proxima_accion: string | null }

const TEMP: Record<string, { texto: string; color: "rojo" | "ambar" | "azul" }> = { caliente: { texto: "Caliente", color: "rojo" }, tibio: { texto: "Tibio", color: "ambar" }, frio: { texto: "Frío", color: "azul" } };

export default function RecontactosClient({ leads, recontactos: iniciales, clientes, miId, miNombre, equipo, inmobiliaria, veTodo }: {
  leads: LeadServidor[]; recontactos: { clave: string; fecha: string }[]; clientes: ClienteParaLlamar[]; miId: string; miNombre: string | null;
  equipo: { id: string; nombre: string }[]; inmobiliaria: string; veTodo: boolean;
}) {
  const [dias, setDias] = useState<number>(30);
  const [recontactos, setRecontactos] = useState(iniciales);
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => void } | null>(null);
  const lista = useMemo(() => leadsDormidos(leads, recontactos, { dias }), [leads, recontactos, dias]);
  const cuantos = useMemo(() => Object.fromEntries(OPCIONES_DIAS.map((d) => [d, leadsDormidos(leads, recontactos, { dias: d }).length])), [leads, recontactos]);
  const nombreDe = (id: string | null) => equipo.find((p) => p.id === id)?.nombre ?? "Sin asesor";
  const cerrarAviso = useCallback(() => setAviso(null), []);

  // Anota el recontacto en el historial del lead: no vuelve a la lista por DIAS_DESCANSO días.
  async function anotar(l: LeadDormido, descripcion: string, texto: string) {
    const ahora = new Date().toISOString();
    const clave = claveLead(l.canal, l.id);
    setRecontactos((r) => [...r, { clave, fecha: ahora }]);
    const { data, error } = await supabase2.from("eventos_lead").insert({ [COLUMNA_LEAD[l.canal]]: l.id, tipo: TIPO_EVENTO_RECONTACTO, descripcion, creado_por: miId || null }).select("id").single();
    if (error) { setRecontactos((r) => r.filter((x) => !(x.clave === clave && x.fecha === ahora))); setAviso({ texto: "No se pudo guardar. Probá de nuevo." }); return; }
    setAviso({ texto, deshacer: async () => {
      setRecontactos((r) => r.filter((x) => !(x.clave === clave && x.fecha === ahora)));
      setAviso(null);
      await supabase2.from("eventos_lead").delete().eq("id", (data as { id: string }).id);
    } });
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-4 md:px-8 md:py-6 space-y-5">
      <header className="flex flex-col gap-1">
        <h1 className="inmo-display text-[24px] md:text-[30px] leading-tight text-slate-900 dark:text-white">Recontactos</h1>
        <p className="text-[13.5px] text-slate-500 dark:text-slate-400 max-w-[640px]">Gente que consultó, no cerró y hace tiempo que no habla con nadie{veTodo ? "" : " de tu cartera"}. Un mensaje a tiempo vuelve a abrir la charla.</p>
      </header>

      {clientes.length > 0 && (
        <section className={`${CAJA} p-4 md:p-5`} aria-labelledby="t-llamar">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="t-llamar" className="inmo-display text-[17px] text-slate-900 dark:text-white">Clientes para llamar hoy</h2>
            <span className="text-[12.5px] text-slate-500">{clientes.length}</span>
          </div>
          <ul className="mt-3 divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">
            {clientes.map((c) => {
              const nombre = nombreCompleto(c);
              const wa = linkWhatsapp(c.telefono, mensajeRecontacto(nombre, inmobiliaria, miNombre));
              return (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <Iniciales nombre={nombre} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/panel/clientes?c=${c.id}`} className="block truncate text-[14px] font-semibold text-slate-900 hover:underline dark:text-white">{nombre}</Link>
                    <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{c.proxima_accion || "Volver a contactar"}{c.proximo_contacto < new Date().toISOString().slice(0, 10) ? " · atrasado" : ""}{veTodo ? ` · ${nombreDe(c.vendedor_id)}` : ""}</p>
                  </div>
                  {wa && <a href={wa} target="_blank" rel="noreferrer" className="im-btn shrink-0 active:scale-95">WhatsApp</a>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className={`${CAJA} overflow-hidden`} aria-labelledby="t-dormidos">
        <div className="flex flex-col gap-3 px-4 pt-4 md:px-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="t-dormidos" className="inmo-display text-[17px] md:text-[18px] text-slate-900 dark:text-white">Leads dormidos</h2>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Sin movimiento hace más de…</p>
          </div>
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Días sin movimiento">
            {OPCIONES_DIAS.map((d) => <Chip key={d} activo={dias === d} onClick={() => setDias(d)}>{d} días <span className="ml-1 opacity-60 tabular-nums">{cuantos[d]}</span></Chip>)}
          </div>
        </div>
        {lista.length === 0 ? (
          <Vacio titulo="Nadie dormido por acá" texto={`No hay leads abiertos sin movimiento hace más de ${dias} días. Los que ya recontactaste vuelven a aparecer a los ${DIAS_DESCANSO} días si siguen sin responder.`} />
        ) : (
          <ul className="mt-3 divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">
            {lista.map((l) => {
              const texto = mensajeRecontacto(l.nombre, inmobiliaria, miNombre);
              const wa = linkWhatsapp(l.telefono, texto);
              const temp = TEMP[l.calificacion || ""];
              return (
                <li key={`${l.canal}:${l.id}`} className="flex flex-col gap-3 px-4 py-3.5 md:px-5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Iniciales nombre={l.nombre} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link href={`/panel/leads?lead=${l.id}&origen=${l.canal}`} className="truncate text-[14px] font-semibold text-slate-900 hover:underline dark:text-white">{l.nombre}</Link>
                        {temp && <Pill color={temp.color}>{temp.texto}</Pill>}
                      </div>
                      <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">
                        {CANAL_TEXTO[l.canal]} · <span className="tabular-nums">{l.dias} días</span> sin hablar{l.ultimoRecontacto ? " · ya se le escribió antes" : ""}{veTodo ? ` · ${nombreDe(l.vendedor_id)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 pl-12 sm:pl-0">
                    {wa ? (
                      <a href={wa} target="_blank" rel="noreferrer" onClick={() => anotar(l, "Se le escribió por WhatsApp desde Recontactos.", `Listo. ${l.nombre.split(" ")[0]} vuelve a la lista en ${DIAS_DESCANSO} días si no responde.`)}
                        className="im-btn primary active:scale-95">Escribir</a>
                    ) : (
                      <Link href={`/panel/leads?lead=${l.id}&origen=${l.canal}`} className="im-btn primary active:scale-95">Abrir charla</Link>
                    )}
                    <button type="button" className="im-btn active:scale-95" onClick={() => anotar(l, "Marcado como recontactado.", "Anotado como recontactado.")}>Ya le escribí</button>
                    <button type="button" className="im-btn active:scale-95" onClick={() => anotar(l, `Se pospuso el recontacto ${DIAS_DESCANSO} días.`, `Pospuesto ${DIAS_DESCANSO} días.`)}>Más adelante</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="h-2" />
      </section>
      {aviso && <AvisoDeshacer texto={aviso.texto} onDeshacer={aviso.deshacer} onCerrar={cerrarAviso} />}
    </div>
  );
}
