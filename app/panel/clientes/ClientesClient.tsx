"use client";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { supabase2 } from "@/lib/supabase/client";
import { ORIGENES_CLIENTE } from "@/lib/panel/origenesCliente";
import { linkWhatsapp } from "@/lib/panel/dormidos";
import { coincideBusqueda, diasSinContacto, historialCliente, nombreCompleto, rolDeCliente, ROLES_CLIENTE, soloDigitos, type ClienteFicha, type FuentesHistorial, type RolCliente, type TipoEvento } from "@/lib/clientes/clientes";
import { CAJA, Vacio } from "@/components/inmo/PlataUI";
import { AvisoDeshacer, Chip, Iniciales } from "@/components/inmo/Comun";
import BotonWhatsapp from "@/components/inmo/BotonWhatsapp";

const ROLES_FILTRO: { id: RolCliente | "todos"; texto: string }[] = [
  { id: "todos", texto: "Todos" }, { id: "Interesado", texto: "Interesados" }, { id: "Comprador", texto: "Compradores" }, { id: "Inquilino", texto: "Inquilinos" },
  { id: "Propietario", texto: "Propietarios" }, { id: "Inversor", texto: "Inversores" },
];
const TONO_ROL: Record<RolCliente, string> = {
  Interesado: "text-slate-600 bg-[#F3EFE8] dark:bg-white/[0.06] dark:text-slate-300",
  Comprador: "text-[#1F6B57] bg-[#E8F1EC] dark:bg-emerald-400/10 dark:text-emerald-300",
  Inquilino: "text-[#2F5D8A] bg-[#E7EEF5] dark:bg-sky-400/10 dark:text-sky-300",
  Propietario: "text-[#8A6420] bg-[#FBF3E4] dark:bg-[#E2C48C]/10 dark:text-[#E2C48C]",
  Inversor: "text-[#7A3E5C] bg-[#F5E9EF] dark:bg-pink-400/10 dark:text-pink-300",
};
const PUNTO: Record<TipoEvento, string> = { alta: "bg-slate-300", charla: "bg-[#2F5D8A]", visita: "bg-[var(--marca)]", reserva: "bg-[#A87B2F]", operacion: "bg-[#1F6B57]", contrato: "bg-[#7A3E5C]" };
const fecha = (f: string) => new Date(f.length === 10 ? `${f}T12:00:00Z` : f).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: f.length === 10 ? "UTC" : "America/Argentina/Buenos_Aires" });

export default function ClientesClient({ iniciales, fuentes, equipo, miId, hoy, elegido, veTodo }: {
  iniciales: ClienteFicha[]; fuentes: FuentesHistorial; equipo: { id: string; nombre: string }[]; miId: string; hoy: string; elegido: string | null; veTodo: boolean;
}) {
  const [clientes, setClientes] = useState(iniciales);
  const [rol, setRol] = useState<RolCliente | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [abierto, setAbierto] = useState<string | null>(elegido ?? null);
  const [editando, setEditando] = useState<ClienteFicha | "nuevo" | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: () => void } | null>(null);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  const cuenta = useMemo(() => {
    const m: Record<string, number> = { todos: clientes.length };
    for (const c of clientes) { const r = rolDeCliente(c.tipo); m[r] = (m[r] ?? 0) + 1; }
    return m;
  }, [clientes]);
  const lista = useMemo(() => clientes.filter((c) => (rol === "todos" || rolDeCliente(c.tipo) === rol) && coincideBusqueda(c, busca)), [clientes, rol, busca]);
  const actual = clientes.find((c) => c.id === abierto) ?? null;
  const nombreDe = (id: string | null | undefined) => equipo.find((p) => p.id === id)?.nombre ?? "Sin asesor";

  async function guardar(datos: ClienteFicha, nuevo: boolean) {
    const fila = { nombre: datos.nombre, apellido: datos.apellido || null, telefono: datos.telefono || null, email: datos.email || null, tipo: datos.tipo || "Regular", origen: datos.origen || "Otro",
      vendedor_id: datos.vendedor_id || null, observaciones: datos.observaciones || null, proximo_contacto: datos.proximo_contacto || null, proxima_accion: datos.proxima_accion || null };
    if (nuevo) {
      const { data, error } = await supabase2.from("clientes").insert({ ...fila, canal_ingreso: datos.origen === "Oficina" || datos.origen === "Llamada" ? "walk_in" : "lead_digital", creado_por: miId || null }).select("*").single();
      if (error) { setAviso({ texto: "No se pudo guardar el cliente. Probá de nuevo." }); return false; }
      setClientes((l) => [data as ClienteFicha, ...l]);
      setAbierto((data as ClienteFicha).id);
    } else {
      const { error } = await supabase2.from("clientes").update({ ...fila, updated_at: new Date().toISOString() }).eq("id", datos.id);
      if (error) { setAviso({ texto: "No se pudo guardar el cambio." }); return false; }
      setClientes((l) => l.map((c) => (c.id === datos.id ? { ...c, ...fila } : c)));
    }
    setEditando(null);
    setAviso({ texto: nuevo ? "Cliente cargado." : "Cambios guardados." });
    return true;
  }

  async function archivar(c: ClienteFicha) {
    const cuando = new Date().toISOString();
    setEditando(null); setAbierto(null);
    setClientes((l) => l.filter((x) => x.id !== c.id));
    const { error } = await supabase2.from("clientes").update({ deleted_at: cuando }).eq("id", c.id);
    if (error) { setClientes((l) => [c, ...l]); setAviso({ texto: "No se pudo sacar." }); return; }
    setAviso({ texto: `${nombreCompleto(c)} salió de la lista.`, deshacer: async () => {
      setAviso(null);
      await supabase2.from("clientes").update({ deleted_at: null }).eq("id", c.id);
      setClientes((l) => [c, ...l]);
    } });
  }

  async function contactado(c: ClienteFicha) {
    const ahora = new Date().toISOString();
    setClientes((l) => l.map((x) => (x.id === c.id ? { ...x, ultimo_contacto: ahora, proximo_contacto: null, proxima_accion: null } : x)));
    await supabase2.from("clientes").update({ ultimo_contacto: ahora, proximo_contacto: null, proxima_accion: null }).eq("id", c.id);
    setAviso({ texto: "Anotado como contactado hoy." });
  }

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 py-4 md:px-8 md:py-6 space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="inmo-display text-[24px] md:text-[30px] leading-tight text-slate-900 dark:text-white">Clientes</h1>
          <p className="mt-1 text-[13.5px] text-slate-500 dark:text-slate-400">Compradores, inquilinos, dueños e inversores. Cada ficha junta charlas, visitas, reservas y operaciones.</p>
        </div>
        <button type="button" className="im-btn primary self-start active:scale-95" onClick={() => setEditando("nuevo")}>+ Nuevo cliente</button>
      </header>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-full border border-[#EDE7DD] bg-white px-4 py-2 md:max-w-[340px] dark:border-white/[0.08] dark:bg-white/[0.04]">
          <span className="sr-only">Buscar</span>
          <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4 text-slate-400"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m14 14 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nombre, teléfono o mail" className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-slate-400 text-slate-900 dark:text-white" />
        </label>
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Filtrar por tipo">
          {ROLES_FILTRO.map((r) => <Chip key={r.id} activo={rol === r.id} onClick={() => setRol(r.id)}>{r.texto} <span className="ml-1 opacity-60 tabular-nums">{cuenta[r.id] ?? 0}</span></Chip>)}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className={`${CAJA} overflow-hidden self-start`} aria-label="Lista de clientes">
          {lista.length === 0 ? (
            <Vacio titulo={clientes.length ? "Nadie con ese filtro" : "Todavía no hay clientes"} texto={clientes.length ? "Probá con otro nombre o sacá el filtro." : "Los clientes se crean solos cuando entra un lead, o cargalos a mano con “Nuevo cliente”."} />
          ) : (
            <ul className="max-h-none lg:max-h-[calc(100dvh-260px)] overflow-y-auto divide-y divide-[#F0EBE2] dark:divide-white/[0.06]">
              {lista.slice(0, 300).map((c) => {
                const r = rolDeCliente(c.tipo);
                const atrasado = !!c.proximo_contacto && c.proximo_contacto <= hoy;
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => setAbierto(c.id)} aria-current={abierto === c.id}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition active:scale-[0.995] ${abierto === c.id ? "bg-[#FAF8F4] dark:bg-white/[0.04]" : "hover:bg-[#FAF8F4] dark:hover:bg-white/[0.02]"}`}>
                      <Iniciales nombre={nombreCompleto(c)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-slate-900 dark:text-white">{nombreCompleto(c)}</p>
                        <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{c.telefono || c.email || "Sin datos de contacto"}{veTodo ? ` · ${nombreDe(c.vendedor_id)}` : ""}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONO_ROL[r]}`}>{r}</span>
                        {atrasado && <span className="text-[11px] font-semibold text-[#B4532A] dark:text-[#E9A27F]">Llamar hoy</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {lista.length > 300 && <p className="px-4 py-3 text-[12px] text-slate-500">Se muestran 300 de {lista.length}. Buscá por nombre para encontrar el resto.</p>}
        </section>

        {/* Ficha: al costado en la compu, a pantalla completa en el celular. */}
        <div className={actual ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--inmo-papel,#F5F1EA)] p-4 pb-28 dark:bg-[#111916] lg:static lg:z-auto lg:bg-transparent lg:p-0 lg:pb-0 lg:dark:bg-transparent" : "hidden lg:block"}>
          {actual ? (
            <Ficha c={actual} fuentes={fuentes} asesor={nombreDe(actual.vendedor_id)} hoy={hoy} onCerrar={() => setAbierto(null)} onEditar={() => setEditando(actual)} onContactado={() => contactado(actual)} />
          ) : (
            <section className={`${CAJA} sticky top-4`}><Vacio titulo="Elegí un cliente" texto="Acá vas a ver sus datos, cuándo volver a llamarlo y todo lo que pasó con él." /></section>
          )}
        </div>
      </div>
      {editando && <Formulario inicial={editando === "nuevo" ? null : editando} equipo={equipo} miId={miId} onGuardar={guardar} onArchivar={archivar} onCerrar={() => setEditando(null)} />}
      {aviso && <AvisoDeshacer texto={aviso.texto} onDeshacer={aviso.deshacer} onCerrar={cerrarAviso} />}
    </div>
  );
}

function Ficha({ c, fuentes, asesor, hoy, onCerrar, onEditar, onContactado }: { c: ClienteFicha; fuentes: FuentesHistorial; asesor: string; hoy: string; onCerrar: () => void; onEditar: () => void; onContactado: () => void }) {
  const historial = useMemo(() => historialCliente(c, fuentes), [c, fuentes]);
  const r = rolDeCliente(c.tipo);
  const dias = diasSinContacto(c.ultimo_contacto);
  const wa = linkWhatsapp(c.telefono, `¡Hola ${c.nombre.split(" ")[0]}! `);
  const atrasado = !!c.proximo_contacto && c.proximo_contacto <= hoy;
  return (
    <section className={`${CAJA} overflow-hidden lg:sticky lg:top-4`} aria-label={`Ficha de ${nombreCompleto(c)}`}>
      <div className="px-5 pt-5 pb-4">
        <button type="button" onClick={onCerrar} className="mb-3 text-[13px] font-medium text-slate-500 active:scale-95 lg:hidden">‹ Clientes</button>
        <div className="flex items-start gap-4">
          <Iniciales nombre={nombreCompleto(c)} className="w-14 h-14 text-[17px]" />
          <div className="min-w-0 flex-1">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONO_ROL[r]}`}>{r}</span>
            <h2 className="inmo-display mt-1.5 text-[22px] leading-tight text-slate-900 dark:text-white">{nombreCompleto(c)}</h2>
            <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">{[c.telefono, c.email].filter(Boolean).join(" · ") || "Sin teléfono ni mail"}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {wa && <BotonWhatsapp href={wa}>WhatsApp</BotonWhatsapp>}
          {soloDigitos(c.telefono).length >= 8 && <a href={`tel:+${soloDigitos(c.telefono)}`} className="im-btn active:scale-95">Llamar</a>}
          <button type="button" onClick={onEditar} className="im-btn active:scale-95">Editar</button>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px border-y border-[#F0EBE2] bg-[#F0EBE2] dark:border-white/[0.06] dark:bg-white/[0.06]">
        {[["Asesor", asesor], ["Vino por", c.origen || "Otro"], ["Último contacto", dias === null ? "Nunca" : dias === 0 ? "Hoy" : `Hace ${dias} días`], ["Cliente desde", fecha(c.created_at)]].map(([k, v]) => (
          <div key={k} className="bg-white px-5 py-3 dark:bg-[#18211D]"><dt className="text-[11.5px] text-slate-500">{k}</dt><dd className="mt-0.5 truncate text-[13.5px] font-medium text-slate-900 dark:text-white">{v}</dd></div>
        ))}
      </dl>
      {(c.proximo_contacto || c.observaciones) && (
        <div className="space-y-3 px-5 pt-4">
          {c.proximo_contacto && (
            <div className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${atrasado ? "bg-[#FBEEE7] dark:bg-[#B4532A]/15" : "bg-[#F3EFE8] dark:bg-white/[0.05]"}`}>
              <div className="min-w-0 flex-1">
                <p className={`text-[11.5px] font-semibold ${atrasado ? "text-[#B4532A] dark:text-[#E9A27F]" : "text-slate-500"}`}>{atrasado ? "Para hoy" : `El ${fecha(c.proximo_contacto)}`}</p>
                <p className="truncate text-[13.5px] text-slate-900 dark:text-white">{c.proxima_accion || "Volver a contactar"}</p>
              </div>
              <button type="button" onClick={onContactado} className="im-btn shrink-0 active:scale-95">Hecho</button>
            </div>
          )}
          {c.observaciones && <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">{c.observaciones}</p>}
        </div>
      )}
      <div className="px-5 pt-5 pb-5">
        <h3 className="inmo-display text-[16px] text-slate-900 dark:text-white">Historial</h3>
        <ol className="mt-3 space-y-0">
          {historial.map((e, i) => (
            <li key={`${e.tipo}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
              {i < historial.length - 1 && <span aria-hidden className="absolute left-[4.5px] top-4 bottom-0 w-px bg-[#E8E1D5] dark:bg-white/10" />}
              <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${PUNTO[e.tipo]}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  {e.href ? <Link href={e.href} className="truncate text-[13.5px] font-medium text-slate-900 hover:underline dark:text-white">{e.titulo}</Link> : <p className="truncate text-[13.5px] font-medium text-slate-900 dark:text-white">{e.titulo}</p>}
                  <span className="shrink-0 text-[12px] text-slate-400 tabular-nums">{fecha(e.fecha)}</span>
                </div>
                {e.detalle && <p className="truncate text-[12.5px] text-slate-500 dark:text-slate-400">{e.detalle}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Formulario({ inicial, equipo, miId, onGuardar, onArchivar, onCerrar }: { inicial: ClienteFicha | null; equipo: { id: string; nombre: string }[]; miId: string; onGuardar: (c: ClienteFicha, nuevo: boolean) => Promise<boolean>; onArchivar: (c: ClienteFicha) => void; onCerrar: () => void }) {
  const [c, setC] = useState<ClienteFicha>(inicial ?? { id: "", nombre: "", apellido: "", telefono: "", email: "", tipo: "Comprador", origen: "Oficina", vendedor_id: miId || null, observaciones: "", proximo_contacto: null, proxima_accion: "", created_at: new Date().toISOString() });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof ClienteFicha>(k: K, v: ClienteFicha[K]) => setC((x) => ({ ...x, [k]: v }));
  const recorte = (s: string | null | undefined, n: number) => (s ?? "").trim().slice(0, n);
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!recorte(c.nombre, 80)) { setError("Falta el nombre."); return; }
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) { setError("El mail no parece válido."); return; }
    setGuardando(true); setError(null);
    const ok = await onGuardar({ ...c, nombre: recorte(c.nombre, 80), apellido: recorte(c.apellido, 80), telefono: recorte(c.telefono, 30), email: recorte(c.email, 120), observaciones: recorte(c.observaciones, 2000), proxima_accion: recorte(c.proxima_accion, 160) }, !inicial);
    if (!ok) setGuardando(false);
  }
  return (
    <div className="im-overlay" role="dialog" aria-modal="true" aria-label={inicial ? "Editar cliente" : "Nuevo cliente"} onClick={() => !guardando && onCerrar()}>
      <form className="im-modal" onSubmit={enviar} onClick={(e) => e.stopPropagation()}>
        <div className="im-modal-h"><div><h2>{inicial ? "Editar cliente" : "Nuevo cliente"}</h2><p className="im-modal-sub">Comprador, inquilino, dueño o inversor.</p></div><button type="button" className="im-btn" onClick={onCerrar} aria-label="Cerrar">✕</button></div>
        <div className="im-modal-b">
          <div className="im-field full"><span className="im-label">Es</span>
            <div className="flex flex-wrap gap-2">{[...ROLES_CLIENTE, "Interesado" as const].map((r) => <Chip key={r} activo={rolDeCliente(c.tipo) === r} onClick={() => set("tipo", r === "Interesado" ? "Regular" : r)}>{r}</Chip>)}</div>
          </div>
          <div className="im-field"><label htmlFor="cl-n">Nombre *</label><input id="cl-n" className="im-input" value={c.nombre} onChange={(e) => set("nombre", e.target.value)} autoFocus /></div>
          <div className="im-field"><label htmlFor="cl-a">Apellido</label><input id="cl-a" className="im-input" value={c.apellido ?? ""} onChange={(e) => set("apellido", e.target.value)} /></div>
          <div className="im-field"><label htmlFor="cl-t">WhatsApp</label><input id="cl-t" className="im-input" inputMode="tel" value={c.telefono ?? ""} onChange={(e) => set("telefono", e.target.value)} placeholder="11 5555 0000" /></div>
          <div className="im-field"><label htmlFor="cl-e">Mail</label><input id="cl-e" className="im-input" inputMode="email" value={c.email ?? ""} onChange={(e) => set("email", e.target.value)} /></div>
          <div className="im-field"><label htmlFor="cl-o">Vino por</label><select id="cl-o" className="im-input" value={c.origen ?? "Otro"} onChange={(e) => set("origen", e.target.value)}>{ORIGENES_CLIENTE.map((o) => <option key={o} value={o}>{o}</option>)}</select></div>
          <div className="im-field"><label htmlFor="cl-as">Asesor</label><select id="cl-as" className="im-input" value={c.vendedor_id ?? ""} onChange={(e) => set("vendedor_id", e.target.value || null)}><option value="">Sin asignar</option>{equipo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
          <div className="im-field"><label htmlFor="cl-pc">Volver a contactar el</label><input id="cl-pc" type="date" className="im-input" value={c.proximo_contacto ?? ""} onChange={(e) => set("proximo_contacto", e.target.value || null)} /></div>
          <div className="im-field"><label htmlFor="cl-pa">Para</label><input id="cl-pa" className="im-input" value={c.proxima_accion ?? ""} onChange={(e) => set("proxima_accion", e.target.value)} placeholder="Mandarle las opciones nuevas" /></div>
          <div className="im-field full"><label htmlFor="cl-obs">Notas</label><textarea id="cl-obs" className="im-input" rows={3} value={c.observaciones ?? ""} onChange={(e) => set("observaciones", e.target.value)} placeholder="Busca 3 ambientes en Caballito, con cochera" /></div>
          {error && <div className="im-error full" role="alert">{error}</div>}
        </div>
        <div className="im-modal-f" style={{ justifyContent: inicial ? "space-between" : "flex-end" }}>
          {inicial && <button type="button" className="im-btn active:scale-95" onClick={() => onArchivar(inicial)} disabled={guardando}>Sacar de la lista</button>}
          <div className="flex gap-2">
            <button type="button" className="im-btn" onClick={onCerrar} disabled={guardando}>Cancelar</button>
            <button type="submit" className="im-btn primary active:scale-95" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
