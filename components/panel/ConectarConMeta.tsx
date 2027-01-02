"use client";

// Botones para que la empresa conecte su WhatsApp o su página de Facebook (Messenger) sola, con la ventana oficial de Meta.
// Usan la app de Meta de la plataforma: el cliente no crea ninguna app ni copia datos. Si la plataforma todavía no está
// habilitada (faltan las variables del servidor), no se muestra nada y queda la carga manual de siempre.
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { IconoWhatsapp, IconoMessenger } from "@/components/ui/IconosCanales";
import { avisar } from "@/components/panel/Dialogos";
import { leerAvisoAltaWhatsapp, type AltaWhatsapp } from "@/lib/meta/altaMeta";

type Canal = "whatsapp" | "messenger";
type DatosPlataforma = { appId: string | null; whatsapp: string | null; paginas: string | null };
type FB = {
  init: (o: Record<string, unknown>) => void;
  login: (cb: (r: { authResponse?: { code?: string } | null }) => void, o: Record<string, unknown>) => void;
};
declare global { interface Window { FB?: FB; fbAsyncInit?: () => void } }

const VERSION = "v25.0";

// Carga una sola vez el SDK de Meta.
function cargarSdk(appId: string): Promise<FB> {
  return new Promise((resolve, reject) => {
    if (window.FB) return resolve(window.FB);
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version: VERSION });
      resolve(window.FB!);
    };
    const s = document.createElement("script");
    s.src = "https://connect.facebook.net/es_LA/sdk.js";
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onerror = () => reject(new Error("No se pudo abrir la ventana de Meta. Revisá la conexión y probá de nuevo."));
    document.body.appendChild(s);
  });
}

async function postear(url: string, cuerpo: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "No se pudo conectar.");
  return data;
}

export default function ConectarConMeta({ canal, conectado, onListo }: { canal: Canal; conectado?: boolean; onListo?: () => void }) {
  const [datos, setDatos] = useState<DatosPlataforma | null>(null);
  const [ocupado, setOcupado] = useState<"nuevo" | "coexistencia" | "pagina" | null>(null);
  const [paginas, setPaginas] = useState<{ eleccion: string; lista: { id: string; nombre: string }[] } | null>(null);
  const aviso = useRef<AltaWhatsapp | null>(null);

  useEffect(() => {
    fetch(`/api/panel/${canal}/alta`).then((r) => (r.ok ? r.json() : null)).then(setDatos).catch(() => setDatos(null));
  }, [canal]);

  // La ventana de Meta avisa por mensaje qué número y cuenta eligió el cliente.
  useEffect(() => {
    if (canal !== "whatsapp") return;
    const oir = (e: MessageEvent) => {
      const r = leerAvisoAltaWhatsapp(e.origin, e.data);
      if (r && r !== "cancelado") aviso.current = r;
    };
    window.addEventListener("message", oir);
    return () => window.removeEventListener("message", oir);
  }, [canal]);

  const config = canal === "whatsapp" ? datos?.whatsapp : datos?.paginas;
  if (!datos?.appId || !config) return null;

  const terminar = (texto: string) => { avisar(texto); onListo?.(); };

  const conectarWhatsapp = async (modo: "nuevo" | "coexistencia") => {
    setOcupado(modo);
    aviso.current = null;
    try {
      const fb = await cargarSdk(datos.appId!);
      const code = await new Promise<string | null>((resolve) => fb.login((r) => resolve(r.authResponse?.code ?? null), {
        config_id: config,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, sessionInfoVersion: "3", ...(modo === "coexistencia" ? { featureType: "whatsapp_business_app_onboarding" } : {}) },
      }));
      // El aviso con el número puede llegar un instante después de cerrar la ventana.
      for (let i = 0; i < 20 && code && !aviso.current; i++) await new Promise((r) => setTimeout(r, 150));
      const elegido = aviso.current as AltaWhatsapp | null;
      if (!code || !elegido) return;
      const r = await postear("/api/panel/whatsapp/alta", { code, ...elegido });
      terminar(`Listo: WhatsApp conectado${r.numero ? ` (${r.numero}${r.nombre ? `, ${r.nombre}` : ""})` : ""}. Los mensajes ya entran a Conversaciones.`);
    } catch (e) {
      avisar(e instanceof Error ? e.message : "No se pudo conectar WhatsApp.");
    } finally {
      setOcupado(null);
    }
  };

  const conectarPagina = async (eleccion?: { eleccion: string; pageId: string }) => {
    setOcupado("pagina");
    try {
      let cuerpo: Record<string, string> | undefined = eleccion;
      if (!cuerpo) {
        const fb = await cargarSdk(datos.appId!);
        const code = await new Promise<string | null>((resolve) => fb.login((r) => resolve(r.authResponse?.code ?? null), {
          config_id: config, response_type: "code", override_default_response_type: true,
        }));
        if (!code) return;
        cuerpo = { code };
      }
      const r = await postear("/api/panel/messenger/alta", cuerpo);
      if (r.elegir) { setPaginas({ eleccion: r.eleccion, lista: r.elegir }); return; }
      setPaginas(null);
      terminar(`Listo: la página ${r.pagina || ""} quedó conectada. Los mensajes de Messenger ya entran a Conversaciones.`);
    } catch (e) {
      avisar(e instanceof Error ? e.message : "No se pudo conectar la página.");
    } finally {
      setOcupado(null);
    }
  };

  const girando = <Loader2 className="w-4 h-4 animate-spin" />;

  return (
    <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-3 shadow-sm">
      <div>
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Conexión rápida</p>
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">
          {canal === "whatsapp" ? (conectado ? "Tu WhatsApp está conectado. Podés cambiar de número cuando quieras." : "Conectá tu WhatsApp en 5 minutos, sin datos técnicos.") : (conectado ? "Tu página está conectada. Podés cambiarla cuando quieras." : "Conectá tu página de Facebook en un minuto.")}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {canal === "whatsapp"
            ? "Se abre la ventana oficial de Meta: entrás con tu Facebook, elegís tu empresa y confirmás el número con un código. Vas a necesitar el celular con ese chip y una tarjeta para los mensajes que cobra Meta."
            : "Se abre la ventana oficial de Meta: entrás con tu Facebook y marcás tu página. Los mensajes de Messenger entran acá, con el mismo asistente."}
        </p>
      </div>

      {canal === "whatsapp" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => conectarWhatsapp("coexistencia")} disabled={!!ocupado} className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2">
            {ocupado === "coexistencia" ? girando : <IconoWhatsapp className="w-4 h-4" />} Ya uso WhatsApp Business en este número
          </button>
          <button type="button" onClick={() => conectarWhatsapp("nuevo")} disabled={!!ocupado} className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2">
            {ocupado === "nuevo" ? girando : <IconoWhatsapp className="w-4 h-4" />} Conectar un número nuevo
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => conectarPagina()} disabled={!!ocupado} className="px-4 py-2.5 rounded-xl bg-[#0866FF] hover:bg-[#0657d9] text-white text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2">
          {ocupado === "pagina" ? girando : <IconoMessenger className="w-4 h-4" />} Conectar con Facebook
        </button>
      )}

      {canal === "whatsapp" && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          <b>Ya uso WhatsApp Business:</b> seguís usando la app en el celular y los mensajes entran también acá (abrila al menos cada 14 días). Si el número está en el WhatsApp común, primero pasalo a WhatsApp Business: es gratis y guarda los chats.
        </p>
      )}

      {paginas && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Elegiste varias páginas. ¿Cuál es la de tu negocio?</p>
          <div className="flex flex-wrap gap-2">
            {paginas.lista.map((p) => (
              <button key={p.id} type="button" disabled={!!ocupado} onClick={() => conectarPagina({ eleccion: paginas.eleccion, pageId: p.id })} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-white/20 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50">
                {p.nombre}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
