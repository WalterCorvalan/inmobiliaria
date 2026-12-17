import { describe, expect, it } from "vitest";
import { cuentaPresupuesto, estaVencido, linkWhatsapp, monto, textoPresupuesto, type Presupuesto } from "./presupuesto";

const compra: Presupuesto = { tipo: "compra", cliente_nombre: "Camila Torres", propiedad_descripcion: "2 ambientes en Belgrano (V201)", precio: 118000, moneda: "USD", descuento: 3000 };
const alquiler: Presupuesto = { tipo: "alquiler", cliente_nombre: "Carolina", propiedad_descripcion: "2 ambientes en Belgrano (A102)", precio: 690000, moneda: "ARS", expensas: 110000 };

describe("cuentaPresupuesto: compra", () => {
  it("honorarios 3 % y escribanía 2 % sobre el precio acordado", () => {
    const k = cuentaPresupuesto(compra);
    expect(k.base).toBe(115000);
    expect(k.lineas).toEqual([{ concepto: "Honorarios inmobiliaria (3 %)", monto: 3450 }, { concepto: "Escribanía (2 %)", monto: 2300 }]);
    expect(k.total).toBe(120750);
    expect(k.deSuBolsillo).toBeNull();
  });
  it("con crédito: lo que pone de su bolsillo", () => {
    const k = cuentaPresupuesto({ ...compra, credito_monto: 80000, sellos_pct: 1.2, otros_gastos: 500 });
    expect(k.lineas.map((l) => l.concepto)).toContain("Sellos (1,2 %)");
    expect(k.deSuBolsillo).toBe(k.total - 80000);
  });
  it("el crédito no puede ser más que el precio", () => {
    expect(cuentaPresupuesto({ ...compra, credito_monto: 999999 }).deSuBolsillo).toBe(cuentaPresupuesto(compra).total - 115000);
  });
});

describe("cuentaPresupuesto: alquiler", () => {
  it("primer mes, expensas, un mes de depósito y un mes de honorarios", () => {
    const k = cuentaPresupuesto(alquiler);
    expect(k.lineas.map((l) => l.monto)).toEqual([110000, 690000, 690000]);
    expect(k.total).toBe(690000 + 110000 + 690000 + 690000);
  });
  it("sellado sobre el total del contrato y caución", () => {
    const k = cuentaPresupuesto({ ...alquiler, sellos_pct: 0.5, contrato_meses: 24, seguro_caucion: 150000, honorarios_pct: 50 });
    expect(k.lineas.find((l) => l.concepto.startsWith("Sellado"))?.monto).toBe(82800);
    expect(k.lineas.find((l) => l.concepto.startsWith("Honorarios"))?.concepto).toBe("Honorarios (50 % de un mes)");
    expect(k.lineas.find((l) => l.concepto === "Seguro de caución")?.monto).toBe(150000);
  });
});

describe("texto y WhatsApp", () => {
  it("el mensaje lleva el total y el signo pegado al número", () => {
    const t = textoPresupuesto({ ...alquiler, valido_hasta: "2026-12-20" }, "Propiedades del Sur");
    expect(t).toContain("¡Hola Carolina!");
    expect(t).toContain("Alquiler: $690.000 por mes");
    expect(t).toContain("Para entrar necesitás: $2.180.000");
    expect(t).toContain("Válido hasta el 20/12/2026.");
    expect(monto(118000, "USD")).toBe("USD 118.000");
  });
  it("link de WhatsApp solo con teléfono", () => {
    expect(linkWhatsapp("11 5000-4444", "hola")).toBe("https://wa.me/5491150004444?text=hola");
    expect(linkWhatsapp("123", "hola")).toBeNull();
  });
  it("vencido", () => {
    expect(estaVencido({ estado: "enviado", valido_hasta: "2026-12-01" }, "2026-12-13")).toBe(true);
    expect(estaVencido({ estado: "aceptado", valido_hasta: "2026-12-01" }, "2026-12-13")).toBe(false);
  });
});
