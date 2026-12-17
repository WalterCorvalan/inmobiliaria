// Datos de ejemplo del MODO DEMO de la inmobiliaria (todo inventado). Lo común (equipo, leads, charlas, avisos) se arma en
// lib/demo/datosComunes.ts; acá van el negocio, las charlas de ejemplo, las propiedades y las visitas.
import { informeDemo, CUITS_DEMO } from "@/lib/credito/demo";
import { resumirInforme } from "@/lib/credito/bcra";
import { precalificar, type Empleo } from "@/lib/credito/hipotecario";
import { BANCOS_EJEMPLO, SUPUESTOS_EJEMPLO } from "@/lib/credito/bancos";
import { INDICES_IPC, sumarMes } from "@/lib/alquileres/ipc";
import { calcularAjuste, fechasDeAjuste, hoyAR, type Ajuste, type Contrato } from "@/lib/alquileres/alquileres";
import { armarDatosDemo, enDias, fechaISO, haceMin, idFijo, EMPRESA_DEMO, USUARIO_DEMO, type RubroDatosDemo } from "./datosComunes";

type P = [codigo: string, titulo: string, tipo: string, operacion: "venta" | "alquiler" | "temporario", precio: number, moneda: "USD" | "ARS", expensas: number | null, barrio: string, ciudad: string, amb: number | null, dorm: number | null, banos: number | null, coch: number, sup: number, estado: string, oficina: number, asesor: number];

const PROPIEDADES: P[] = [
  ["A101", "Monoambiente con balcón cerca del subte", "departamento", "alquiler", 520000, "ARS", 85000, "Belgrano", "CABA", 1, 0, 1, 0, 32, "disponible", 0, 1],
  ["A102", "2 ambientes luminoso con cocina separada", "departamento", "alquiler", 690000, "ARS", 110000, "Belgrano", "CABA", 2, 1, 1, 0, 48, "reservada", 0, 1],
  ["A103", "3 ambientes con cochera y amenities", "departamento", "alquiler", 1050000, "ARS", 190000, "Núñez", "CABA", 3, 2, 2, 1, 72, "disponible", 0, 2],
  ["A104", "PH 2 ambientes con patio propio", "ph", "alquiler", 640000, "ARS", null, "Villa Urquiza", "CABA", 2, 1, 1, 0, 55, "disponible", 0, 2],
  ["A107", "Casa 3 ambientes con jardín y parrilla", "casa", "alquiler", 750000, "ARS", null, "Banfield", "Lomas de Zamora", 3, 2, 1, 1, 110, "alquilada", 1, 3],
  ["V201", "2 ambientes con balcón al frente, apto crédito", "departamento", "venta", 118000, "USD", 95000, "Belgrano", "CABA", 2, 1, 1, 0, 50, "disponible", 0, 1],
  ["V202", "3 ambientes con cochera y baulera", "departamento", "venta", 215000, "USD", 160000, "Núñez", "CABA", 3, 2, 2, 1, 80, "disponible", 0, 2],
  ["V204", "PH 3 ambientes con terraza propia", "ph", "venta", 165000, "USD", null, "Villa Urquiza", "CABA", 3, 2, 1, 0, 90, "disponible", 0, 1],
  ["V206", "Casa 4 ambientes con pileta, lote 10x30", "casa", "venta", 195000, "USD", null, "Banfield", "Lomas de Zamora", 4, 3, 2, 2, 180, "reservada", 1, 3],
  ["V207", "Casa 3 ambientes con garage", "casa", "venta", 128000, "USD", null, "Lomas de Zamora", "Lomas de Zamora", 3, 2, 1, 1, 120, "disponible", 1, 3],
  ["V209", "3 ambientes con balcón aterrazado", "departamento", "venta", 99000, "USD", 65000, "Temperley", "Lomas de Zamora", 3, 2, 1, 0, 75, "vendida", 1, 3],
  ["V210", "Lote 10x40 en barrio residencial", "terreno", "venta", 60000, "USD", null, "Adrogué", "Almirante Brown", null, null, null, 0, 400, "disponible", 1, 3],
  ["L301", "Local comercial con vidriera sobre Cabildo", "local", "alquiler", 1400000, "ARS", 120000, "Belgrano", "CABA", 1, null, 1, 0, 40, "disponible", 0, 2],
  ["L302", "Local comercial en el centro", "local", "venta", 140000, "USD", null, "Lomas de Zamora", "Lomas de Zamora", 2, null, 1, 0, 60, "pausada", 1, 3],
  ["T401", "Monoambiente amoblado para temporada", "departamento", "temporario", 45, "USD", null, "Palermo", "CABA", 1, 0, 1, 0, 34, "disponible", 0, 1],
];

// Consultas de crédito hipotecario de la demo: [perfil del BCRA de ejemplo, cliente, propiedad, ingreso del hogar, ahorro USD...]
const CONSULTAS_CREDITO: { perfil: keyof typeof CUITS_DEMO; cliente: string; tel: string; cod: string; ingreso: number; ahorro: number; plazo: number; edad: number; empleo: Empleo; antig: number; ase: number; horas: number }[] = [
  { perfil: "limpio", cliente: "Camila Torres", tel: "5491150004444", cod: "V201", ingreso: 3_900_000, ahorro: 38_000, plazo: 20, edad: 34, empleo: "dependencia", antig: 60, ase: 1, horas: 3 },
  { perfil: "sin_deudas", cliente: "Federico Herrera", tel: "5491150005555", cod: "V207", ingreso: 3_600_000, ahorro: 42_000, plazo: 30, edad: 29, empleo: "dependencia", antig: 30, ase: 3, horas: 26 },
  { perfil: "atraso_hoy", cliente: "Sabrina Cano", tel: "5491150007777", cod: "V204", ingreso: 4_100_000, ahorro: 52_000, plazo: 20, edad: 41, empleo: "monotributo", antig: 40, ase: 2, horas: 50 },
  { perfil: "atraso_viejo", cliente: "Lucas Méndez", tel: "5491150006666", cod: "V209", ingreso: 2_300_000, ahorro: 30_000, plazo: 20, edad: 38, empleo: "autonomo", antig: 72, ase: 3, horas: 24 * 6 },
  { perfil: "moroso", cliente: "Gabriel Ortiz", tel: "5491150008888", cod: "V202", ingreso: 2_800_000, ahorro: 40_000, plazo: 20, edad: 47, empleo: "dependencia", antig: 120, ase: 2, horas: 24 * 9 },
];

// Qué fotos lleva cada propiedad de la demo (la primera es la portada). Terreno y locales quedan sin foto, con el dibujo.
const FOTOS_DEMO: Record<string, string[]> = {
  A101: ["studio_modern", "kitchen_modern"],
  A102: ["apartment_downtown", "kitchen_modern"],
  A103: ["penthouse_luxury", "flat_luxury_living_area"],
  A104: ["lounge_cosy", "apartment_luxury"],
  A107: ["new_villa", "house_family"],
  V201: ["flat_balcony", "apartment_luxury"],
  V202: ["flat_luxury_living_area", "kitchen_modern"],
  V204: ["apartment_luxury", "lounge_cosy"],
  V206: ["house_suburban", "carousel_villa_with_pool"],
  V207: ["townhouse_historic", "mansion_front"],
  V209: ["apartment_downtown", "flat_balcony"],
  T401: ["studio_modern", "lounge_cosy", "kitchen_modern", "flat_balcony", "apartment_luxury"],
};

// Dueños de ejemplo de cada propiedad (inventados) para la ficha (13/12/2026).
const DUENOS: Record<string, [string, string]> = {
  A101: ["Héctor Lagos", "5491150031001"], A102: ["Silvia Paredes", "5491150031002"], A103: ["Inversiones Norte SA", "5491150031003"], A104: ["Ana Ledesma", "5491150031004"],
  A107: ["Marta Iglesias", "5491150021111"], V201: ["Roberto Díaz", "5491150031201"], V202: ["Claudia Vera", "5491150031202"], V204: ["Pablo Quiroga", "5491150031204"],
  V206: ["Familia Sosa", "5491150031206"], V207: ["Norma Gil", "5491150031207"], V209: ["Luis Ferrari", "5491150031209"], V210: ["Oscar Rivas", "5491150031210"],
  L301: ["Inversiones Delta SA", "5491150031301"], L302: ["Carlos Medina", "5491150031302"], T401: ["Lorena Prado", "5491150031401"],
};
// Bajas de precio de ejemplo: [código, días atrás, precio anterior]
const BAJAS: [string, number, number][] = [
  ["V201", 40, 125000], ["V201", 18, 121000], ["V202", 30, 225000], ["V204", 25, 172000], ["V207", 50, 135000], ["V210", 60, 68000], ["A103", 20, 1100000], ["L302", 35, 155000],
];

const RUBRO: RubroDatosDemo = {
  negocio: {
    nombre: "Propiedades del Sur", color: "#B4532A", domicilio: "Av. Cabildo 2150, Belgrano, CABA", telefono: "5491155550100", email: "hola@propiedadesdelsur.demo", web: "propiedadesdelsur.demo", instagram: "@propiedadesdelsur", bot: "Lucía",
    descripcion: "Inmobiliaria con oficinas en Belgrano y Lomas de Zamora. Alquileres y ventas de departamentos, casas, PH, locales y lotes. Tasaciones sin cargo.",
  },
  equipo: [
    { nombre: "Mariana Paz", roles: ["admin"], usuario: "demo", whatsapp: "5491155550100" },
    { nombre: "Laura Gómez", roles: ["ventas"], usuario: "laura", whatsapp: "5491155550101" },
    { nombre: "Martín Ríos", roles: ["ventas"], usuario: "martin", whatsapp: "5491155550102" },
    { nombre: "Paula Díaz", roles: ["encargado", "ventas"], usuario: "paula", whatsapp: "5491155550103" },
    { nombre: "Diego Sosa", roles: ["ventas"], usuario: "diego", whatsapp: "5491155550104" },
  ],
  oficinas: [
    { nombre: "Oficina Belgrano", direccion: "Av. Cabildo 2150, CABA", encargado: "Laura Gómez", horario: "Lunes a viernes de 9 a 19, sábados de 10 a 14", slug: "belgrano" },
    { nombre: "Oficina Lomas", direccion: "Laprida 450, Lomas de Zamora", encargado: "Paula Díaz", horario: "Lunes a sábados de 9 a 18", slug: "lomas" },
  ],
  motivosCierre: ["Alquiló o compró en otro lado", "No le alcanza el presupuesto", "Dejó de responder", "No tiene garantía"],
  memoria: [
    { categoria: "saludo", palabras: ["hola", "buenas"], respuesta: "¡Hola! Soy Lucía, de Propiedades del Sur. ¿Buscás alquilar, comprar o tasar?" },
    { categoria: "horarios_ubicacion", palabras: ["horario", "dirección", "dónde están"], respuesta: "Estamos en Av. Cabildo 2150 (Belgrano) y en Laprida 450 (Lomas). Lunes a viernes de 9 a 19 y sábados de 10 a 14." },
    { categoria: "pagos_financiacion", palabras: ["garantía", "requisitos", "seguro de caución"], respuesta: "Para alquilar pedimos garantía propietaria o seguro de caución, recibo de sueldo y un mes de depósito." },
    { categoria: "datos_empresa", palabras: ["tasación", "tasar"], respuesta: "Las tasaciones son sin cargo. Te paso con un asesor para coordinar la visita." },
    { categoria: "fuera_horario", palabras: [], respuesta: "¡Gracias por escribir! Ahora estamos cerrados, mañana a primera hora te responde un asesor." },
  ],
  leads: [
    { nombre: "Carolina Méndez", canal: "whatsapp", calificacion: "caliente", pipeline: "visita", estado: "visita", vendedor: 0, oficina: 0, haceMin: 20, sinLeer: 2, origenAds: "Zonaprop",
      resumen: "Quiere alquilar el 2 ambientes de Belgrano (A102) y tiene un gato.\nPresupuesto: $ 700.000 por mes.\nTiene garantía propietaria.\nVisita: jueves a las 11:00 en Oficina Belgrano.\nPendiente: confirmar la visita.",
      charla: [
        { de: "cliente", texto: "Hola! Vi el 2 ambientes de Belgrano, sigue disponible?" },
        { de: "bot", texto: "¡Hola! Sí, el A102 sigue disponible: 48 m², luminoso, $ 690.000 por mes más expensas. ¿Me decís tu nombre?" },
        { de: "cliente", texto: "Carolina. Acepta mascotas? Tengo un gato" },
        { de: "bot", texto: "Sí, Carolina, acepta mascotas. ¿Querés pasar a verlo? Tengo el jueves a las 11:00." },
        { de: "cliente", texto: "Dale, jueves 11 perfecto. Tengo garantía propietaria" },
        { de: "bot", texto: "¡Genial! Te agendé el jueves a las 11:00 en la Oficina Belgrano. Laura te va a confirmar por acá 😊" },
      ] },
    { nombre: "Martín Ruiz", usuario: "martin.ruiz", canal: "instagram", calificacion: "tibio", pipeline: "sin_contactar", estado: "nuevo", vendedor: null, oficina: 0, haceMin: 60, sinLeer: 1, botActivo: true,
      charla: [
        { de: "cliente", texto: "Buenas, tienen 2 ambientes en venta en Belgrano?" },
        { de: "bot", texto: "¡Hola! Sí, tenemos el V201: 2 ambientes, 50 m², balcón al frente, USD 118.000 y apto crédito. ¿Es para vivir o para inversión?" },
        { de: "cliente", texto: "inversión, hasta 120 mil más o menos" },
      ] },
    { nombre: "Jorge Benítez", canal: "messenger", calificacion: "caliente", pipeline: "negociacion", estado: "negociacion", vendedor: 3, oficina: 1, haceMin: 180,
      resumen: "Quiere comprar la casa de Banfield con pileta (V206).\nTiene USD 150.000 y quiere entregar su departamento en parte de pago.\nPendiente: tasar el departamento y hacer la reserva.",
      charla: [
        { de: "cliente", texto: "Hola, me interesa la casa de Banfield con pileta" },
        { de: "bot", texto: "¡Hola! Es la V206: 4 ambientes, 180 m² cubiertos, lote de 10x30 con pileta, USD 195.000. ¿Cómo pensás pagarla?" },
        { de: "cliente", texto: "Tengo 150 mil y vendo mi depto. Toman propiedad en parte de pago?" },
        { de: "bot", texto: "Eso lo ve un asesor. Te paso con Paula, que te puede tasar el departamento." },
        { de: "asesor", texto: "Hola Jorge, soy Paula. ¿Te parece si paso el sábado a las 10 a tasar tu departamento?" },
        { de: "cliente", texto: "Perfecto, sábado 10 te espero" },
      ] },
    { nombre: "Valeria Torres", canal: "whatsapp", calificacion: "caliente", pipeline: "contactado", estado: "calificando", vendedor: 0, oficina: 0, haceMin: 95, sinLeer: 0,
      resumen: "Quiere tasar su departamento de 3 ambientes en Núñez para vender.\nPendiente: coordinar la tasación esta semana.",
      charla: [
        { de: "cliente", texto: "Hola, quiero vender mi depto en Núñez, hacen tasaciones?" },
        { de: "bot", texto: "¡Hola! Sí, las tasaciones son sin cargo. ¿Cuántos ambientes tiene y cuántos metros?" },
        { de: "cliente", texto: "3 ambientes, 78 metros, con cochera" },
        { de: "bot", texto: "Perfecto. Te paso con Martín, que coordina la visita para tasarlo." },
      ] },
    { nombre: "Lucía Fernández", canal: "rodi", calificacion: "tibio", pipeline: "contactado", estado: "asignado", vendedor: 0, oficina: 0, haceMin: 300, origenAds: "busqueda-alquiler",
      resumen: "Busca alquilar un monoambiente cerca del subte, hasta $ 550.000.\nPendiente: mandarle el A101.",
      charla: [
        { de: "cliente", texto: "Hola, busco monoambiente para alquilar cerca del subte D" },
        { de: "bot", texto: "¡Hola! Tenemos el A101 en Belgrano, a 3 cuadras del subte D: $ 520.000 más expensas. ¿Te paso más datos?" },
        { de: "cliente", texto: "Sí! Mi número es 11 4567 8910" },
      ] },
    { nombre: "Ramiro Acosta", canal: "whatsapp", calificacion: "frio", pipeline: "perdido", estado: "perdido", vendedor: 2, oficina: 0, haceMin: 60 * 26,
      charla: [
        { de: "cliente", texto: "Precio del 3 ambientes de Núñez?" },
        { de: "bot", texto: "¡Hola! El A103 está $ 1.050.000 por mes más expensas, con cochera y amenities." },
        { de: "cliente", texto: "Uh, se me va de presupuesto. Gracias" },
      ] },
    { nombre: "sofi.paz", usuario: "sofi.paz", canal: "instagram", calificacion: "caliente", pipeline: "visita", estado: "visita", vendedor: 0, oficina: 1, haceMin: 40, sinLeer: 3,
      resumen: "Quiere comprar la casa de Lomas con garage (V207) con crédito hipotecario.\nVisita: sábado a las 11:00.\nPendiente: confirmar la visita.",
      charla: [
        { de: "cliente", texto: "Hola!! La casa de Lomas con garage es apta crédito?" },
        { de: "bot", texto: "¡Hola! Sí, la V207 es apta crédito: 3 ambientes, 120 m², USD 128.000. ¿Querés visitarla?" },
        { de: "cliente", texto: "Si, el sábado puedo" },
        { de: "bot", texto: "¡Buenísimo! Te propongo el sábado a las 11:00. Paula te confirma por acá." },
      ] },
    { nombre: "Hernán Castro", canal: "messenger", calificacion: "tibio", pipeline: "sin_contactar", estado: "nuevo", vendedor: null, oficina: 1, haceMin: 15, sinLeer: 1, botActivo: true,
      charla: [
        { de: "cliente", texto: "Buenas tardes, el lote de Adrogué sigue en venta?" },
        { de: "bot", texto: "¡Hola Hernán! Sí, el V210: lote de 10x40 en barrio residencial, USD 60.000. ¿Es para construir tu casa?" },
      ] },
    { nombre: "Gabriela Núñez", canal: "manual", calificacion: "caliente", pipeline: "cerrado", estado: "convertido", vendedor: 3, oficina: 1, haceMin: 60 * 48,
      notas: "Vino a la oficina. Compró el 3 ambientes de Temperley (V209).", charla: [] },
    { nombre: "Federico Morales", canal: "whatsapp", calificacion: "tibio", pipeline: "contactado", estado: "asignado", vendedor: 4, oficina: 1, haceMin: 60 * 5,
      resumen: "Busca alquilar casa con jardín en zona sur para enero.\nPendiente: avisarle cuando entre algo.",
      charla: [
        { de: "cliente", texto: "Hola, tienen casas en alquiler en Banfield o Temperley?" },
        { de: "bot", texto: "¡Hola! Ahora mismo la casa de Banfield está alquilada, pero entran casas seguido. ¿Te aviso cuando haya una?" },
        { de: "cliente", texto: "Si porfa, para enero" },
      ] },
    { nombre: "Andrea López", canal: "rodi", calificacion: "frio", pipeline: "sin_contactar", estado: "nuevo", vendedor: null, oficina: 0, haceMin: 60 * 9, botActivo: true,
      charla: [
        { de: "cliente", texto: "Cuánto cobran de comisión?" },
        { de: "bot", texto: "¡Hola! En alquileres los honorarios son un mes de alquiler y en ventas el 3% para el comprador. ¿Buscás algo en particular?" },
      ] },
  ],
  tareas: [
    { lead: 0, tipo: "Enviar WhatsApp", titulo: "Confirmar la visita del jueves", enDias: 0, hora: 17 },
    { lead: 2, tipo: "Visitar al Cliente", titulo: "Tasar el departamento de Jorge", enDias: 2, hora: 10 },
    { lead: 3, tipo: "Llamar", titulo: "Coordinar tasación en Núñez", enDias: 1, hora: 11 },
    { lead: 4, tipo: "Enviar WhatsApp", titulo: "Mandar fotos del A101", enDias: -1, hora: 12 },
    { lead: 9, tipo: "Llamar", titulo: "Avisar si entra una casa en zona sur", enDias: 7, hora: 10 },
  ],
  extras: ({ equipoIds, oficinaIds, leads }) => {
    const propiedades = PROPIEDADES.map((p, i) => ({
      id: idFijo(20, i + 1), empresa_id: EMPRESA_DEMO, sucursal_id: oficinaIds[p[15]], asesor_id: equipoIds[p[16]], codigo: p[0], titulo: p[1], tipo: p[2], operacion: p[3], precio_periodo: p[3] === "temporario" ? "noche" : null, estado: p[14],
      precio: p[4], moneda: p[5], expensas: p[6], direccion: null, barrio: p[7], ciudad: p[8], ambientes: p[9], dormitorios: p[10], banos: p[11], cocheras: p[12], superficie_total: p[13], superficie_cubierta: p[2] === "terreno" ? null : p[13],
      descripcion: `${p[1]}. ${p[13]} m² en ${p[7]}. Ideal para ver en el día: consultá por visitas.`, latitud: null, longitud: null, creado_por: USUARIO_DEMO, created_at: haceMin(60 * 24 * ((i * 13) % 110 + 3)), updated_at: haceMin(60 * 24 * i),
      honorarios_pct: null, honorarios_monto: null, propietario_nombre: DUENOS[p[0]]?.[0] ?? null, propietario_telefono: DUENOS[p[0]]?.[1] ?? null, fecha_captacion: fechaISO(new Date(Date.now() - 60_000 * 60 * 24 * ((i * 13) % 110 + 5))),
      aviso_origen: null,
    }));
    const prop = (codigo: string) => propiedades.find((p) => p.codigo === codigo)!;
    const visita = (n: number, lead: number, codigo: string, dias: number, hora: string, estado: string, asesor: number, notas: string | null = null) => {
      const l = leads[lead];
      const d = enDias(dias);
      return {
        id: idFijo(21, n), empresa_id: EMPRESA_DEMO, vehiculo_id: null, propiedad_id: prop(codigo).id, propiedad_codigo: codigo, nombre_cliente: l.nombre, telefono_cliente: l.telefono, fecha_visita: fechaISO(d), horario_visita: hora,
        sucursal: prop(codigo).sucursal_id === oficinaIds[0] ? "Oficina Belgrano" : "Oficina Lomas", estado, vendedor_id: equipoIds[asesor], cliente_id: idFijo(12, lead + 1), creado_por: null, canal_origen: l.canal, conversacion_id: l.canal === "manual" ? null : l.id, notas,
        created_at: haceMin(60 * 3), updated_at: haceMin(60 * 2), recordatorio_enviado_at: null, vehiculo_marca: null, vehiculo_modelo: null, vehiculo_patente: null,
      };
    };
    // Reservas, operaciones cerradas y finanzas de ejemplo (26/11/2026). Montos inventados pero creíbles.
    const dia = (n: number) => fechaISO(enDias(n));
    const reservas = [
      { n: 1, cod: "A102", cliente: "Camila Torres", tel: "5491150004444", monto: 690000, moneda: "ARS", fecha: -3, vence: 4, estado: "vigente", ase: 1, notas: "Firma el contrato el lunes. Garantía propietaria." },
      { n: 2, cod: "V206", cliente: "Federico Herrera", tel: "5491150005555", monto: 5000, moneda: "USD", fecha: -12, vence: -1, estado: "vigente", ase: 3, notas: "Espera la aprobación del hipotecario." },
      { n: 3, cod: "V209", cliente: "Lucas Méndez", tel: "5491150006666", monto: 3000, moneda: "USD", fecha: -10, vence: -3, estado: "convertida", ase: 3, notas: null },
      { n: 4, cod: "A103", cliente: "Sabrina Cano", tel: "5491150007777", monto: 1050000, moneda: "ARS", fecha: -25, vence: -18, estado: "devuelta", ase: 2, notas: "No consiguió garantía." },
    ].map((r) => ({
      id: idFijo(24, r.n), empresa_id: EMPRESA_DEMO, propiedad_id: prop(r.cod).id, cliente_nombre: r.cliente, cliente_telefono: r.tel, monto: r.monto, moneda: r.moneda,
      fecha: dia(r.fecha), vence_el: dia(r.vence), estado: r.estado, asesor_id: equipoIds[r.ase], notas: r.notas, created_at: haceMin(60 * 24 * -r.fecha), updated_at: haceMin(60),
    }));
    // [días atrás, tipo, propiedad, cliente, valor, moneda, honorarios %, asesor, parte del asesor %]
    const O: [number, string, string, string, number, string, number, number, number][] = [
      [4, "venta", "3 ambientes con balcón aterrazado, Temperley", "Lucas Méndez", 97000, "USD", 3, 3, 30],
      [9, "alquiler", "Casa 3 ambientes con jardín, Banfield", "Rocío Álvarez", 750000, "ARS", 100, 3, 30],
      [15, "alquiler", "2 ambientes en Colegiales", "Tomás Bianchi", 620000, "ARS", 100, 1, 30],
      [21, "venta", "PH 2 ambientes, Villa Urquiza", "Natalia Ferro", 112000, "USD", 3, 2, 30],
      [33, "venta", "Casa 4 ambientes, Lomas de Zamora", "Gabriel Ortiz", 178000, "USD", 3, 3, 30],
      [41, "alquiler", "Local en Av. Cabildo", "Café Molino SRL", 1250000, "ARS", 100, 2, 30],
      [58, "venta", "2 ambientes, Belgrano", "Julieta Rey", 121000, "USD", 3, 1, 30],
      [72, "alquiler", "3 ambientes en Núñez", "Matías Prieto", 980000, "ARS", 100, 4, 30],
      [89, "venta", "Lote 10x30, Adrogué", "Hernán Villalba", 55000, "USD", 3, 3, 30],
      [104, "venta", "3 ambientes con cochera, Núñez", "Carolina Paz", 205000, "USD", 3, 2, 30],
      [131, "alquiler", "Monoambiente en Belgrano", "Iván Suárez", 480000, "ARS", 100, 1, 30],
      [150, "venta", "Casa 3 ambientes, Temperley", "Pilar Gómez", 132000, "USD", 3, 4, 30],
    ];
    const operaciones = O.map(([d, tipo, desc, cliente, valor, moneda, hpct, ase, apct], i) => ({
      id: idFijo(25, i + 1), empresa_id: EMPRESA_DEMO, tipo, propiedad_id: i === 0 ? prop("V209").id : null, propiedad_descripcion: desc, reserva_id: i === 0 ? idFijo(24, 3) : null,
      cliente_nombre: cliente, cliente_telefono: null, fecha: dia(-d), valor, moneda, honorarios_pct: hpct, honorarios_monto: null, asesor_id: equipoIds[ase], asesor_pct: apct,
      notas: null, created_at: haceMin(60 * 24 * d), updated_at: haceMin(60 * 24 * d),
    }));
    const movimientos: Record<string, unknown>[] = [];
    let m = 0;
    const mov = (d: number, tipo: string, categoria: string, descripcion: string, monto: number, moneda: string, operacionId: string | null = null) =>
      movimientos.push({ id: idFijo(26, ++m), empresa_id: EMPRESA_DEMO, fecha: dia(-d), tipo, categoria, descripcion, monto, moneda, operacion_id: operacionId, creado_por: USUARIO_DEMO, created_at: haceMin(60 * 24 * d), updated_at: haceMin(60 * 24 * d) });
    for (let mes = 0; mes < 6; mes++) {
      const b = mes * 30;
      const inf = 1 - mes * 0.03;
      mov(b + 2, "egreso", "Sueldos", "Sueldos del equipo", Math.round(2_200_000 * inf), "ARS");
      mov(b + 3, "egreso", "Alquiler de la oficina", "Alquiler de las dos oficinas", Math.round(900_000 * inf), "ARS");
      mov(b + 5, "egreso", "Publicidad y portales", "Avisos en portales y redes", Math.round(420_000 * inf), "ARS");
      mov(b + 8, "egreso", "Servicios", "Luz, internet y teléfono", Math.round(180_000 * inf), "ARS");
      mov(b + 10, "ingreso", "Administración de alquileres", "Administración de 38 contratos", Math.round(3_200_000 * inf), "ARS");
      if (mes % 2 === 0) mov(b + 13, "egreso", "Fotos y videos", "Fotógrafo para las propiedades nuevas", Math.round(250_000 * inf), "ARS");
    }
    mov(6, "ingreso", "Tasaciones", "Tasación de un PH en Saavedra", 120, "USD");
    operaciones.forEach((o, i) => {
      const total = o.honorarios_pct * o.valor / 100;
      mov(O[i][0], "ingreso", o.tipo === "venta" ? "Honorarios de venta" : "Honorarios de alquiler", `${o.propiedad_descripcion} (${o.cliente_nombre})`, total, o.moneda, o.id);
      mov(O[i][0] - 2 < 0 ? 0 : O[i][0] - 2, "egreso", "Comisiones de asesores", `Comisión por ${o.propiedad_descripcion}`, Math.round(total * o.asesor_pct / 100), o.moneda);
    });

    // Consultas de crédito hipotecario de ejemplo (29/11/2026): el veredicto sale de las mismas cuentas que la pantalla.
    const consultas_credito = CONSULTAS_CREDITO.map((c, i) => {
      const informe = informeDemo(CUITS_DEMO[c.perfil]);
      const p = prop(c.cod);
      const datos = { ingresoHogar: c.ingreso, precioUsd: p.precio, ahorroUsd: c.ahorro, plazoAnios: c.plazo, edad: c.edad, empleo: c.empleo, antiguedadMeses: c.antig };
      const res = resumirInforme(informe);
      const pre = precalificar(datos, BANCOS_EJEMPLO, SUPUESTOS_EJEMPLO, res, informe.chequesSinPagar);
      return {
        id: idFijo(27, i + 1), empresa_id: EMPRESA_DEMO, cliente_nombre: c.cliente, cliente_telefono: c.tel, cuit: informe.cuit, lead_origen: null, lead_id: null,
        propiedad_id: p.id, precio_usd: p.precio, ahorro_usd: c.ahorro, ingreso_hogar: c.ingreso, plazo_anios: c.plazo, edad: c.edad, empleo: c.empleo, antiguedad_meses: c.antig,
        veredicto: pre.veredicto, peor_situacion: res.peorActual, deuda_total: res.deudaTotal, banco_sugerido: pre.mejor?.banco.nombre ?? null, cuota_pesos: pre.mejor?.cuotaPesos ?? null,
        informe, asesor_id: equipoIds[c.ase], created_at: haceMin(60 * c.horas),
      };
    });

    // Qué busca cada lead (cruce automático, 7/12/2026): [lead, operación, tipos, zonas, presupuesto, moneda, ambientes, dormitorios, notas]
    const B: [number, "venta" | "alquiler", string[], string[], number | null, "USD" | "ARS", number | null, number | null, string | null][] = [
      [0, "alquiler", ["departamento", "ph"], ["Belgrano", "Núñez", "Villa Urquiza"], 700000, "ARS", 2, null, "Tiene un gato"],
      [1, "venta", ["departamento"], ["Belgrano", "Núñez"], 120000, "USD", 2, null, "Es para inversión"],
      [2, "venta", ["casa"], ["Banfield", "Lomas de Zamora", "Temperley"], 200000, "USD", 3, 2, "Entrega su departamento en parte de pago"],
      [4, "alquiler", ["departamento"], ["Belgrano"], 550000, "ARS", 1, null, "Cerca del subte D"],
      [6, "venta", ["casa", "ph"], ["Lomas de Zamora", "Banfield"], 135000, "USD", 3, null, "Con crédito hipotecario"],
      [7, "venta", ["terreno"], ["Adrogué", "Almirante Brown"], 65000, "USD", null, null, "Para construir su casa"],
      [9, "alquiler", ["casa"], ["Banfield", "Temperley"], 800000, "ARS", 3, null, "Para enero, con jardín"],
    ];
    const busquedas_lead = B.map(([li, operacion, tipos, zonas, presupuesto, moneda, amb, dorm, notas], i) => ({
      id: idFijo(28, i + 1), empresa_id: EMPRESA_DEMO, lead_origen: leads[li].canal, lead_id: leads[li].id, lead_nombre: leads[li].nombre, lead_telefono: leads[li].telefono,
      operacion, tipos, zonas, presupuesto_max: presupuesto, moneda, ambientes_min: amb, dormitorios_min: dorm, notas, activa: true, asesor_id: null,
      created_at: haceMin(60 * (i + 2)), updated_at: haceMin(60 * (i + 1)),
    }));

    // Alquileres con ajuste por IPC (7/12/2026). Las fechas se arman contra el mes de hoy para que la demo siempre tenga un
    // ajuste atrasado, uno en los próximos días y un contrato por vencer. Los ajustes pasados salen de las mismas cuentas.
    const hoy = hoyAR();
    const mesHoy = hoy.slice(0, 7);
    // [inquilino, tel, propiedad (código o texto), meses atrás que empezó, día, duración, monto, moneda, índice, cada, % fijo, dueño, tel dueño, comisión, asesor, estado, dejar sin aplicar el último]
    const C: [string, string, string, number, number, number, number, "ARS" | "USD", "ipc" | "fijo" | "ninguno", number, number | null, string, string | null, number | null, number, "vigente" | "finalizado", boolean][] = [
      ["Rocío Álvarez", "5491150011111", "A107", 11, 1, 24, 750000, "ARS", "ipc", 3, null, "Marta Iglesias", "5491150021111", 5, 3, "vigente", false],
      ["Tomás Bianchi", "5491150012222", "2 ambientes en Colegiales", 6, 1, 24, 620000, "ARS", "ipc", 3, null, "Hugo Ferreyra", "5491150022222", 5, 1, "vigente", true],
      ["Café Molino SRL", "5491150013333", "L301", 14, 1, 36, 1250000, "ARS", "ipc", 4, null, "Inversiones Delta SA", null, 4, 2, "vigente", false],
      ["Matías Prieto", "5491150014444", "3 ambientes en Núñez", 22, 1, 24, 980000, "ARS", "ipc", 6, null, "Laura Benítez", "5491150024444", 5, 4, "vigente", false],
      ["Iván Suárez", "5491150015555", "Monoambiente en Belgrano", 2, 15, 24, 480000, "ARS", "fijo", 3, 7, "Raúl Medina", null, 6, 1, "vigente", false],
      ["Valeria Domínguez", "5491150016666", "PH 2 ambientes con patio, Villa Urquiza", 20, 1, 24, 900, "USD", "ninguno", 3, null, "Jorge Castro", null, null, 2, "vigente", false],
      ["Gustavo Ibarra", "5491150017777", "2 ambientes en Palermo", 30, 1, 24, 210000, "ARS", "ipc", 4, null, "Elena Ruiz", null, 5, 3, "finalizado", false],
    ];
    const contratos_alquiler: Contrato[] = [];
    const ajustes_alquiler: Ajuste[] = [];
    C.forEach(([inq, tel, propTxt, atras, dia, meses, monto, moneda, indice, cada, fijo, duenio, telDue, com, ase, estado, dejar], i) => {
      const p = /^[A-Z]\d{3}$/.test(propTxt) ? prop(propTxt) : null;
      const c: Contrato = {
        id: idFijo(29, i + 1), propiedad_id: p?.id ?? null, propiedad_descripcion: p ? `${p.titulo}, ${p.barrio}` : propTxt, inquilino_nombre: inq, inquilino_telefono: tel,
        propietario_nombre: duenio, propietario_telefono: telDue, inicio: `${sumarMes(mesHoy, -atras)}-${String(dia).padStart(2, "0")}`, meses, monto_inicial: monto, moneda, indice,
        cada_meses: cada, porcentaje_fijo: fijo, dia_pago: 10, deposito: monto, comision_admin_pct: com, notas: i === 0 ? "Garantía propietaria. Expensas a cargo del inquilino." : null,
        estado, asesor_id: equipoIds[ase], created_at: haceMin(60 * 24 * 30 * atras),
      };
      contratos_alquiler.push({ ...c, empresa_id: EMPRESA_DEMO } as Contrato);
      const pasadas = fechasDeAjuste(c).filter((f) => f <= hoy);
      const aplicar = dejar ? pasadas.slice(0, -1) : pasadas;
      let actual = monto;
      aplicar.forEach((f, k) => {
        const calc = calcularAjuste(c, actual, f, INDICES_IPC);
        ajustes_alquiler.push({
          id: idFijo(30, (i + 1) * 20 + k), contrato_id: c.id, fecha: f, monto_anterior: actual, monto_nuevo: calc.montoNuevo, porcentaje: calc.porcentaje, indice,
          detalle: calc.detalle, avisado_at: i === 0 && k === aplicar.length - 1 ? null : `${f}T13:00:00.000Z`, created_at: `${f}T12:00:00.000Z`,
          ...{ empresa_id: EMPRESA_DEMO },
        });
        actual = calc.montoNuevo;
      });
    });

    // Ficha de la propiedad, presupuestos, tasaciones, pedidos de la web y avisos (13/12/2026). Todo inventado.
    const propiedad_precios: Record<string, unknown>[] = [];
    propiedades.forEach((p, i) => {
      const bajas = BAJAS.filter((b) => b[0] === p.codigo).sort((a, b) => b[1] - a[1]);
      const inicial = bajas[0]?.[2] ?? p.precio;
      propiedad_precios.push({ id: idFijo(31, i * 10 + 1), empresa_id: EMPRESA_DEMO, propiedad_id: p.id, precio_anterior: null, precio_nuevo: inicial, moneda: p.moneda, usuario_id: USUARIO_DEMO, created_at: p.created_at });
      bajas.forEach((b, k) => {
        const nuevo = bajas[k + 1]?.[2] ?? p.precio;
        propiedad_precios.push({ id: idFijo(31, i * 10 + k + 2), empresa_id: EMPRESA_DEMO, propiedad_id: p.id, precio_anterior: b[2], precio_nuevo: nuevo, moneda: p.moneda, usuario_id: USUARIO_DEMO, created_at: haceMin(60 * 24 * b[1]) });
      });
    });
    // [código, días atrás, categoría, detalle, monto, moneda]
    const G: [string, number, string, string, number, string][] = [
      ["V201", 60, "fotos", "Fotos profesionales y plano", 180000, "ARS"], ["V201", 55, "portales", "Aviso destacado en Zonaprop (2 meses)", 240000, "ARS"], ["V201", 50, "cartel", "Cartel en el balcón", 45000, "ARS"],
      ["V202", 40, "fotos", "Fotos y video para redes", 220000, "ARS"], ["V202", 38, "portales", "Destacado en Argenprop", 150000, "ARS"], ["V202", 10, "documentacion", "Informe de dominio", 35000, "ARS"],
      ["V206", 70, "fotos", "Video con drone", 120, "USD"], ["V206", 65, "portales", "Súper destacado en Zonaprop", 320000, "ARS"], ["V206", 20, "mantenimiento", "Limpieza de la pileta antes de las visitas", 60000, "ARS"],
      ["A102", 20, "fotos", "Fotos", 90000, "ARS"], ["A103", 30, "portales", "Destacado en Mercado Libre", 80000, "ARS"], ["V207", 45, "cartel", "Cartel y folletos", 55000, "ARS"],
    ];
    const propiedad_gastos = G.map(([cod, d, categoria, detalle, monto, moneda], i) => ({
      id: idFijo(32, i + 1), empresa_id: EMPRESA_DEMO, propiedad_id: prop(cod).id, fecha: dia(-d), categoria, detalle, monto, moneda, creado_por: USUARIO_DEMO, created_at: haceMin(60 * 24 * d), updated_at: haceMin(60 * 24 * d),
    }));
    // Avisos en portales: [código, portal, días publicado, visitas, consultas, contactos, costo mensual ARS]
    const AV: [string, string, number, number, number, number, number | null][] = [
      ["V201", "zonaprop", 58, 1840, 21, 9, 120000], ["V201", "argenprop", 58, 920, 8, 3, 60000], ["V201", "mercadolibre", 55, 2350, 14, 6, null], ["V201", "instagram", 50, 4100, 12, 0, null],
      ["V202", "zonaprop", 40, 1210, 6, 2, 120000], ["V202", "mercadolibre", 38, 1650, 4, 1, null],
      ["V204", "zonaprop", 35, 260, 2, 1, 120000], ["V204", "argenprop", 35, 140, 1, 0, 60000],
      ["V206", "zonaprop", 68, 2950, 24, 11, 160000], ["V206", "mercadolibre", 66, 3100, 19, 7, null], ["V206", "instagram", 60, 6800, 30, 0, null],
      ["V207", "zonaprop", 48, 980, 14, 6, 120000], ["V207", "mercadolibre", 45, 1320, 9, 4, null],
      ["V210", "mercadolibre", 62, 90, 0, 0, null],
      ["A101", "zonaprop", 25, 1450, 26, 12, 90000], ["A101", "argenprop", 25, 700, 10, 4, 45000],
      ["A103", "zonaprop", 30, 2100, 9, 2, 90000], ["A103", "mercadolibre", 28, 1700, 5, 1, null],
      ["A104", "argenprop", 20, 620, 11, 5, 45000], ["L301", "mercadolibre", 33, 880, 3, 1, null], ["T401", "instagram", 15, 2300, 18, 0, null],
    ];
    const propiedad_avisos = AV.map(([cod, portal, d, visitas, consultas, contactos, costo], i) => ({
      id: idFijo(33, i + 1), empresa_id: EMPRESA_DEMO, propiedad_id: prop(cod).id, portal, url: null, estado: "publicado", costo_mensual: costo, visitas, consultas, contactos,
      publicado_at: haceMin(60 * 24 * d), created_at: haceMin(60 * 24 * d), updated_at: haceMin(60 * 3),
    }));
    // Tasaciones: [dueño, tel, tipo, operación, dirección, barrio, amb, m², estado, desde, hasta, sugerido, moneda, visita en días, lead (charla) o null, horas atrás, asesor, detalle]
    const T: [string, string, string, string, string | null, string, number | null, number | null, string, number | null, number | null, number | null, string, number | null, number | null, number, number, string | null][] = [
      ["Valeria Torres", "5491150004004", "departamento", "venta", null, "Núñez", 3, 78, "nueva", null, null, null, "USD", null, 3, 2, 2, "3 ambientes con cochera. Quiere vender para mudarse."],
      ["Jorge Benítez", "5491150003003", "departamento", "venta", "Av. Meeks 300", "Lomas de Zamora", 2, 52, "visita", null, null, null, "USD", 2, 2, 5, 3, "Lo entrega en parte de pago de la casa de Banfield (V206)."],
      ["Mirta Salvatierra", "5491150032001", "ph", "venta", "Plaza 3200", "Villa Urquiza", 3, 88, "tasada", 190000, 212000, 201000, "USD", -4, null, 24 * 6, 2, "PH con terraza, sin expensas. Pide USD 230.000."],
      ["Ernesto Bravo", "5491150032002", "departamento", "alquiler", "Cuba 2100", "Belgrano", 2, 46, "tasada", 640000, 720000, 680000, "ARS", -2, null, 24 * 3, 1, "Lo deja amoblado. Quiere administración."],
      ["Carla Montes", "5491150032003", "casa", "venta", "Rosales 800", "Adrogué", 4, 210, "captada", 245000, 270000, 258000, "USD", -15, null, 24 * 20, 3, "Firmó la autorización exclusiva por 120 días."],
      ["Gustavo Peralta", "5491150032004", "departamento", "venta", null, "Palermo", 2, 55, "perdida", 165000, 180000, 172000, "USD", -25, null, 24 * 30, 1, "La publicó con otra inmobiliaria."],
    ];
    const tasaciones = T.map(([nom, tel, tipo, op, dir, barrio, amb, m2, estado, desde, hasta, sug, moneda, visita, lead, horas, ase, detalle], i) => ({
      id: idFijo(34, i + 1), empresa_id: EMPRESA_DEMO, propietario_nombre: nom, propietario_telefono: lead == null ? tel : leads[lead].telefono, tipo, operacion: op, direccion: dir, barrio, ciudad: /Lomas|Adrogué|Banfield/.test(barrio) ? "Buenos Aires" : "CABA",
      ambientes: amb, superficie: m2, detalle, valor_desde: desde, valor_hasta: hasta, valor_sugerido: sug, moneda, estado, fecha_visita: visita == null ? null : dia(visita),
      canal_origen: lead == null ? (i === 5 ? "web" : "manual") : leads[lead].canal, conversacion_id: lead == null ? null : leads[lead].id, propiedad_id: null, asesor_id: equipoIds[ase],
      created_at: haceMin(60 * horas), updated_at: haceMin(60 * Math.max(1, horas - 1)),
    }));
    // Presupuestos: [n, tipo, cliente, tel, código, descuento, crédito, estado, lead o null, horas atrás, asesor, notas]
    const PR: [number, "compra" | "alquiler", string, string, string, number | null, number | null, string, number | null, number, number, string | null][] = [
      [1, "compra", "Martín Ruiz", "5491150002002", "V201", null, null, "borrador", 1, 1, 1, "Lo armó el bot: quiere negociar el precio. Revisalo y mandalo."],
      [2, "compra", "Camila Torres", "5491150004444", "V201", 3000, 80000, "enviado", null, 26, 1, "Va con crédito hipotecario del Banco Nación."],
      [3, "alquiler", "Carolina Méndez", "5491150001001", "A102", null, null, "enviado", 0, 5, 1, null],
      [4, "compra", "Federico Herrera", "5491150005555", "V206", 10000, null, "aceptado", null, 24 * 12, 3, "Aceptó: firmó la reserva."],
      [5, "alquiler", "Andrea López", "5491150010010", "A101", null, null, "perdido", 10, 24 * 9, 1, "Alquiló en otro lado."],
    ];
    const presupuestos = PR.map(([n, tipo, cliente, tel, cod, desc, cred, estado, lead, horas, ase, notas]) => {
      const p = prop(cod);
      return {
        id: idFijo(35, n), empresa_id: EMPRESA_DEMO, tipo, cliente_nombre: cliente, cliente_telefono: lead == null ? tel : leads[lead].telefono, propiedad_id: p.id, propiedad_descripcion: `${p.titulo}, ${p.barrio} (${cod})`,
        precio: p.precio, moneda: p.moneda, descuento: desc, honorarios_pct: null, escribania_pct: null, sellos_pct: null, otros_gastos: null, credito_monto: cred,
        deposito_meses: tipo === "alquiler" ? 1 : null, contrato_meses: tipo === "alquiler" ? 24 : null, expensas: tipo === "alquiler" ? p.expensas : null, seguro_caucion: null,
        valido_hasta: dia(Math.round(7 - horas / 24)), estado, canal_origen: lead == null ? null : leads[lead].canal, conversacion_id: lead == null ? null : leads[lead].id,
        asesor_id: equipoIds[ase], notas, created_at: haceMin(60 * horas), updated_at: haceMin(60 * Math.max(1, horas - 1)),
      };
    });
    const solicitudes_web = [
      { n: 1, tipo: "tasacion", nombre: "Beatriz Olmos", tel: "5491150033001", msg: "Quiero tasar mi casa en Temperley, 3 dormitorios.", horas: 4, estado: "nueva" },
      { n: 2, tipo: "visita", nombre: "Nicolás Ferro", tel: "5491150033002", msg: "¿Puedo ver el PH de Villa Urquiza el sábado?", horas: 20, estado: "contactada", cod: "V204" },
      { n: 3, tipo: "credito", nombre: "Julieta Sanz", tel: "5491150033003", msg: "¿El 2 ambientes de Belgrano es apto crédito? Cobro en blanco.", horas: 50, estado: "nueva", cod: "V201" },
    ].map((w) => ({
      id: idFijo(36, w.n), empresa_id: EMPRESA_DEMO, tipo: w.tipo, nombre: w.nombre, telefono: w.tel, email: null, mensaje: w.msg, propiedad_id: w.cod ? prop(w.cod).id : null, datos: {},
      estado: w.estado, asesor_id: null, created_at: haceMin(60 * w.horas), updated_at: haceMin(60 * w.horas),
    }));

    return {
      propiedades,
      propiedad_precios,
      propiedad_gastos,
      propiedad_avisos,
      tasaciones,
      presupuestos,
      solicitudes_web,
      busquedas_lead,
      contratos_alquiler,
      ajustes_alquiler,
      reservas,
      consultas_credito,
      operaciones,
      movimientos,
      // Fotos de ejemplo (public/demo/propiedades, de un proyecto con licencia MIT: ver LICENCIA.txt de esa carpeta).
      propiedad_fotos: Object.entries(FOTOS_DEMO).flatMap(([codigo, fotos]) => fotos.map((f, orden) => ({
        id: idFijo(23, propiedades.findIndex((x) => x.codigo === codigo) * 10 + orden + 1), empresa_id: EMPRESA_DEMO, propiedad_id: prop(codigo).id,
        url: `/demo/propiedades/${f}.jpg`, orden, es_portada: orden === 0, created_at: haceMin(60 * 24),
      }))),
      visitas: [
        visita(1, 0, "A102", 1, "11:00", "Pendiente", 1, "Tiene un gato. Garantía propietaria."),
        visita(2, 6, "V207", 3, "11:00", "Confirmada", 3, "Viene con crédito hipotecario."),
        visita(3, 2, "V206", 0, "16:30", "Confirmada", 3),
        visita(4, 4, "A101", 2, "18:00", "Pendiente", 1),
        visita(5, 8, "V209", -3, "10:00", "Asistió", 3, "Reservó en el momento."),
        visita(6, 5, "A103", -1, "15:00", "Cancelada", 2, "Se le iba de presupuesto."),
        visita(7, 1, "V201", 2, "17:30", "Pendiente", 1, "Es para inversión: quiere saber cuánto se alquila."),
      ],
    };
  },
};

export const crearDatosDemo = () => armarDatosDemo(RUBRO);
export { EMPRESA_DEMO, USUARIO_DEMO };
