import { describe, expect, it } from "vitest";
import { resumenTasaciones, siguientePaso, textoTasacion } from "./tasaciones";

describe("resumenTasaciones", () => {
  it("cuenta abiertas, para tasar, tasadas y el % de captación", () => {
    const hoy = new Date("2026-12-13T12:00:00Z");
    const r = resumenTasaciones([
      { estado: "nueva", created_at: "2026-12-12T10:00:00Z" },
      { estado: "visita", created_at: "2026-12-01T10:00:00Z" },
      { estado: "tasada", created_at: "2026-11-20T10:00:00Z" },
      { estado: "captada", created_at: "2026-10-01T10:00:00Z" },
      { estado: "captada", created_at: "2026-10-05T10:00:00Z" },
      { estado: "perdida", created_at: "2026-09-01T10:00:00Z" },
    ], hoy);
    expect(r).toEqual({ abiertas: 3, paraTasar: 2, tasadas: 1, captadas: 2, nuevasDelMes: 3, captacionPct: 67 });
  });
  it("sin cerradas no hay porcentaje", () => {
    expect(resumenTasaciones([]).captacionPct).toBeNull();
  });
});

describe("siguientePaso y texto", () => {
  it("dice qué hacer", () => {
    expect(siguientePaso({ estado: "nueva", fecha_visita: null, valor_sugerido: null })).toBe("Llamar y agendar la visita");
    expect(siguientePaso({ estado: "tasada", fecha_visita: null, valor_sugerido: 120000 })).toContain("autorización");
  });
  it("mensaje con el rango", () => {
    const t = textoTasacion({ propietario_nombre: "Valeria Torres", operacion: "venta", direccion: null, barrio: "Núñez", valor_desde: 175000, valor_hasta: 190000, moneda: "USD" }, "Propiedades del Sur");
    expect(t).toContain("¡Hola Valeria!");
    expect(t).toContain("entre USD 175.000 y USD 190.000");
    expect(textoTasacion({ propietario_nombre: "X", operacion: "venta", direccion: null, barrio: null, valor_desde: null, valor_hasta: null, moneda: "USD" }, "X")).toBeNull();
  });
});
