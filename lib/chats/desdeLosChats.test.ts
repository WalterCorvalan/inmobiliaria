import { describe, expect, it } from "vitest";
import { busquedaDeInteres, diaCorto, leerPresupuesto, operacionesDeLaRespuesta, resumenItems, unificar } from "./desdeLosChats";

const cartera = [{ codigo: "V201", estado: "disponible" }, { codigo: "A102", estado: "reservada" }];

describe("operacionesDeLaRespuesta", () => {
  it("visita con día y horario", () => {
    expect(operacionesDeLaRespuesta({ intencion: "VISITA", datos_detectados: { dia_visita: "jueves", horario_visita: "11:00", propiedad_codigo: "A102" } }, cartera)).toEqual(["visita"]);
  });
  it("tasación cuando quiere vender o alquilar lo suyo", () => {
    expect(operacionesDeLaRespuesta({ intencion: "TASACION", datos_detectados: { interes: "vender mi depto en Núñez" } }, cartera)).toEqual(["tasacion"]);
  });
  it("presupuesto cuando quiere negociar una propiedad de la cartera", () => {
    expect(operacionesDeLaRespuesta({ intencion: "NEGOCIAR", datos_detectados: { propiedad_codigo: "v201" } }, cartera)).toEqual(["presupuesto"]);
    expect(operacionesDeLaRespuesta({ intencion: "NEGOCIAR", datos_detectados: { propiedad_codigo: "Z999" } }, cartera)).toEqual([]);
  });
  it("búsqueda cuando dice qué busca sin elegir una", () => {
    expect(operacionesDeLaRespuesta({ intencion: "CONSULTA", datos_detectados: { interes: "casa con jardín en zona sur" } }, cartera)).toEqual(["busqueda"]);
    expect(operacionesDeLaRespuesta({ intencion: "CONSULTA", datos_detectados: { interes: "ok" } }, cartera)).toEqual([]);
  });
});

describe("leerPresupuesto y busquedaDeInteres", () => {
  it("dólares para comprar, pesos para alquilar", () => {
    expect(leerPresupuesto("hasta 120 mil dólares")).toEqual({ monto: 120000, moneda: "USD" });
    expect(leerPresupuesto("120 mil")).toEqual({ monto: 120000, moneda: "USD" });
    expect(leerPresupuesto("700 mil")).toEqual({ monto: 700000, moneda: "ARS" });
    expect(leerPresupuesto("$ 550.000")).toEqual({ monto: 550000, moneda: "ARS" });
    expect(leerPresupuesto("no sé")).toBeNull();
  });
  it("arma la búsqueda para el cruce", () => {
    expect(busquedaDeInteres("depto de 2 ambientes para alquilar", "700 mil")).toMatchObject({ operacion: "alquiler", tipos: ["departamento"], ambientes_min: 2, presupuesto_max: 700000, moneda: "ARS" });
    expect(busquedaDeInteres("comprar casa", "150 mil dólares")).toMatchObject({ operacion: "venta", tipos: ["casa"], moneda: "USD" });
    expect(busquedaDeInteres("depto 2 ambientes", "650 mil")).toMatchObject({ operacion: "alquiler" });
  });
});

describe("unificar", () => {
  it("junta lo que vino de los chats, deja afuera lo cargado a mano y ordena", () => {
    const items = unificar({
      visitas: [
        { id: "v1", canal_origen: "whatsapp", nombre_cliente: "Carolina", fecha_visita: "2026-12-17", horario_visita: "11:00:00", propiedad_codigo: "A102", created_at: "2026-12-13T10:00:00Z", conversacion_id: "c1" },
        { id: "v2", canal_origen: null, nombre_cliente: "A mano", created_at: "2026-12-13T11:00:00Z" },
      ],
      tasaciones: [{ id: "t1", canal_origen: "WhatsApp", propietario_nombre: "Valeria", operacion: "venta", tipo: "departamento", barrio: "Núñez", created_at: "2026-12-13T12:00:00Z" }],
      busquedas: [{ id: "b1", lead_origen: "rodi", lead_id: "r1", lead_nombre: "Lucía", operacion: "alquiler", tipos: ["departamento"], zonas: ["Belgrano"], presupuesto_max: 550000, moneda: "ARS", created_at: "2026-12-12T12:00:00Z" },
        { id: "b2", lead_origen: "manual", lead_id: "m1", created_at: "2026-12-12T12:00:00Z" }],
      presupuestos: [{ id: "p1", canal_origen: "instagram", cliente_nombre: "Martín", tipo: "compra", propiedad_descripcion: "V201", created_at: "2026-12-11T12:00:00Z" }],
      solicitudes: [{ id: "w1", tipo: "tasacion", nombre: "Ana", created_at: "2026-12-10T12:00:00Z" }],
    });
    expect(items.map((i) => i.id)).toEqual(["t1", "v1", "b1", "p1", "w1"]);
    expect(items[0].titulo).toBe("Quiere vender su departamento en Núñez");
    expect(items[1]).toMatchObject({ titulo: "Visita · A102", detalle: "jue 17/12 · 11:00", hrefCharla: "/panel/whatsapp?conversacion=c1" });
    expect(items[2].titulo).toBe("Busca departamento en alquiler en Belgrano");
    expect(items[2].detalle).toBe("Hasta $ 550.000");
  });
  it("resumen por tipo y de la semana", () => {
    const r = resumenItems([{ tipo: "visita", fecha: "2026-12-12T10:00:00Z" }, { tipo: "tasacion", fecha: "2026-11-01T10:00:00Z" }], new Date("2026-12-13T12:00:00Z"));
    expect(r).toMatchObject({ total: 2, recientes: 1 });
    expect(r.porTipo.tasacion).toBe(1);
    expect(diaCorto("2026-12-14")).toBe("lun 14/12");
  });
});
