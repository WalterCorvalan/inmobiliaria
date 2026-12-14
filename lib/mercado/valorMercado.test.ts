import { describe, expect, it } from "vitest";
import { mediana, valorDeMercado, type ParaComparar } from "./valorMercado";

const p = (id: string, precio: number, m2: number, barrio = "Belgrano", extra: Partial<ParaComparar> = {}): ParaComparar => ({
  id, tipo: "departamento", operacion: "venta", precio, moneda: "USD", barrio, ciudad: "CABA", superficie_total: m2, superficie_cubierta: m2, estado: "disponible", ...extra,
});

describe("valor de mercado", () => {
  it("mediana", () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
  });
  it("compara con el barrio si hay al menos 3 y dice si está cara", () => {
    const yo = p("x", 150_000, 50);
    const r = valorDeMercado(yo, [yo, p("a", 100_000, 50), p("b", 110_000, 50), p("c", 120_000, 50), p("d", 500_000, 50, "Palermo")]);
    expect(r?.alcance).toBe("barrio");
    expect(r?.cantidad).toBe(3);
    expect(r?.m2Mediana).toBe(2200);
    expect(r?.estimado).toBe(110_000);
    expect(r?.posicion).toBe("cara");
  });
  it("si el barrio tiene pocas pasa a la ciudad, y deja afuera otro tipo, otra moneda y las pausadas", () => {
    const yo = p("x", 100_000, 50, "Coghlan");
    const r = valorDeMercado(yo, [p("a", 100_000, 50), p("b", 105_000, 50, "Núñez"), p("c", 95_000, 50, "Saavedra"),
      p("d", 1, 50, "Saavedra", { moneda: "ARS" }), p("e", 1, 50, "Saavedra", { tipo: "casa" }), p("f", 1, 50, "Saavedra", { estado: "pausada" })]);
    expect(r?.alcance).toBe("ciudad");
    expect(r?.cantidad).toBe(3);
    expect(r?.posicion).toBe("en_precio");
  });
  it("sin comparables devuelve null", () => {
    expect(valorDeMercado(p("x", 1, 1), [])).toBeNull();
  });
});
