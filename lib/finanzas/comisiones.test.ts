import { describe, expect, it } from "vitest";
import { comisionesPorAsesor, totalComisiones } from "./comisiones";
import type { OperacionCerrada } from "./operaciones";

const op = (p: Partial<OperacionCerrada>): OperacionCerrada => ({
  id: "o", fecha: "2026-12-10", tipo: "venta", propiedad_id: null, propiedad_descripcion: null, reserva_id: null, cliente_nombre: "Ana", cliente_telefono: null,
  valor: 100000, moneda: "USD", honorarios_pct: 3, honorarios_monto: null, asesor_id: "a", asesor_pct: 30, notas: null, ...p,
});

describe("comisiones de asesores", () => {
  it("suma por asesor y por moneda, sin mezclar", () => {
    const r = comisionesPorAsesor([
      op({}), op({ tipo: "alquiler", valor: 600000, moneda: "ARS", honorarios_pct: 100 }), op({ asesor_id: "b" }), op({ fecha: "2026-11-30" }),
    ], "2026-12-01", "2026-12-31");
    expect(r[0]).toMatchObject({ asesor_id: "a", ventas: 1, alquileres: 1, honorarios: { USD: 3000, ARS: 600000 }, comision: { USD: 900, ARS: 180000 } });
    expect(r[1].asesor_id).toBe("b");
    expect(totalComisiones(r)).toEqual({ USD: 1800, ARS: 180000 });
  });
  it("sin operaciones, lista vacía", () => {
    expect(comisionesPorAsesor([], "2026-12-01", "2026-12-31")).toEqual([]);
  });
});
