import { describe, expect, it } from "vitest";
import { camposCompletados, datosDesdeHtml, datosDesdeItemML, idDePublicacion, operacionDeTexto, sitioDelLink, tipoDeTexto } from "./traerDeLink";

describe("sitioDelLink", () => {
  it("reconoce solo los portales permitidos", () => {
    expect(sitioDelLink("https://departamento.mercadolibre.com.ar/MLA-1500100001-depto")).toBe("mercadolibre");
    expect(sitioDelLink("MLA1500100001")).toBe("mercadolibre");
    expect(sitioDelLink("https://www.zonaprop.com.ar/propiedades/depto-123.html")).toBe("zonaprop");
    expect(sitioDelLink("https://www.argenprop.com/departamento-en-venta--123")).toBe("argenprop");
    expect(sitioDelLink("https://www.properati.com.ar/detalle/abc")).toBe("properati");
    expect(sitioDelLink("https://zonaprop.com.ar.malo.com/x")).toBeNull();
    expect(sitioDelLink("http://localhost:3000")).toBeNull();
    expect(sitioDelLink("cualquier cosa")).toBeNull();
  });
  it("número de Mercado Libre", () => {
    expect(idDePublicacion("https://casa.mercadolibre.com.ar/MLA-1234567890-casa")).toBe("MLA1234567890");
  });
});

describe("tipo y operación", () => {
  it("lee el tipo del texto", () => {
    expect(tipoDeTexto("PH 3 ambientes con terraza")).toBe("ph");
    expect(tipoDeTexto("Monoambiente en Palermo")).toBe("departamento");
    expect(tipoDeTexto("Lote 10x30")).toBe("terreno");
  });
  it("lee la operación", () => {
    expect(operacionDeTexto("Departamento en alquiler")).toBe("alquiler");
    expect(operacionDeTexto("Alquiler temporario por día")).toBe("temporario");
    expect(operacionDeTexto("Casa en venta")).toBe("venta");
  });
});

describe("datosDesdeItemML", () => {
  it("completa el formulario con el aviso", () => {
    const d = datosDesdeItemML({
      id: "MLA1", title: "Departamento 2 Ambientes Belgrano", price: 118000, currency_id: "USD",
      pictures: [{ secure_url: "https://http2.mlstatic.com/a.jpg" }, { url: "http://inseguro.jpg" }],
      attributes: [{ id: "OPERATION", value_name: "Venta" }, { id: "PROPERTY_TYPE", value_name: "Departamento" }, { id: "ROOMS", value_name: "2" }, { id: "COVERED_AREA", value_struct: { number: 48 } }],
      location: { neighborhood: { name: "Belgrano" }, city: { name: "Capital Federal" } },
    }, "Luminoso.");
    expect(d).toMatchObject({ tipo: "departamento", operacion: "venta", precio: 118000, moneda: "USD", ambientes: 2, superficie_cubierta: 48, barrio: "Belgrano", descripcion: "Luminoso." });
    expect(d.fotos).toEqual(["https://http2.mlstatic.com/a.jpg"]);
    expect(camposCompletados(d)).toContain("1 foto");
  });
});

describe("datosDesdeHtml", () => {
  it("lee título, precio, metros y fotos de las etiquetas que comparte la página", () => {
    const html = `<html><head><meta property="og:title" content="Departamento en venta en Palermo, 3 ambientes - Zonaprop">
      <meta property="og:description" content="USD 185.000 · 72 m² cub · 3 amb · 2 dorm · 1 baño">
      <meta property="og:image" content="https://img.zonaprop.com.ar/1.jpg"><meta content="https://img.zonaprop.com.ar/2.jpg" property="og:image"></head></html>`;
    const d = datosDesdeHtml(html, "zonaprop", "https://www.zonaprop.com.ar/x.html")!;
    expect(d).toMatchObject({ tipo: "departamento", operacion: "venta", precio: 185000, moneda: "USD", superficie_cubierta: 72, ambientes: 3, dormitorios: 2, banos: 1, barrio: "Palermo" });
    expect(d.titulo).toBe("Departamento en venta en Palermo, 3 ambientes");
    expect(d.fotos).toHaveLength(2);
  });
  it("sin título no hay datos", () => {
    expect(datosDesdeHtml("<html></html>", "argenprop", "https://www.argenprop.com/x")).toBeNull();
  });
});
