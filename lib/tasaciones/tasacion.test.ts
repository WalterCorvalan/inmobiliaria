import { describe, expect, it } from "vitest";
import { ajusteAntiguedad, m2Ponderados, mensajeTasacion, redondeoPublicable, tasar } from "./tasacion";

describe("tasación", () => {
  it("pondera los m²: semicubierta a la mitad y descubierta al 30 %", () => {
    expect(m2Ponderados({ cubierta: 60, semicubierta: 10, descubierta: 20 })).toBe(71);
  });
  it("la antigüedad resta desde los 5 años, con tope", () => {
    expect(ajusteAntiguedad(3)).toBe(0);
    expect(ajusteAntiguedad(25)).toBe(-10);
    expect(ajusteAntiguedad(80)).toBe(-15);
  });
  it("usa la mediana de los comparables, ajusta por estado y redondea", () => {
    const r = tasar({ cubierta: 50, moneda: "USD", conservacion: "muy_bueno", antiguedad: 15, comparables: [{ precio: 100_000, m2: 50 }, { precio: 120_000, m2: 50 }, { precio: 300_000, m2: 50 }] });
    // mediana 2.400 USD/m², +4 % estado −5 % antigüedad = −1 %
    expect(r?.precioM2Base).toBe(2400);
    expect(r?.ajustePct).toBe(-1);
    expect(r?.sugerido).toBe(119_000);
    expect(r?.minimo).toBeLessThan(r!.sugerido);
    expect(r?.maximo).toBeGreaterThan(r!.sugerido);
  });
  it("sin comparables usa el precio por m² de referencia; sin nada, no tasa", () => {
    expect(tasar({ cubierta: 40, moneda: "USD", comparables: [], precioM2Referencia: 2000 })?.sugerido).toBe(80_000);
    expect(tasar({ cubierta: 40, moneda: "USD", comparables: [] })).toBeNull();
    expect(tasar({ moneda: "USD", comparables: [{ precio: 1, m2: 1 }] })).toBeNull();
  });
  it("redondea en pesos a 100 mil", () => {
    expect(redondeoPublicable(612_345, "ARS")).toBe(600_000);
  });
  it("arma el mensaje para el dueño", () => {
    const m = mensajeTasacion({ propietario_nombre: "Marta Iglesias", direccion: "Cuba 2300", operacion: "venta", moneda: "USD", valor_sugerido: 119_000, valor_minimo: 113_000, valor_maximo: 125_000, m2: 50, comparables: 3 });
    expect(m).toContain("Hola Marta");
    expect(m).toContain("*Valor sugerido de venta: USD 119.000*");
    expect(m).toContain("3 propiedades parecidas");
  });
});
