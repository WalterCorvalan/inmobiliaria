import { describe, expect, it } from "vitest";
import { avancePapeles, costoPapeles, PAPELES_SUGERIDOS, papelesPorVencer, papelesVencidos, siguienteEstado } from "./papeles";

describe("papeles de la operación", () => {
  it("avance", () => {
    expect(avancePapeles([{ estado: "listo" }, { estado: "pendiente" }, { estado: "en_curso" }, { estado: "listo" }])).toEqual({ listos: 2, total: 4, pct: 50 });
    expect(avancePapeles([])).toEqual({ listos: 0, total: 0, pct: 0 });
  });
  it("vencidos y por vencer (los listos no cuentan)", () => {
    const p = [{ estado: "pendiente" as const, vence: "2026-12-20" }, { estado: "listo" as const, vence: "2026-12-01" }, { estado: "en_curso" as const, vence: "2026-12-30" }, { estado: "pendiente" as const, vence: null }];
    expect(papelesVencidos(p, "2026-12-28")).toHaveLength(1);
    expect(papelesPorVencer(p, "2026-12-28", "2027-01-04")).toEqual([p[2]]);
  });
  it("costos por moneda sin mezclar", () => {
    expect(costoPapeles([{ costo: 120, moneda: "USD" }, { costo: 45000, moneda: "ARS" }, { costo: null, moneda: "USD" }, { costo: 30, moneda: "USD" }])).toEqual({ USD: 150, ARS: 45000 });
  });
  it("ciclo de estados y listas sugeridas", () => {
    expect(siguienteEstado("pendiente")).toBe("en_curso");
    expect(siguienteEstado("listo")).toBe("pendiente");
    expect(PAPELES_SUGERIDOS.venta).toContain("Escritura firmada");
    expect(PAPELES_SUGERIDOS.alquiler).toContain("Contrato firmado");
  });
});
