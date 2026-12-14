import { describe, expect, it } from "vitest";
import { calcularPresupuesto, mensajePresupuesto } from "./presupuesto";

describe("presupuesto de venta", () => {
  it("suma honorarios, escribano y sellos al precio", () => {
    const c = calcularPresupuesto({ operacion: "venta", precio: 100_000, moneda: "USD", honorarios_pct: 4, escritura_pct: 2, sellos_pct: 1.75 });
    expect(c.lineas.map((l) => l.monto)).toEqual([100_000, 4_000, 2_000, 1_750]);
    expect(c.gastos).toBe(7_750);
    expect(c.total).toBe(107_750);
  });
  it("sin porcentajes usa los habituales y suma otros gastos", () => {
    const c = calcularPresupuesto({ operacion: "venta", precio: 80_000, moneda: "USD", honorarios_pct: null, otros_gastos: 500, otros_detalle: "Certificados" });
    expect(c.lineas.at(-1)).toEqual({ concepto: "Certificados", detalle: null, monto: 500 });
    expect(c.total).toBe(80_000 + 3_200 + 1_600 + 1_400 + 500);
  });
  it("un porcentaje en cero saca la línea", () => {
    const c = calcularPresupuesto({ operacion: "venta", precio: 50_000, moneda: "USD", honorarios_pct: 0, escritura_pct: 0, sellos_pct: 0 });
    expect(c.lineas).toHaveLength(1);
    expect(c.gastos).toBe(0);
  });
});

describe("presupuesto de alquiler", () => {
  it("primer mes, depósito y honorarios sobre el total del contrato", () => {
    const c = calcularPresupuesto({ operacion: "alquiler", precio: 600_000, moneda: "ARS", honorarios_pct: 4.15, deposito_meses: 1, meses_contrato: 24 });
    expect(c.lineas.map((l) => l.concepto)).toEqual(["Primer mes de alquiler", "Depósito en garantía", "Honorarios de la inmobiliaria"]);
    expect(c.lineas[2].monto).toBe(Math.round(600_000 * 24 * 0.0415));
    expect(c.total).toBe(600_000 + 600_000 + 597_600);
  });
});

describe("mensaje", () => {
  it("arma el texto para WhatsApp con el total", () => {
    const m = mensajePresupuesto({ operacion: "venta", precio: 100_000, moneda: "USD", honorarios_pct: 4, escritura_pct: 2, sellos_pct: 1.75, cliente_nombre: "Lucas Méndez", propiedad_descripcion: "el 3 ambientes de Temperley", valido_hasta: "2026-12-20" });
    expect(m).toContain("Hola Lucas");
    expect(m).toContain("*Total a tener para comprar: USD 107.750*");
    expect(m).toContain("Vale hasta el 20/12.");
  });
});
