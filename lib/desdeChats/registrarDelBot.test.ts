import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BaseFalsa } from "@/lib/demo/supabaseFalso";
import { registrarDelBot } from "./registrarDelBot";

const EMPRESA = "00000000-0000-4000-8000-000000000001";
function base() {
  const db = new BaseFalsa({
    empresaId: EMPRESA,
    usuario: { id: "u1", email: "a@b.c", nombre: "A" },
    datos: () => ({
      propiedades: [
        { id: "p1", codigo: "V206", estado: "disponible", titulo: "3 amb. con balcón", operacion: "venta", precio: 120000, moneda: "USD", barrio: "Belgrano", ciudad: "CABA" },
        { id: "p2", codigo: "A110", estado: "disponible", titulo: "2 amb.", operacion: "alquiler", precio: 650000, moneda: "ARS", barrio: "Núñez", ciudad: "CABA" },
      ],
      visitas: [{ id: "v1", nombre_cliente: "Ana", conversacion_id: null }],
      tasaciones: [], presupuestos: [], busquedas_lead: [],
    }),
  });
  return { db, sb: db as unknown as SupabaseClient };
}
const comun = { canal: "whatsapp" as const, conversacionId: "c1", nombre: "Ana", telefono: "1155", asesorId: null };

describe("registrarDelBot", () => {
  it("ata la visita a la charla", async () => {
    const { db, sb } = base();
    await registrarDelBot(sb, { ...comun, visitaId: "v1", respuesta: { intencion: "VISITA", datos_detectados: { dia_visita: "lunes", horario_visita: "11:00" } } });
    expect(db.tablas.visitas[0].conversacion_id).toBe("c1");
  });

  it("arma la tasación una sola vez por charla", async () => {
    const { db, sb } = base();
    const r = { intencion: "TASACION", datos_detectados: { interes: "quiero vender mi casa en Belgrano de 4 ambientes" } };
    await registrarDelBot(sb, { ...comun, respuesta: r });
    await registrarDelBot(sb, { ...comun, respuesta: r });
    expect(db.tablas.tasaciones).toHaveLength(1);
    expect(db.tablas.tasaciones[0]).toMatchObject({ propietario_nombre: "Ana", operacion: "venta", tipo: "casa", barrio: "Belgrano", estado: "pendiente", canal_origen: "whatsapp", conversacion_id: "c1" });
  });

  it("guarda la búsqueda del bot para el cruce", async () => {
    const { db, sb } = base();
    await registrarDelBot(sb, { ...comun, respuesta: { intencion: "CONSULTA", datos_detectados: { interes: "busco depto 3 ambientes en Núñez para comprar", presupuesto: "hasta 150 mil dólares" } } });
    expect(db.tablas.busquedas_lead).toHaveLength(1);
    expect(db.tablas.busquedas_lead[0]).toMatchObject({ lead_origen: "whatsapp", lead_id: "c1", operacion: "venta", tipos: ["departamento"], zonas: ["Núñez"], presupuesto_max: 150000, moneda: "USD", creada_por_bot: true });
  });

  it("presupuesto en borrador al negociar una de la cartera", async () => {
    const { db, sb } = base();
    await registrarDelBot(sb, { ...comun, respuesta: { intencion: "NEGOCIAR", datos_detectados: { propiedad_codigo: "v206", presupuesto: "110 mil" } } });
    expect(db.tablas.presupuestos).toHaveLength(1);
    const p = db.tablas.presupuestos[0];
    expect(p).toMatchObject({ propiedad_id: "p1", operacion: "venta", precio: 120000, moneda: "USD", estado: "borrador", conversacion_id: "c1" });
    expect(p.total).toBeGreaterThan(120000);
    expect(p.notas).toContain("110.000");
  });
});
