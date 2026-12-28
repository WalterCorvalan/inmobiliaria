// Planes Básico y Pro (precios aprobados por Walter: $ 79.900 y $ 149.900 por mes, solo en pesos y abono mensual fijo, nunca comisión por
// operación). Por ahora es informativo: la demo muestra todo (como el Pro) y marca con "Pro" lo que no trae el Básico. Que el
// panel apague de verdad lo del Pro según el plan de cada inmobiliaria queda para la fase 2 (cuando se cobre la suscripción).

export type Plan = "basico" | "pro";

export const PLANES: Record<Plan, { nombre: string; precioMensual: number; para: string; vendedores: number }> = {
  basico: { nombre: "Básico", precioMensual: 79_900, para: "Para arrancar: WhatsApp, propiedades y visitas", vendedores: 2 },
  pro: { nombre: "Pro", precioMensual: 149_900, para: "Todos los canales, la plata y más asesores", vendedores: 6 },
};

export interface Funcion { grupo: string; nombre: string; detalle: string; basico: boolean | string; pro: boolean | string }

export const FUNCIONES: Funcion[] = [
  { grupo: "Canales", nombre: "WhatsApp con bot", detalle: "Responde, ofrece propiedades de tu cartera y agenda visitas", basico: true, pro: true },
  { grupo: "Canales", nombre: "Instagram y Messenger", detalle: "Los mensajes directos, con el mismo bot", basico: false, pro: true },
  { grupo: "Canales", nombre: "Chat de la web", detalle: "Un chat para pegar en tu página", basico: false, pro: true },
  { grupo: "Ventas", nombre: "Leads", detalle: "Todos los interesados en una lista, con temperatura", basico: true, pro: true },
  { grupo: "Ventas", nombre: "Visitas", detalle: "Agenda de la semana y recordatorios", basico: true, pro: true },
  { grupo: "Ventas", nombre: "Reservas y operaciones", detalle: "Cargar cada reserva y cada venta o alquiler cerrado", basico: true, pro: true },
  { grupo: "Ventas", nombre: "Clientes", detalle: "Una ficha por persona (comprador, inquilino o dueño) con todo lo que pasó con ella", basico: true, pro: true },
  { grupo: "Ventas", nombre: "Recontactos", detalle: "La gente que consultó y se enfrió, para volver a escribirle con un toque", basico: true, pro: true },
  { grupo: "Ventas", nombre: "Mi día", detalle: "Cada asesor ve lo suyo de hoy: visitas, tareas y charlas sin responder", basico: true, pro: true },
  { grupo: "Ventas", nombre: "Papeles de la operación", detalle: "Qué falta para firmar cada venta o alquiler, con vencimientos y gastos", basico: false, pro: true },
  { grupo: "Ventas", nombre: "Crédito hipotecario", detalle: "Historial del cliente en el BCRA, simulador UVA en varios bancos y si califica", basico: false, pro: true },
  { grupo: "Ventas", nombre: "Desde los chats", detalle: "Visitas, tasaciones, búsquedas y presupuestos que arma el bot, en una lista", basico: false, pro: true },
  { grupo: "Ventas", nombre: "Presupuestos", detalle: "Cuánto necesita el cliente en total (honorarios, escribano, sellos o depósito) para mandar por WhatsApp", basico: false, pro: true },
  { grupo: "Ventas", nombre: "Seguimiento y tareas", detalle: "Embudo, tareas por lead y resumen de la IA", basico: false, pro: true },
  { grupo: "Cartera", nombre: "Propiedades", detalle: "Venta y alquiler con fotos, precio y estado", basico: true, pro: true },
  { grupo: "Cartera", nombre: "Ficha y valor de mercado", detalle: "Ficha completa, precio por m² contra las parecidas y traer los datos de un aviso con el link", basico: true, pro: true },
  { grupo: "Cartera", nombre: "Tasaciones", detalle: "Valor sugerido comparando con tu cartera y la propiedad cargada si la tomás", basico: false, pro: true },
  { grupo: "Cartera", nombre: "Marketing", detalle: "De dónde vienen los clientes, costo por lead y el aviso de cada propiedad listo para publicar", basico: false, pro: true },
  { grupo: "Cartera", nombre: "Alquileres con ajuste por IPC", detalle: "Contratos, cuándo toca cada ajuste, el monto nuevo con el IPC del INDEC y el aviso al inquilino", basico: false, pro: true },
  { grupo: "Cartera", nombre: "Finanzas", detalle: "Lo que entra y sale en dólares y pesos, y los honorarios", basico: false, pro: true },
  { grupo: "Equipo", nombre: "Comisiones", detalle: "Cuánto le toca a cada asesor por operación y en el mes", basico: false, pro: true },
  { grupo: "Equipo", nombre: "Reportes", detalle: "Ranking de asesores, de qué canal vienen las operaciones y mes contra mes", basico: false, pro: true },
  { grupo: "Equipo", nombre: "Asesores", detalle: "Usuarios del panel", basico: "Hasta 2", pro: "Hasta 6" },
  { grupo: "Equipo", nombre: "Oficinas", detalle: "Más de una oficina", basico: "1", pro: "Varias" },
];

/** Módulos del menú que vienen solo en el Pro (se marcan con la etiqueta "Pro"). */
export const MODULOS_PRO: ReadonlySet<string> = new Set(["instagram", "messenger", "rodi", "finanzas", "credito", "alquileres", "desde-chats", "presupuestos", "tasaciones", "marketing", "comisiones", "papeles", "reportes"]);

export function moduloEnPlan(modulo: string | undefined, plan: Plan): boolean {
  return plan === "pro" || !modulo || !MODULOS_PRO.has(modulo);
}

/** "$ 79.900" */
export function precioTexto(n: number): string {
  return `$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(n)}`;
}
