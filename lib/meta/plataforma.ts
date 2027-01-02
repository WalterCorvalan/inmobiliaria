// App de Meta de la plataforma (la de AppsYa, una sola para todos los clientes).
// Con ella cada empresa conecta sus cuentas con un botón, sin crear su propia app de Meta.
// Los datos salen de variables del servidor (Cloudflare → Settings → Variables and Secrets):
//   META_APP_ID, META_APP_SECRET              app de Meta de AppsYa
//   META_CONFIG_WHATSAPP                      configuración del alta de WhatsApp (Inicio de sesión con Facebook para empresas → Configuraciones)
//   META_CONFIG_PAGINAS                       configuración para elegir la página de Facebook (Messenger)
//   INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET    ID y secreto de Instagram de esa misma app (caso de uso de Instagram → Configuración de la API)
// Si una empresa cargó su propia app a mano (modo avanzado), se usa la suya.

import { createHmac } from "node:crypto";

const GRAPH = process.env.META_GRAPH_BASE_URL ?? "https://graph.facebook.com";
const VERSION = process.env.META_GRAPH_API_VERSION ?? "v25.0";

export type Plataforma = { appId: string; secreto: string; configWhatsapp: string; configPaginas: string; igAppId: string; igSecreto: string };

const leer = (nombre: string) => (process.env[nombre] ?? "").trim();

export function plataforma(): Plataforma {
  return {
    appId: leer("META_APP_ID"),
    secreto: leer("META_APP_SECRET"),
    configWhatsapp: leer("META_CONFIG_WHATSAPP"),
    configPaginas: leer("META_CONFIG_PAGINAS"),
    igAppId: leer("INSTAGRAM_APP_ID"),
    igSecreto: leer("INSTAGRAM_APP_SECRET"),
  };
}

/** Lo que el navegador necesita para abrir la ventana de Meta (nada secreto). */
export function datosPublicosDeLaPlataforma() {
  const p = plataforma();
  return {
    appId: p.appId || null,
    whatsapp: !!(p.appId && p.secreto && p.configWhatsapp) ? p.configWhatsapp : null,
    paginas: !!(p.appId && p.secreto && p.configPaginas) ? p.configPaginas : null,
    instagram: !!(p.igAppId && p.igSecreto),
  };
}

/** Secretos con los que Meta firma lo que llega por la app de la plataforma. */
export function secretosDePlataforma(): string[] {
  const p = plataforma();
  return [p.secreto, p.igSecreto].filter((s) => !!s);
}

async function pedir<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || data?.error_message || `Meta respondió ${res.status}`);
  return data as T;
}

/** Cambia el código que devuelve la ventana de Meta por un permiso (token) del cliente. */
export async function canjearCodigo(code: string): Promise<string> {
  const { appId, secreto } = plataforma();
  const q = new URLSearchParams({ client_id: appId, client_secret: secreto, code });
  const r = await pedir<{ access_token?: string }>(`${GRAPH}/${VERSION}/oauth/access_token?${q}`);
  if (!r.access_token) throw new Error("Meta no devolvió el permiso.");
  return r.access_token;
}

/** Pasa un permiso de usuario de corta duración a uno largo (así los de las páginas no vencen). */
export async function tokenLargo(token: string): Promise<string> {
  const { appId, secreto } = plataforma();
  const q = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: appId, client_secret: secreto, fb_exchange_token: token });
  const r = await pedir<{ access_token?: string }>(`${GRAPH}/${VERSION}/oauth/access_token?${q}`);
  return r.access_token || token;
}

/** Suscribe la app a la cuenta de WhatsApp del cliente y manda sus mensajes directo a la dirección de su empresa. */
export async function suscribirWhatsapp(wabaId: string, token: string, direccion: string, verifyToken: string): Promise<void> {
  await pedir(`${GRAPH}/${VERSION}/${wabaId}/subscribed_apps`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ override_callback_uri: direccion, verify_token: verifyToken }),
  });
}

/** Número y nombre verificado, para mostrarle al cliente que quedó bien. */
export async function datosDelNumero(phoneNumberId: string, token: string): Promise<{ numero: string; nombre: string }> {
  const r = await pedir<{ display_phone_number?: string; verified_name?: string }>(`${GRAPH}/${VERSION}/${phoneNumberId}?fields=display_phone_number,verified_name`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { numero: r.display_phone_number ?? "", nombre: r.verified_name ?? "" };
}

export type Pagina = { id: string; name: string; access_token: string };

/** Páginas de Facebook que el cliente eligió en la ventana de Meta, con su permiso. */
export async function paginasDelCliente(userToken: string): Promise<Pagina[]> {
  const r = await pedir<{ data?: Pagina[] }>(`${GRAPH}/${VERSION}/me/accounts?fields=id,name,access_token&limit=50`, {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  return (r.data ?? []).filter((p) => p.id && p.access_token);
}

/** Sin esto la página queda conectada pero Meta no manda los mensajes. */
export async function suscribirPagina(pageId: string, pageToken: string): Promise<void> {
  const q = new URLSearchParams({ subscribed_fields: "messages,message_echoes,message_reads" });
  await pedir(`${GRAPH}/${VERSION}/${pageId}/subscribed_apps?${q}`, { method: "POST", headers: { Authorization: `Bearer ${pageToken}` } });
}

/** Renueva el permiso de Instagram por otros 60 días. */
export async function renovarTokenInstagram(token: string): Promise<string> {
  const q = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const r = await pedir<{ access_token?: string }>(`https://graph.instagram.com/refresh_access_token?${q}`);
  if (!r.access_token) throw new Error("Instagram no devolvió el permiso renovado.");
  return r.access_token;
}

/** ID de la cuenta profesional de Instagram (el mismo que usa Meta en los avisos que manda). */
export async function idProfesionalInstagram(token: string): Promise<string | null> {
  try {
    const r = await pedir<{ user_id?: string | number }>(`https://graph.instagram.com/${VERSION}/me?fields=user_id`, { headers: { Authorization: `Bearer ${token}` } });
    return r.user_id ? String(r.user_id) : null;
  } catch {
    return null;
  }
}

/** Firma un cuerpo como lo firma Meta (cabecera x-hub-signature-256). */
export function firmarComoMeta(secreto: string, cuerpo: string): string {
  return "sha256=" + createHmac("sha256", secreto).update(cuerpo).digest("hex");
}
