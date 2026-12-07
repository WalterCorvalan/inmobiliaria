import { describe, expect, it } from "vitest";
import { COLUMNAS_TABLERO, ESTADOS_QUE_PISA_EL_SISTEMA, etapaDe, etapaFinal, etiquetaEtapa, indiceEtapa, textoCambioEtapa } from "./etapasLead";

describe("etapas de venta", () => {
  it("siete columnas en orden, con Descartado al final", () => {
    expect(COLUMNAS_TABLERO.map((c) => c.etiqueta)).toEqual(["Nuevo", "Contactado", "Visita", "Negociación", "Reservado", "Cerrado", "Descartado"]);
  });

  it("los estados viejos caen en su etapa", () => {
    expect(etapaDe("calificando")).toBe("asignado");
    expect(etapaDe(null)).toBe("nuevo");
    expect(etapaDe("raro")).toBe("nuevo");
    expect(etiquetaEtapa("convertido")).toBe("Cerrado");
    expect(etiquetaEtapa("perdido")).toBe("Descartado");
  });

  it("orden y finales", () => {
    expect(indiceEtapa("visita")).toBeGreaterThan(indiceEtapa("asignado"));
    expect(indiceEtapa("reservado")).toBe(4);
    expect(indiceEtapa("perdido")).toBe(-1);
    expect([etapaFinal("convertido"), etapaFinal("perdido"), etapaFinal("reservado")]).toEqual([true, true, false]);
  });

  it("el sistema solo pisa las primeras etapas", () => {
    expect(ESTADOS_QUE_PISA_EL_SISTEMA).not.toContain("visita");
    expect(ESTADOS_QUE_PISA_EL_SISTEMA).toContain("calificando");
  });

  it("texto del historial", () => {
    expect(textoCambioEtapa("calificando", "visita")).toBe("Pasó de Contactado a Visita");
    expect(textoCambioEtapa("visita", "reservado", "desde el tablero")).toBe("Pasó de Visita a Reservado (desde el tablero)");
  });
});
