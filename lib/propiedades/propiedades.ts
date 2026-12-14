// Propiedades: nombres, formatos y filtros. Funciones puras (sin base ni pantalla), usables en el servidor y en el navegador.
// La tabla es `propiedades` (migraciones/sql_009_propiedades.sql).

export const TIPOS = ["departamento", "casa", "ph", "local", "oficina", "terreno", "cochera", "otro"] as const;
export const OPERACIONES = ["venta", "alquiler", "temporario"] as const;
export const ESTADOS = ["disponible", "reservada", "vendida", "alquilada", "pausada"] as const;
export const MONEDAS = ["USD", "ARS"] as const;
// Cada cuánto se cobra un alquiler temporario (sql_013). Los alquileres comunes son siempre por mes.
export const PERIODOS = ["noche", "semana", "mes"] as const;
/** Tope de fotos por propiedad (también lo controla la base, sql_013). */
export const MAX_FOTOS = 20;

export type TipoPropiedad = (typeof TIPOS)[number];
export type Operacion = (typeof OPERACIONES)[number];
export type EstadoPropiedad = (typeof ESTADOS)[number];
export type Moneda = (typeof MONEDAS)[number];
export type PeriodoPrecio = (typeof PERIODOS)[number];

export const TIPO_LABEL: Record<TipoPropiedad, string> = {
  departamento: "Departamento", casa: "Casa", ph: "PH", local: "Local", oficina: "Oficina", terreno: "Terreno", cochera: "Cochera", otro: "Otro",
};
// Plural para las pestañas ("Departamentos", "Locales").
export const TIPO_PLURAL: Record<TipoPropiedad, string> = {
  departamento: "Departamentos", casa: "Casas", ph: "PHs", local: "Locales", oficina: "Oficinas", terreno: "Terrenos", cochera: "Cocheras", otro: "Otros",
};
export const OPERACION_LABEL: Record<Operacion, string> = { venta: "Venta", alquiler: "Alquiler", temporario: "Temporario" };
export const PERIODO_LABEL: Record<PeriodoPrecio, string> = { noche: "Por noche", semana: "Por semana", mes: "Por mes" };
/** Las que se alquilan (común o temporario): cuentan juntas en "En alquiler" y en las operaciones cerradas. */
export const esAlquiler = (o: Operacion): boolean => o === "alquiler" || o === "temporario";
export const ESTADO_LABEL: Record<EstadoPropiedad, string> = {
  disponible: "Disponible", reservada: "Reservada", vendida: "Vendida", alquilada: "Alquilada", pausada: "Pausada",
};

export interface FotoPropiedad { id: string; url: string; orden: number; es_portada: boolean }

export interface Propiedad {
  id: string;
  codigo: string | null;
  titulo: string;
  tipo: TipoPropiedad;
  operacion: Operacion;
  estado: EstadoPropiedad;
  precio: number | null;
  moneda: Moneda;
  expensas: number | null;
  /** Solo temporario: noche, semana o mes. Vacío = por mes. */
  precio_periodo?: PeriodoPrecio | null;
  direccion: string | null;
  barrio: string | null;
  ciudad: string | null;
  ambientes: number | null;
  dormitorios: number | null;
  banos: number | null;
  cocheras: number | null;
  superficie_total: number | null;
  superficie_cubierta: number | null;
  descripcion: string | null;
  sucursal_id: string | null;
  asesor_id: string | null;
  created_at: string;
  propiedad_fotos?: FotoPropiedad[] | null;
  // Ficha completa (sql_018, 13/12/2026). Opcionales: antes de correr la migración no vienen.
  antiguedad?: number | null;
  superficie_descubierta?: number | null;
  piso?: string | null;
  orientacion?: string | null;
  comodidades?: string[] | null;
  apto_credito?: boolean | null;
  apto_profesional?: boolean | null;
  acepta_mascotas?: boolean | null;
  link_aviso?: string | null;
}

/** Comodidades que se marcan en la ficha (lo que más se pregunta en los portales). */
export const COMODIDADES = ["Balcón", "Terraza", "Patio", "Jardín", "Parrilla", "Pileta", "Laundry", "SUM", "Gimnasio", "Seguridad 24 h", "Ascensor", "Aire acondicionado", "Calefacción central", "Amoblado", "Baulera", "Luminoso"] as const;
export const ORIENTACIONES = ["Frente", "Contrafrente", "Interno", "Lateral"] as const;

/** Lo que se muestra en la ficha además de lo básico: "Apto crédito", "A estrenar", "Piso 4", "Frente". */
export function etiquetasFicha(p: Pick<Propiedad, "antiguedad" | "piso" | "orientacion" | "apto_credito" | "apto_profesional" | "acepta_mascotas" | "comodidades">): string[] {
  const out: string[] = [];
  if (p.apto_credito) out.push("Apto crédito");
  if (p.apto_profesional) out.push("Apto profesional");
  if (p.acepta_mascotas) out.push("Acepta mascotas");
  if (p.antiguedad === 0) out.push("A estrenar");
  else if (typeof p.antiguedad === "number") out.push(`${p.antiguedad} ${p.antiguedad === 1 ? "año" : "años"} de antigüedad`);
  if (p.piso?.trim()) out.push(/^\d+$/.test(p.piso.trim()) ? `Piso ${p.piso.trim()}` : p.piso.trim());
  if (p.orientacion?.trim()) out.push(p.orientacion.trim());
  return [...out, ...(p.comodidades ?? [])];
}

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** "USD 148.000" en venta; "$ 780.000" + "/mes" en alquiler; temporario "/noche", "/semana" o "/mes". Sin precio: "Consultar". */
export function formatearPrecio(p: Pick<Propiedad, "precio" | "moneda" | "operacion"> & { precio_periodo?: PeriodoPrecio | null }): { monto: string; sufijo: string } {
  const sufijo = p.operacion === "venta" ? "" : p.operacion === "temporario" ? `/${p.precio_periodo || "mes"}` : "/mes";
  if (p.precio === null || p.precio === undefined || Number(p.precio) <= 0) return { monto: "Consultar", sufijo: "" };
  const n = miles.format(Number(p.precio));
  return { monto: p.moneda === "USD" ? `USD ${n}` : `$ ${n}`, sufijo };
}

/** Datos cortos de la ficha: "2 amb.", "1 baño", "48 m²". Solo los que están cargados. */
export function especificaciones(p: Pick<Propiedad, "ambientes" | "banos" | "cocheras" | "superficie_total" | "superficie_cubierta">): string[] {
  const out: string[] = [];
  if (p.ambientes) out.push(`${p.ambientes} amb.`);
  if (p.banos) out.push(p.banos === 1 ? "1 baño" : `${p.banos} baños`);
  if (p.cocheras) out.push(p.cocheras === 1 ? "1 cochera" : `${p.cocheras} cocheras`);
  const m2 = p.superficie_cubierta || p.superficie_total;
  if (m2) out.push(`${miles.format(Number(m2))} m²`);
  return out;
}

/** "Honduras 4800, Palermo". Con lo que haya. */
export function ubicacion(p: Pick<Propiedad, "direccion" | "barrio" | "ciudad">): string {
  return [p.direccion, p.barrio || p.ciudad].filter(Boolean).join(", ");
}

/** La foto de portada: la marcada, o la primera por orden. Sin fotos: null. */
export function fotoPortada(p: Pick<Propiedad, "propiedad_fotos">): string | null {
  const fotos = [...(p.propiedad_fotos || [])].sort((a, b) => a.orden - b.orden);
  return (fotos.find((f) => f.es_portada) || fotos[0])?.url ?? null;
}

export interface FiltroPropiedades { tipo?: TipoPropiedad | "todas"; operacion?: Operacion | "todas"; estado?: EstadoPropiedad | "todas"; texto?: string }

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filtrarPropiedades<T extends Propiedad>(lista: T[], f: FiltroPropiedades): T[] {
  const texto = f.texto ? sinTildes(f.texto.trim()) : "";
  return lista.filter((p) => {
    if (f.tipo && f.tipo !== "todas" && p.tipo !== f.tipo) return false;
    if (f.operacion && f.operacion !== "todas" && p.operacion !== f.operacion) return false;
    if (f.estado && f.estado !== "todas" && p.estado !== f.estado) return false;
    if (texto) {
      const pajar = sinTildes([p.titulo, p.codigo, p.direccion, p.barrio, p.ciudad].filter(Boolean).join(" "));
      if (!pajar.includes(texto)) return false;
    }
    return true;
  });
}

/** Cuántas hay de cada tipo, para los números de las pestañas. */
export function contarPorTipo(lista: Pick<Propiedad, "tipo">[]): Record<TipoPropiedad, number> {
  const c = Object.fromEntries(TIPOS.map((t) => [t, 0])) as Record<TipoPropiedad, number>;
  for (const p of lista) c[p.tipo] = (c[p.tipo] || 0) + 1;
  return c;
}

/** Resumen para la fila de números de arriba. */
export function resumenCartera(lista: Pick<Propiedad, "estado" | "operacion">[]) {
  const activas = lista.filter((p) => p.estado === "disponible" || p.estado === "reservada");
  return {
    total: lista.length,
    disponibles: lista.filter((p) => p.estado === "disponible").length,
    reservadas: lista.filter((p) => p.estado === "reservada").length,
    enVenta: activas.filter((p) => p.operacion === "venta").length,
    enAlquiler: activas.filter((p) => esAlquiler(p.operacion)).length,
  };
}

/** Días que lleva publicada la propiedad (desde que se cargó). */
export function diasPublicada(createdAt: string | null | undefined, ahora: number = Date.now()): number {
  if (!createdAt) return 0;
  const t = new Date(createdAt).getTime();
  return Number.isFinite(t) ? Math.max(0, Math.floor((ahora - t) / 86_400_000)) : 0;
}

/** Antigüedad de la publicación como en el Stock del panel completo: verde hasta 45 días, amarillo hasta 90, rojo desde 90. */
export const DIAS_SIN_MOVIMIENTO = 90;
export function antiguedad(dias: number): "ok" | "atencion" | "estancada" {
  return dias >= DIAS_SIN_MOVIMIENTO ? "estancada" : dias >= 45 ? "atencion" : "ok";
}

// --- Fotos de una propiedad (hasta MAX_FOTOS). Funciones puras: las usa el formulario y se prueban sin pantalla. ---

/** Tipos de archivo que se aceptan al subir, con la extensión que se guarda. */
export const TIPOS_FOTO: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** Tope del archivo que se elige (antes de achicarlo en el navegador). */
export const MAX_MB_FOTO = 15;

/** Una foto mientras se edita: las ya guardadas llevan su id; las nuevas, no. */
export interface FotoEnEdicion { id?: string; url: string }

/** Las fotos guardadas en el orden en que se muestran, con la portada primero. */
export function fotosOrdenadas(p: Pick<Propiedad, "propiedad_fotos">): FotoEnEdicion[] {
  const fotos = [...(p.propiedad_fotos || [])].sort((a, b) => a.orden - b.orden);
  const i = fotos.findIndex((f) => f.es_portada);
  if (i > 0) fotos.unshift(...fotos.splice(i, 1));
  return fotos.map((f) => ({ id: f.id, url: f.url }));
}

/** Mueve una foto a otra posición. La primera es la portada. */
export function moverFoto<T>(lista: T[], desde: number, hasta: number): T[] {
  if (desde === hasta || desde < 0 || desde >= lista.length || hasta < 0 || hasta >= lista.length) return lista;
  const copia = [...lista];
  const [f] = copia.splice(desde, 1);
  copia.splice(hasta, 0, f);
  return copia;
}

/** Cuántas fotos más entran. */
export const lugarParaFotos = (cantidad: number): number => Math.max(0, MAX_FOTOS - cantidad);

/** Revisa una dirección de foto pegada a mano. Devuelve el error para mostrar, o null si está bien. */
export function errorUrlFoto(url: string): string | null {
  const u = url.trim();
  if (!u) return "Pegá la dirección de la foto.";
  if (!/^https:\/\/[^\s]+$/i.test(u)) return "La dirección tiene que empezar con https://.";
  return null;
}

/** Lo que hay que hacer en la base para pasar de las fotos guardadas a las de la pantalla. */
export function cambiosDeFotos(antes: FotoEnEdicion[], despues: FotoEnEdicion[]): {
  borrar: string[]; actualizar: { id: string; orden: number; es_portada: boolean }[]; agregar: { url: string; orden: number; es_portada: boolean }[];
} {
  const quedan = new Set(despues.map((f) => f.id).filter(Boolean));
  return {
    borrar: antes.map((f) => f.id!).filter((id) => id && !quedan.has(id)),
    actualizar: despues.flatMap((f, orden) => (f.id ? [{ id: f.id, orden, es_portada: orden === 0 }] : [])),
    agregar: despues.flatMap((f, orden) => (f.id ? [] : [{ url: f.url, orden, es_portada: orden === 0 }])),
  };
}
