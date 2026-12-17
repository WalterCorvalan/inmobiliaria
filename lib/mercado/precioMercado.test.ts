import { describe, expect, it } from "vitest";
import { comparableDesdeML, filtrarComparables, mediana, monedaPrincipal, posicionPrecio, resumirMercado, textoBusqueda, type BusquedaMercado, type Comparable } from "./precioMercado";

const c = (precio: number, m2: number | null, moneda: "USD" | "ARS" = "USD", sitio = "Mercado Libre"): Comparable => ({ sitio, titulo: "x", barrio: "Belgrano", m2, ambientes: 2, precio, moneda, url: null });
const b: BusquedaMercado = { tipo: "departamento", operacion: "venta", barrio: "Belgrano", m2: 50, ambientes: 2 };

describe("mediana", () => {
  it("par e impar", () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(mediana([])).toBe(0);
  });
});

describe("filtrarComparables", () => {
  it("saca otra moneda, sin metros, tamaño muy distinto y precios por m² absurdos", () => {
    const lista = [c(120000, 50), c(125000, 52), c(115000, 48), c(500, 50), c(100000, null), c(130000, 50, "ARS"), c(300000, 120)];
    expect(filtrarComparables(lista, b, "USD").map((x) => x.precio)).toEqual([120000, 125000, 115000]);
  });
});

describe("resumirMercado", () => {
  it("da el m² del medio, el valor sugerido, el rango y el cierre", () => {
    const lista = [c(120000, 50), c(125000, 50), c(110000, 50), c(130000, 50, "USD", "Zonaprop")];
    const r = resumirMercado(lista, b)!;
    expect(r.moneda).toBe("USD");
    expect(r.cantidad).toBe(4);
    expect(r.m2Mediana).toBe(2450);
    expect(r.valorSugerido).toBe(122500);
    expect(r.rango).toEqual({ desde: 115000, hasta: 130000 });
    expect(r.cierreEstimado).toBe(115000);
    expect(r.sitios[0]).toEqual({ sitio: "Mercado Libre", cantidad: 3 });
  });
  it("sin metros de la propiedad da el m² pero no el valor", () => {
    const r = resumirMercado([c(120000, 50)], { ...b, m2: null })!;
    expect(r.valorSugerido).toBeNull();
    expect(r.m2Mediana).toBe(2400);
  });
  it("nada que sirva: null", () => {
    expect(resumirMercado([c(100, null)], b)).toBeNull();
  });
  it("alquiler en pesos: el cierre es el mismo valor", () => {
    const r = resumirMercado([c(700000, 50, "ARS"), c(650000, 50, "ARS")], { ...b, operacion: "alquiler" })!;
    expect(r.moneda).toBe("ARS");
    expect(r.cierreEstimado).toBe(r.valorSugerido);
  });
});

describe("monedaPrincipal y posicionPrecio", () => {
  it("empate: venta en dólares, alquiler en pesos", () => {
    expect(monedaPrincipal([c(1, 1, "USD"), c(1, 1, "ARS")], "venta")).toBe("USD");
    expect(monedaPrincipal([c(1, 1, "USD"), c(1, 1, "ARS")], "alquiler")).toBe("ARS");
  });
  it("caro, en precio o barato", () => {
    expect(posicionPrecio(140000, { valorSugerido: 120000 })?.posicion).toBe("caro");
    expect(posicionPrecio(123000, { valorSugerido: 120000 })?.posicion).toBe("en_precio");
    expect(posicionPrecio(100000, { valorSugerido: 120000 })?.posicion).toBe("barato");
    expect(posicionPrecio(100000, { valorSugerido: null })).toBeNull();
  });
});

describe("Mercado Libre", () => {
  it("texto de búsqueda", () => {
    expect(textoBusqueda(b)).toBe("departamento venta Belgrano 2 ambientes");
  });
  it("lee una publicación de inmuebles", () => {
    const x = comparableDesdeML({
      title: "Depto 2 amb Belgrano", price: 118000, currency_id: "USD", permalink: "https://x",
      attributes: [{ id: "COVERED_AREA", value_name: "48 m²" }, { id: "ROOMS", value_struct: { number: 2 } }], location: { neighborhood: { name: "Belgrano" } },
    })!;
    expect(x).toMatchObject({ m2: 48, ambientes: 2, barrio: "Belgrano", precio: 118000 });
    expect(comparableDesdeML({ price: 0, currency_id: "USD" })).toBeNull();
  });
});
