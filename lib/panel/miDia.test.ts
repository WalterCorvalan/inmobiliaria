import { describe, expect, it } from "vitest";
import { armarMiDia } from "./miDia";
import type { LeadBasico } from "./dormidos";

const ahora = new Date("2026-12-28T15:00:00Z");
const lead = (p: Partial<LeadBasico & { unread_count: number }>) => ({ id: "1", canal: "whatsapp" as const, nombre: "Ana", telefono: null, vendedor_id: "yo", calificacion: null, estado_lead: "asignado", last_message_at: "2026-12-28T10:00:00Z", created_at: "2026-12-01T10:00:00Z", unread_count: 0, ...p });

describe("mi día", () => {
  const datos = {
    visitas: [
      { id: "v1", vendedor_id: "yo", fecha_visita: "2026-12-28", horario_visita: "16:30", estado: "Confirmada", nombre_cliente: "Ana", propiedad: "A1" },
      { id: "v2", vendedor_id: "yo", fecha_visita: "2026-12-28", horario_visita: "10:00", estado: "Pendiente", nombre_cliente: "Beto", propiedad: null },
      { id: "v3", vendedor_id: "otro", fecha_visita: "2026-12-28", horario_visita: "11:00", estado: "Pendiente", nombre_cliente: "Caro", propiedad: null },
      { id: "v4", vendedor_id: "yo", fecha_visita: "2026-12-28", horario_visita: "12:00", estado: "Cancelada", nombre_cliente: "Dani", propiedad: null },
    ],
    tareas: [
      { id: "t1", titulo: "Llamar", tipo: null, fecha_vencimiento: "2026-12-27T12:00:00Z", completada: false, lead_clave: "whatsapp:1" },
      { id: "t2", titulo: "Mañana", tipo: null, fecha_vencimiento: "2026-12-29T15:00:00Z", completada: false, lead_clave: "whatsapp:1" },
      { id: "t3", titulo: "De otro", tipo: null, fecha_vencimiento: "2026-12-28T12:00:00Z", completada: false, lead_clave: "whatsapp:9" },
    ],
    leads: [lead({ id: "1", unread_count: 2 }), lead({ id: "2", last_message_at: "2026-10-01T10:00:00Z" }), lead({ id: "9", vendedor_id: "otro", unread_count: 1 })],
    papeles: [
      { id: "p1", nombre: "Boleto", vence: "2026-12-26", estado: "pendiente", operacion: "Casa", asesor_id: "yo" },
      { id: "p2", nombre: "Escritura", vence: "2027-02-01", estado: "pendiente", operacion: "Casa", asesor_id: "yo" },
    ],
    recontactos: [],
  };
  it("solo lo del asesor, ordenado", () => {
    const d = armarMiDia(datos, "yo", "2026-12-28", ahora);
    expect(d.visitas.map((v) => v.id)).toEqual(["v2", "v1"]);
    expect(d.tareas.map((t) => t.id)).toEqual(["t1"]);
    expect(d.tareas[0].vencida).toBe(true);
    expect(d.sinResponder.map((l) => l.id)).toEqual(["1"]);
    expect(d.papeles.map((p) => p.id)).toEqual(["p1"]);
    expect(d.papeles[0].vencido).toBe(true);
    expect(d.recontactar.map((l) => l.id)).toEqual(["2"]);
    expect(d.total).toBe(6);
  });
  it("todo el equipo", () => {
    const d = armarMiDia(datos, null, "2026-12-28", ahora);
    expect(d.visitas).toHaveLength(3);
    expect(d.tareas).toHaveLength(2);
  });
});
