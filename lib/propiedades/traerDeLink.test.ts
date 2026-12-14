import { describe, expect, it } from "vitest";
import { camposCompletados, datosDesdeHtml, datosDesdeItemML, idMercadoLibre, linkValido } from "./traerDeLink";

describe("traer datos de un link", () => {
  it("reconoce el número de Mercado Libre y los links válidos", () => {
    expect(idMercadoLibre("https://departamento.mercadolibre.com.ar/MLA-1500100001-depto-_JM")).toBe("MLA1500100001");
    expect(linkValido("https://www.zonaprop.com.ar/propiedades/x.html")?.hostname).toBe("www.zonaprop.com.ar");
    expect(linkValido("http://localhost:3000/x")).toBeNull();
    expect(linkValido("ftp://algo.com")).toBeNull();
  });
  it("arma los datos desde la API de Mercado Libre", () => {
    const d = datosDesdeItemML({
      id: "MLA1", title: "Departamento 3 Ambientes Belgrano", price: 148000, currency_id: "USD",
      attributes: [{ id: "OPERATION", value_name: "Venta" }, { id: "PROPERTY_TYPE", value_name: "Departamento" }, { id: "ROOMS", value_name: "3" }, { id: "COVERED_AREA", value_name: "65 m²", value_struct: { number: 65 } }, { id: "FULL_BATHROOMS", value_name: "1" }],
      pictures: [{ secure_url: "https://http2.mlstatic.com/a.jpg" }, { url: "http://inseguro.jpg" }],
      location: { neighborhood: { name: "Belgrano" }, city: { name: "Capital Federal" } },
    }, "Muy luminoso.");
    expect(d).toMatchObject({ tipo: "departamento", operacion: "venta", precio: 148000, moneda: "USD", ambientes: 3, banos: 1, superficie_cubierta: 65, barrio: "Belgrano", descripcion: "Muy luminoso." });
    expect(d.fotos).toEqual(["https://http2.mlstatic.com/a.jpg"]);
    expect(camposCompletados(d)).toContain("1 foto");
  });
  it("lee JSON-LD y og: de otra página", () => {
    const html = `<html><head><title>x</title><meta property="og:image" content="https://fotos.test/1.jpg">
      <script type="application/ld+json">{"@type":"Apartment","name":"PH 3 ambientes en venta en Villa Urquiza","description":"PH con patio, 80 m2 totales","numberOfRooms":3,
      "address":{"streetAddress":"Bauness 2100","addressLocality":"Villa Urquiza"},"offers":{"price":"112000","priceCurrency":"USD"},"image":["https://fotos.test/2.jpg"]}</script></head></html>`;
    const d = datosDesdeHtml(html, "https://www.argenprop.com/ph-x");
    expect(d).toMatchObject({ titulo: "PH 3 ambientes en venta en Villa Urquiza", tipo: "ph", operacion: "venta", precio: 112000, moneda: "USD", ambientes: 3, superficie_total: 80, direccion: "Bauness 2100", barrio: "Villa Urquiza", origen: "argenprop.com" });
    expect(d.fotos).toEqual(["https://fotos.test/2.jpg", "https://fotos.test/1.jpg"]);
  });
});
