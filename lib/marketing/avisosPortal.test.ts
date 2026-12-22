import { describe, expect, it } from "vitest";
import { alertaAviso, costoPorConsulta, diasPublicado, tasaConsulta } from "./avisosPortal";

describe("rendimiento de avisos por portal", () => {
  it("dice qué le pasa a cada aviso recién después de una semana", () => {
    expect(alertaAviso({ visitas: 10, preguntas: 0, contactos: 0, dias: 14 })).toBe("sin_visitas");
    expect(alertaAviso({ visitas: 900, preguntas: 4, contactos: 2, dias: 20 })).toBe("mirado_sin_consultas");
    expect(alertaAviso({ visitas: 300, preguntas: 4, contactos: 2, dias: 20 })).toBe("rinde_bien");
    expect(alertaAviso({ visitas: 0, preguntas: 0, contactos: 0, dias: 3 })).toBeNull();
    expect(tasaConsulta({ visitas: 200, preguntas: 3, contactos: 1 })).toBe(2);
    expect(tasaConsulta({ visitas: 0, preguntas: 3, contactos: 1 })).toBe(0);
  });
  it("costo por consulta y días publicado", () => {
    expect(costoPorConsulta(90_000, 30)).toBe(3000);
    expect(costoPorConsulta(90_000, 0)).toBeNull();
    expect(costoPorConsulta(0, 10)).toBeNull();
    expect(diasPublicado("2026-12-01T12:00:00Z", new Date("2026-12-11T12:00:00Z"))).toBe(10);
    expect(diasPublicado("cualquiera")).toBe(0);
  });
});
