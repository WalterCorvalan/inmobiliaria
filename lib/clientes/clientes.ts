// Clientes de la inmobiliaria (28/12/2026, traído de Pfaffen y adaptado): una ficha por persona, sea comprador, inquilino,
// propietario o inversor, con todo lo que pasó con ella en un solo lugar. No hay tabla nueva: usa `clientes` (la columna
// `tipo` guarda el rol) y arma el historial cruzando charlas, visitas, reservas, operaciones y contratos.

export const ROLES_CLIENTE = ["Comprador", "Inquilino", "Propietario", "Inversor"] as const;
export type RolCliente = (typeof ROLES_CLIENTE)[number] | "Interesado";

/** Rol que se muestra: lo cargado en `tipo`, o "Interesado" (el valor viejo "Regular" y cualquier otro). */
export function rolDeCliente(tipo: string | null | undefined): RolCliente {
  return (ROLES_CLIENTE as readonly string[]).includes(tipo ?? "") ? (tipo as RolCliente) : "Interesado";
}

export interface ClienteFicha {
  id: string;
  nombre: string;
  apellido?: string | null;
  telefono?: string | null;
  email?: string | null;
  tipo?: string | null;
  origen?: string | null;
  vendedor_id?: string | null;
  observaciones?: string | null;
  ultimo_contacto?: string | null;
  proximo_contacto?: string | null;
  proxima_accion?: string | null;
  created_at: string;
  deleted_at?: string | null;
}

export const nombreCompleto = (c: Pick<ClienteFicha, "nombre" | "apellido">) => [c.nombre, c.apellido].filter(Boolean).join(" ").trim();

/** Solo los números del teléfono. */
export const soloDigitos = (t: string | null | undefined) => (t ?? "").replace(/\D/g, "");

/** Mismo teléfono aunque uno tenga el 54 9 adelante y el otro no: se comparan los últimos 10 números. */
export function mismoTelefono(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = soloDigitos(a), y = soloDigitos(b);
  if (x.length < 8 || y.length < 8) return false;
  return x.slice(-10) === y.slice(-10);
}

const normalizar = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Mismo nombre completo, sin importar tildes ni mayúsculas. */
export const mismoNombre = (a: string | null | undefined, b: string | null | undefined) => !!normalizar(a) && normalizar(a) === normalizar(b);

/** Busca por nombre, teléfono o mail. */
export function coincideBusqueda(c: ClienteFicha, texto: string): boolean {
  const q = normalizar(texto);
  if (!q) return true;
  const digitos = soloDigitos(texto);
  return normalizar(nombreCompleto(c)).includes(q) || normalizar(c.email).includes(q) || (digitos.length >= 3 && soloDigitos(c.telefono).includes(digitos));
}

export type TipoEvento = "charla" | "visita" | "reserva" | "operacion" | "contrato" | "alta";
export interface EventoHistorial { fecha: string; tipo: TipoEvento; titulo: string; detalle: string | null; href: string | null }

export interface FuentesHistorial {
  charlas?: { id: string; canal: string; cliente_id?: string | null; telefono?: string | null; last_message_at?: string | null; created_at: string; resumen?: string | null }[];
  visitas?: { id: string; cliente_id?: string | null; telefono_cliente?: string | null; fecha_visita: string; horario_visita?: string | null; estado: string; propiedad?: string | null }[];
  reservas?: { id: string; cliente_nombre: string; cliente_telefono?: string | null; fecha: string; estado: string; propiedad?: string | null }[];
  operaciones?: { id: string; cliente_nombre: string; cliente_telefono?: string | null; fecha: string; tipo: string; propiedad_descripcion?: string | null }[];
  contratos?: { id: string; inquilino_nombre: string; inquilino_telefono?: string | null; propietario_nombre?: string | null; propietario_telefono?: string | null; fecha_inicio: string; propiedad?: string | null }[];
}

const CANAL_TEXTO: Record<string, string> = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", rodi: "Chat de la web", manual: "Oficina" };

/** Es la misma persona: por id del cliente, por teléfono o (si no hay teléfono) por nombre completo. */
function esElCliente(c: ClienteFicha, d: { cliente_id?: string | null; telefono?: string | null; nombre?: string | null }): boolean {
  if (d.cliente_id && d.cliente_id === c.id) return true;
  if (mismoTelefono(c.telefono, d.telefono)) return true;
  return !!d.nombre && mismoNombre(nombreCompleto(c), d.nombre);
}

/** Todo lo que pasó con el cliente, de lo más nuevo a lo más viejo. */
export function historialCliente(c: ClienteFicha, f: FuentesHistorial): EventoHistorial[] {
  const ev: EventoHistorial[] = [{ fecha: c.created_at, tipo: "alta", titulo: "Se cargó el cliente", detalle: c.origen ? `Vino por ${c.origen}` : null, href: null }];
  for (const ch of f.charlas ?? []) {
    if (!esElCliente(c, { cliente_id: ch.cliente_id, telefono: ch.telefono })) continue;
    ev.push({ fecha: ch.last_message_at || ch.created_at, tipo: "charla", titulo: `Charla por ${CANAL_TEXTO[ch.canal] ?? ch.canal}`, detalle: ch.resumen?.split("\n")[0] ?? null, href: `/panel/leads?lead=${ch.id}&origen=${ch.canal}` });
  }
  for (const v of f.visitas ?? []) {
    if (!esElCliente(c, { cliente_id: v.cliente_id, telefono: v.telefono_cliente })) continue;
    ev.push({ fecha: `${v.fecha_visita}T${(v.horario_visita || "12:00").slice(0, 5)}:00`, tipo: "visita", titulo: `Visita ${v.estado.toLowerCase()}`, detalle: v.propiedad ?? null, href: "/panel/visitas" });
  }
  for (const r of f.reservas ?? []) {
    if (!esElCliente(c, { telefono: r.cliente_telefono, nombre: r.cliente_nombre })) continue;
    ev.push({ fecha: `${r.fecha}T12:00:00`, tipo: "reserva", titulo: `Reserva ${r.estado}`, detalle: r.propiedad ?? null, href: "/panel/reservas" });
  }
  for (const o of f.operaciones ?? []) {
    if (!esElCliente(c, { telefono: o.cliente_telefono, nombre: o.cliente_nombre })) continue;
    ev.push({ fecha: `${o.fecha}T12:00:00`, tipo: "operacion", titulo: o.tipo === "venta" ? "Compró" : "Alquiló", detalle: o.propiedad_descripcion ?? null, href: "/panel/operaciones" });
  }
  for (const k of f.contratos ?? []) {
    const inquilino = esElCliente(c, { telefono: k.inquilino_telefono, nombre: k.inquilino_nombre });
    const duenio = !inquilino && esElCliente(c, { telefono: k.propietario_telefono, nombre: k.propietario_nombre });
    if (!inquilino && !duenio) continue;
    ev.push({ fecha: `${k.fecha_inicio}T12:00:00`, tipo: "contrato", titulo: inquilino ? "Contrato de alquiler (inquilino)" : "Contrato de alquiler (dueño)", detalle: k.propiedad ?? null, href: "/panel/alquileres" });
  }
  return ev.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Días desde el último contacto (null si nunca). */
export function diasSinContacto(ultimo: string | null | undefined, ahora: Date = new Date()): number | null {
  if (!ultimo) return null;
  return Math.max(0, Math.floor((ahora.getTime() - new Date(ultimo).getTime()) / 86_400_000));
}
