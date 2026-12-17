import { describe, expect, it } from "vitest";
import { alertaAviso, embudo, masConsultadas, porCanal, tasaConsulta } from "./marketing";

describe("marketing", () => {
  it("embudo con conversión sobre el paso anterior", () => {
    const e = embudo([{ clave: "a", texto: "Charlas", cantidad: 200 }, { clave: "b", texto: "Visitas", cantidad: 50 }, { clave: "c", texto: "Ventas", cantidad: 10 }]);
    expect(e.map((p) => p.conversion)).toEqual([null, 25, 20]);
  });
  it("leads por canal", () => {
    expect(porCanal(["whatsapp", "whatsapp", "instagram", "whatsapp"])[0]).toEqual({ canal: "whatsapp", cantidad: 3, pct: 75 });
  });
  it("alertas de los avisos", () => {
    expect(alertaAviso({ visitas: 10, preguntas: 0, contactos: 0, dias: 14 })).toBe("sin_visitas");
    expect(alertaAviso({ visitas: 900, preguntas: 4, contactos: 2, dias: 20 })).toBe("mirado_sin_consultas");
    expect(alertaAviso({ visitas: 300, preguntas: 8, contactos: 4, dias: 20 })).toBe("rinde_bien");
    expect(alertaAviso({ visitas: 0, preguntas: 0, contactos: 0, dias: 3 })).toBeNull();
    expect(tasaConsulta({ visitas: 200, preguntas: 3, contactos: 1 })).toBe(2);
  });
  it("las más consultadas", () => {
    expect(masConsultadas([{ id: "a" }, { id: "b" }, { id: "c" }], { a: 1, b: 5 })).toEqual([{ id: "b", consultas: 5 }, { id: "a", consultas: 1 }]);
  });
});

describe("portales", () => {
  it("origen del lead a portal", async () => {
    const { portalDeOrigen, costoPorLead } = await import("./marketing");
    expect(portalDeOrigen("MercadoLibre")).toBe("Mercado Libre");
    expect(portalDeOrigen("Zonaprop")).toBe("Zonaprop");
    expect(portalDeOrigen("busqueda-alquiler")).toBe("Otro");
    expect(costoPorLead(300000, 12)).toBe(25000);
    expect(costoPorLead(300000, 0)).toBeNull();
  });
});
