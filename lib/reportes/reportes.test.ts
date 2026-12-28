import { describe, expect, it } from "vitest";
import { canalesDeOperaciones, contarEnRango, contarPor, porMesContado, rangoPeriodo, rankingEquipo, variacion } from "./reportes";

describe("reportes", () => {
  it("este mes contra los mismos días del mes anterior", () => {
    expect(rangoPeriodo("mes", "2026-12-28")).toEqual({ actual: { desde: "2026-12-01", hasta: "2026-12-28" }, anterior: { desde: "2026-11-01", hasta: "2026-11-28" } });
    expect(rangoPeriodo("mes", "2026-03-31").anterior).toEqual({ desde: "2026-02-01", hasta: "2026-02-28" });
  });
  it("mes pasado, trimestre y año", () => {
    expect(rangoPeriodo("mes_pasado", "2026-01-15")).toEqual({ actual: { desde: "2025-12-01", hasta: "2025-12-31" }, anterior: { desde: "2025-11-01", hasta: "2025-11-30" } });
    expect(rangoPeriodo("trimestre", "2026-12-28").actual.desde).toBe("2026-09-30");
    expect(rangoPeriodo("anio", "2026-12-28")).toEqual({ actual: { desde: "2026-01-01", hasta: "2026-12-28" }, anterior: { desde: "2025-01-01", hasta: "2025-12-28" } });
  });
  it("cuenta en rango y variación", () => {
    expect(contarEnRango(["2026-12-01T10:00:00Z", "2026-11-30", null], { desde: "2026-12-01", hasta: "2026-12-31" })).toBe(1);
    expect(variacion(12, 10)).toBe(20);
    expect(variacion(3, 0)).toBeNull();
  });
  it("agrupa y ordena", () => {
    expect(contarPor(["a", "b", "b"], (x) => x)).toEqual([{ clave: "b", n: 2 }, { clave: "a", n: 1 }]);
  });
  it("ranking del equipo sin los que no hicieron nada", () => {
    const r = rankingEquipo([{ id: "a", nombre: "Ana" }, { id: "b", nombre: "Beto" }, { id: "c", nombre: "Caro" }], {
      leads: [{ vendedor_id: "a", created_at: "2026-12-02" }, { vendedor_id: "a", created_at: "2026-12-03" }, { vendedor_id: "b", created_at: "2026-12-03" }],
      visitas: [{ vendedor_id: "b", fecha_visita: "2026-12-05", estado: "Asistió" }, { vendedor_id: "a", fecha_visita: "2026-12-05", estado: "Cancelada" }],
      operaciones: [{ asesor_id: "b", fecha: "2026-12-10" }],
    }, { desde: "2026-12-01", hasta: "2026-12-31" });
    expect(r.map((x) => x.id)).toEqual(["b", "a"]);
    expect(r[0].conversion).toBe(100);
  });
  it("por mes, el último es el actual", () => {
    const r = porMesContado(["2026-12-01", "2026-11-20", "2026-11-21", "2026-06-01"], "2026-12-28", 6);
    expect(r.map((x) => x.etiqueta)).toEqual(["jul", "ago", "sep", "oct", "nov", "dic"]);
    expect(r.map((x) => x.n)).toEqual([0, 0, 0, 0, 2, 1]);
  });
});

describe("canal de cada operación", () => {
  it("por teléfono, después por nombre, y si no Sin dato", () => {
    const leads = [{ canal: "whatsapp", telefono: "5491141234567", nombre: "Ana" }, { canal: "instagram", telefono: null, nombre: "Beto Paz" }];
    expect(canalesDeOperaciones([
      { cliente_nombre: "Ana López", cliente_telefono: "11 4123-4567" }, { cliente_nombre: "beto paz", cliente_telefono: null }, { cliente_nombre: "Caro", cliente_telefono: null },
      { cliente_nombre: "Ana", cliente_telefono: "1141234567" },
    ], leads)).toEqual([{ clave: "whatsapp", n: 2 }, { clave: "instagram", n: 1 }, { clave: "sin_dato", n: 1 }]);
  });
});
