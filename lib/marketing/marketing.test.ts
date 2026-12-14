import { describe, expect, it } from "vitest";
import { armarAviso, costoPorLead, embudo, faltantesAviso, masConsultadas, porCanal, tituloAviso } from "./marketing";
import type { Propiedad } from "@/lib/propiedades/propiedades";

const prop = { titulo: "3 ambientes con balcón", tipo: "departamento", operacion: "venta", precio: 148000, moneda: "USD", expensas: 95000, barrio: "Belgrano", ciudad: "CABA", ambientes: 3, dormitorios: 2, banos: 1, cocheras: null, superficie_total: 70, superficie_cubierta: 65, descripcion: "Luminoso, al frente, a dos cuadras del subte.", codigo: "V201" } as const;

describe("marketing", () => {
  it("embudo con conversión sobre el paso anterior", () => {
    expect(embudo([{ clave: "a", texto: "A", cantidad: 100 }, { clave: "b", texto: "B", cantidad: 25 }]).map((p) => p.conversion)).toEqual([null, 25]);
  });
  it("leads por canal", () => {
    expect(porCanal(["WhatsApp", "WhatsApp", "Instagram"])[0]).toEqual({ canal: "WhatsApp", cantidad: 2, pct: 66.7 });
  });
  it("costo por lead", () => {
    expect(costoPorLead(300_000, 12)).toBe(25_000);
    expect(costoPorLead(300_000, 0)).toBeNull();
  });
  it("más consultadas", () => {
    expect(masConsultadas([{ id: "a" }, { id: "b" }], { b: 3 })).toEqual([{ id: "b", consultas: 3 }]);
  });
  it("arma los textos del aviso", () => {
    const a = armarAviso(prop as unknown as Propiedad, { nombre: "Inmobiliaria Demo" });
    expect(tituloAviso(prop as unknown as Propiedad)).toBe("Departamento 3 ambientes en venta · Belgrano");
    expect(a.portal).toContain("• 2 dormitorios");
    expect(a.portal).toContain("Precio: USD 148.000.");
    expect(a.instagram).toContain("#Belgrano");
    expect(a.whatsapp).toContain("*USD 148.000*");
  });
  it("dice qué le falta al aviso", () => {
    expect(faltantesAviso({ ...prop, propiedad_fotos: [] } as unknown as Propiedad)).toEqual(["sin fotos", "descripción corta"]);
  });
});
