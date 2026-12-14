import { describe, expect, it } from "vitest";
import { busquedaDeTexto, leerPresupuesto, queArmaElBot, resumenDesdeChats, unificarDesdeChats } from "./desdeChats";

const cartera = [{ codigo: "V206", estado: "disponible" }];

describe("qué arma el bot", () => {
  it("visita con día y horario, tasación por intención", () => {
    expect(queArmaElBot({ intencion: "VISITA", datos_detectados: { dia_visita: "lunes 14", horario_visita: "11:00", propiedad_codigo: "V206" } }, cartera)).toEqual(["visita"]);
    expect(queArmaElBot({ intencion: "TASACION", datos_detectados: { interes: "vender mi depto en Belgrano" } }, cartera)).toEqual(["tasacion"]);
  });
  it("presupuesto si negocia una propiedad de la cartera", () => {
    expect(queArmaElBot({ intencion: "NEGOCIAR", datos_detectados: { propiedad_codigo: "v206" } }, cartera)).toEqual(["presupuesto"]);
  });
  it("búsqueda si dice algo concreto y no eligió ninguna", () => {
    expect(queArmaElBot({ intencion: "CONSULTA", datos_detectados: { interes: "un 3 ambientes para comprar" } }, cartera)).toEqual(["busqueda"]);
    expect(queArmaElBot({ intencion: "CONSULTA", datos_detectados: { interes: "info" } }, cartera)).toEqual([]);
  });
});

describe("leer presupuesto y búsqueda", () => {
  it("entiende dólares y pesos", () => {
    expect(leerPresupuesto("hasta 120 mil dólares")).toEqual({ monto: 120_000, moneda: "USD" });
    expect(leerPresupuesto("USD 95.000")).toEqual({ monto: 95_000, moneda: "USD" });
    expect(leerPresupuesto("700 mil pesos", "alquiler")).toEqual({ monto: 700_000, moneda: "ARS" });
    expect(leerPresupuesto("150 mil")).toEqual({ monto: 150_000, moneda: "USD" });
    expect(leerPresupuesto("600 mil", "alquiler")).toEqual({ monto: 600_000, moneda: "ARS" });
    expect(leerPresupuesto("nada")).toBeNull();
  });
  it("arma la búsqueda con los barrios de la cartera", () => {
    const b = busquedaDeTexto("busco depto 2 ambientes para alquilar en Nuñez o Belgrano", "hasta 650 mil", ["Belgrano", "Núñez", "Palermo"]);
    expect(b).toMatchObject({ operacion: "alquiler", tipos: ["departamento"], zonas: ["Belgrano", "Núñez"], ambientes_min: 2, presupuesto_max: 650_000, moneda: "ARS", util: true });
    expect(busquedaDeTexto("monoambiente", null, []).ambientes_min).toBe(1);
  });
});

describe("lista unificada", () => {
  it("junta lo de los chats, deja afuera lo cargado a mano y ordena por fecha", () => {
    const l = unificarDesdeChats({
      visitas: [{ id: "v1", canal_origen: "whatsapp", nombre_cliente: "Ana", fecha_visita: "2026-12-14", horario_visita: "11:00", created_at: "2026-12-13T10:00:00Z", conversacion_id: "c1" }, { id: "v2", canal_origen: "manual", created_at: "2026-12-13T11:00:00Z" }],
      tasaciones: [{ id: "t1", canal_origen: "Web", propietario_nombre: "Beto", operacion: "venta", barrio: "Núñez", created_at: "2026-12-13T12:00:00Z" }],
      busquedas: [{ id: "b1", lead_origen: "instagram", lead_id: "c3", creada_por_bot: true, tipos: ["casa"], zonas: ["Banfield"], operacion: "venta", created_at: "2026-12-12T12:00:00Z" }, { id: "b2", lead_origen: "instagram", creada_por_bot: false, created_at: "2026-12-12T12:00:00Z" }],
    });
    expect(l.map((x) => x.id)).toEqual(["t1", "v1", "b1"]);
    expect(l[0]).toMatchObject({ canal: "rodi", titulo: "Tasar para vender · Núñez" });
    expect(l[1].hrefCharla).toBe("/panel/whatsapp?conversacion=c1");
    expect(l[1].detalle).toBe("lun 14/12 · 11:00");
    expect(resumenDesdeChats(l, new Date("2026-12-14T00:00:00Z")).porTipo).toMatchObject({ visita: 1, tasacion: 1, busqueda: 1, presupuesto: 0 });
  });
});
