// Tasaciones (13/12/2026): dueños que quieren vender o alquilar su propiedad. En Automotora son los "usados ofrecidos" y
// las consignaciones del CRM de Pfaffen; en una inmobiliaria es como entra la cartera nueva (captación). Pueden venir del bot
// (intención TASACION), de la web o cargadas a mano. Con el valor de mercado se arma el rango de tasación.
// Funciones puras con test; la pantalla es app/panel/tasaciones.

export const ESTADOS_TASACION = ["nueva", "visita", "tasada", "captada", "perdida"] as const;
export type EstadoTasacion = (typeof ESTADOS_TASACION)[number];
export const ESTADO_TASACION_LABEL: Record<EstadoTasacion, string> = {
  nueva: "Nueva", visita: "Visita agendada", tasada: "Tasada", captada: "Captada", perdida: "Perdida",
};

export interface Tasacion {
  id: string;
  propietario_nombre: string;
  propietario_telefono: string | null;
  tipo: string;
  operacion: "venta" | "alquiler" | "temporario";
  direccion: string | null;
  barrio: string | null;
  ciudad: string | null;
  ambientes: number | null;
  superficie: number | null;
  detalle: string | null;
  valor_desde: number | null;
  valor_hasta: number | null;
  valor_sugerido: number | null;
  moneda: "USD" | "ARS";
  estado: EstadoTasacion;
  fecha_visita: string | null;
  canal_origen: string | null;
  conversacion_id: string | null;
  propiedad_id: string | null;
  asesor_id: string | null;
  created_at: string;
}

/** Números de arriba: abiertas, para tasar, tasadas sin respuesta y cuántas se captaron (y qué % de las cerradas). */
export function resumenTasaciones(lista: Pick<Tasacion, "estado" | "created_at">[], hoy = new Date(), dias = 30) {
  const desde = hoy.getTime() - dias * 86_400_000;
  const n = (e: EstadoTasacion) => lista.filter((t) => t.estado === e).length;
  const captadas = n("captada"), perdidas = n("perdida");
  return {
    abiertas: lista.filter((t) => t.estado !== "captada" && t.estado !== "perdida").length,
    paraTasar: n("nueva") + n("visita"),
    tasadas: n("tasada"),
    captadas,
    nuevasDelMes: lista.filter((t) => Date.parse(t.created_at) >= desde).length,
    captacionPct: captadas + perdidas > 0 ? Math.round((captadas / (captadas + perdidas)) * 100) : null,
  };
}

/** Siguiente paso de cada tasación (lo que se muestra en la tarjeta). */
export function siguientePaso(t: Pick<Tasacion, "estado" | "fecha_visita" | "valor_sugerido">): string {
  switch (t.estado) {
    case "nueva": return "Llamar y agendar la visita";
    case "visita": return t.fecha_visita ? "Visitar y medir la propiedad" : "Ponerle fecha a la visita";
    case "tasada": return t.valor_sugerido ? "Mandar la tasación y pedir la autorización de venta" : "Cargar el valor de la tasación";
    case "captada": return "Cargarla en Propiedades y publicarla";
    default: return "Sin acciones";
  }
}

/** Mensaje de WhatsApp para el dueño con el resultado de la tasación. */
export function textoTasacion(t: Pick<Tasacion, "propietario_nombre" | "operacion" | "direccion" | "barrio" | "valor_desde" | "valor_hasta" | "moneda">, inmobiliaria: string): string | null {
  if (!t.valor_desde || !t.valor_hasta) return null;
  const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
  const m = (n: number) => (t.moneda === "USD" ? `USD ${miles.format(n)}` : `$${miles.format(n)}`);
  const nombre = t.propietario_nombre.trim().split(/\s+/)[0] || "";
  const donde = [t.direccion, t.barrio].filter(Boolean).join(", ");
  return [
    `¡Hola${nombre ? ` ${nombre}` : ""}! Te paso la tasación de ${inmobiliaria}${donde ? ` para tu propiedad de ${donde}` : ""}:`,
    "",
    `${t.operacion === "venta" ? "Valor de venta" : "Valor de alquiler por mes"}: entre ${m(t.valor_desde)} y ${m(t.valor_hasta)}.`,
    "Lo armamos con lo que se publica hoy en la zona por metro cuadrado y con lo que vimos en la visita.",
    "¿Te parece si la publicamos? Te explico cómo trabajamos.",
  ].join("\n");
}
