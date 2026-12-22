import { describe, expect, it } from "vitest";
import { charlaNombraPropiedad, honorariosEsperados, lineaDeTiempo, puntosPrecio, rentabilidad, resumenPrecios } from "./ficha";

describe("honorariosEsperados", () => {
  it("venta: 3 % del precio por defecto", () => {
    expect(honorariosEsperados({ operacion: "venta", precio: 118000, moneda: "USD" })).toEqual({ monto: 3540, moneda: "USD", base: "3 % del precio" });
  });
  it("alquiler: un mes por defecto, o el porcentaje de un mes", () => {
    expect(honorariosEsperados({ operacion: "alquiler", precio: 690000, moneda: "ARS" })?.base).toBe("Un mes de alquiler");
    expect(honorariosEsperados({ operacion: "alquiler", precio: 600000, moneda: "ARS", honorarios_pct: 50 })?.monto).toBe(300000);
  });
  it("el monto fijo gana y sin precio no hay cuenta", () => {
    expect(honorariosEsperados({ operacion: "venta", precio: 100000, moneda: "USD", honorarios_monto: 2500 })?.monto).toBe(2500);
    expect(honorariosEsperados({ operacion: "venta", precio: null, moneda: "USD" })).toBeNull();
  });
});

describe("rentabilidad", () => {
  it("resta los gastos de la misma moneda y da el porcentaje", () => {
    const r = rentabilidad({ operacion: "venta", precio: 100000, moneda: "USD" }, [
      { categoria: "portales", monto: 200, moneda: "USD" }, { categoria: "fotos", monto: 100, moneda: "USD" },
    ]);
    expect(r.porMoneda.USD).toEqual({ honorarios: 3000, gastos: 300, resultado: 2700 });
    expect(r.gastosSobreHonorariosPct).toBe(10);
  });
  it("nunca suma pesos con dólares", () => {
    const r = rentabilidad({ operacion: "venta", precio: 100000, moneda: "USD" }, [{ categoria: "portales", monto: 300000, moneda: "ARS" }]);
    expect(r.porMoneda.USD?.resultado).toBe(3000);
    expect(r.porMoneda.ARS?.resultado).toBe(-300000);
    expect(r.gastosSobreHonorariosPct).toBeNull();
  });
  it("agrupa por categoría de mayor a menor", () => {
    const r = rentabilidad({ operacion: "alquiler", precio: 500000, moneda: "ARS" }, [
      { categoria: "fotos", monto: 50000, moneda: "ARS" }, { categoria: "portales", monto: 80000, moneda: "ARS" }, { categoria: "fotos", monto: 40000, moneda: "ARS" },
    ]);
    expect(r.gastosPorCategoria.map((g) => [g.categoria, g.total])).toEqual([["fotos", 90000], ["portales", 80000]]);
  });
});

describe("precios", () => {
  const cambios = [
    { precio_anterior: null, precio_nuevo: 130000, moneda: "USD" as const, created_at: "2026-09-01T10:00:00Z" },
    { precio_anterior: 130000, precio_nuevo: 125000, moneda: "USD" as const, created_at: "2026-10-01T10:00:00Z" },
    { precio_anterior: 125000, precio_nuevo: 118000, moneda: "USD" as const, created_at: "2026-11-01T10:00:00Z" },
  ];
  it("cuenta las bajas y cuánto bajó", () => {
    expect(resumenPrecios(cambios, "USD")).toEqual({ bajas: 2, subas: 0, bajado: 12000, primerPrecio: 130000 });
  });
  it("arma los puntos del gráfico con el precio de hoy", () => {
    expect(puntosPrecio(cambios, "USD", 118000, "2026-12-13").map((p) => p.precio)).toEqual([130000, 125000, 118000]);
    expect(puntosPrecio([], "USD", 99000, "2026-12-13")).toHaveLength(2);
  });
});

describe("lineaDeTiempo", () => {
  it("ordena de lo más nuevo a lo más viejo y saca repetidos", () => {
    const e = lineaDeTiempo([
      { fecha: "2026-11-01", tipo: "alta", titulo: "Entró" },
      { fecha: "2026-12-01", tipo: "visita", titulo: "Visita" },
      { fecha: "2026-12-01", tipo: "visita", titulo: "Visita" },
      { fecha: "", tipo: "gasto", titulo: "Sin fecha" },
    ]);
    expect(e.map((x) => x.tipo)).toEqual(["visita", "alta"]);
  });
});

describe("charlaNombraPropiedad", () => {
  const p = { codigo: "V206", tipo: "casa", barrio: "Banfield" };
  it("por código o por tipo y barrio", () => {
    expect(charlaNombraPropiedad("Quiere comprar la V206 con pileta", p)).toBe(true);
    expect(charlaNombraPropiedad("Busca una casa en Banfield con jardín", p)).toBe(true);
    expect(charlaNombraPropiedad("Busca un depto en Banfield", p)).toBe(false);
    expect(charlaNombraPropiedad("", p)).toBe(false);
  });
  it("departamentos: ambientes o depto en el barrio", () => {
    expect(charlaNombraPropiedad("Vio el 2 ambientes de Belgrano", { codigo: "A102", tipo: "departamento", barrio: "Belgrano" })).toBe(true);
  });
});

describe("textoInformeDuenio", () => {
  it("resume vistas, consultas y visitas para el dueño", async () => {
    const { textoInformeDuenio } = await import("./ficha");
    const t = textoInformeDuenio({ duenio: "Roberto Díaz", titulo: "2 ambientes en Belgrano", inmobiliaria: "Propiedades del Sur", dias: 58, vistas: 9210, consultas: 55, visitas: 1, proximaVisita: "jue 17/12 a las 11:00" });
    expect(t).toContain("¡Hola Roberto!");
    expect(t).toContain("9.210 personas vieron los avisos");
    expect(t).toContain("1 visita");
    expect(t).toContain("Próxima visita: jue 17/12 a las 11:00.");
  });
});
