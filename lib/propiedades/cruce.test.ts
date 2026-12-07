import { describe, expect, it } from "vitest";
import { interesadosEnPropiedad, mensajeOpciones, partirZonas, propiedadesParaBusqueda, puntuar, resumenBusqueda, tonoPuntaje, type BusquedaLead, type PropiedadCruce } from "./cruce";

const prop = (x: Partial<PropiedadCruce> & { id: string }): PropiedadCruce => ({
  tipo: "departamento", operacion: "venta", estado: "disponible", precio: 118000, moneda: "USD", barrio: "Belgrano", ciudad: "CABA", ambientes: 2, dormitorios: 1, ...x,
});
const busca = (x: Partial<BusquedaLead> = {}): BusquedaLead => ({
  operacion: "venta", tipos: ["departamento"], zonas: ["Belgrano"], presupuesto_max: 120000, moneda: "USD", ambientes_min: 2, dormitorios_min: null, ...x,
});

describe("puntuar", () => {
  it("todo coincide: 100 y explica por qué", () => {
    const c = puntuar(busca(), prop({ id: "a" }))!;
    expect(c.puntaje).toBe(100);
    expect(c.motivos).toEqual(["Es departamento, como busca", "Está en Belgrano", "USD 118.000, dentro del presupuesto", "2 ambientes (pidió 2 o más)"]);
    expect(c.avisos).toEqual([]);
  });

  it("descarta otra operación, otro tipo y lo vendido o pausado", () => {
    expect(puntuar(busca(), prop({ id: "a", operacion: "alquiler" }))).toBeNull();
    expect(puntuar(busca(), prop({ id: "a", tipo: "casa" }))).toBeNull();
    expect(puntuar(busca(), prop({ id: "a", estado: "vendida" }))).toBeNull();
    expect(puntuar(busca(), prop({ id: "a", estado: "pausada" }))).toBeNull();
  });

  it("sin tipos elegidos acepta cualquier tipo", () => {
    expect(puntuar(busca({ tipos: [] }), prop({ id: "a", tipo: "ph" }))!.puntaje).toBe(100);
  });

  it("zona: ignora tildes y mayúsculas, y busca también en la ciudad", () => {
    expect(puntuar(busca({ zonas: ["nunez"] }), prop({ id: "a", barrio: "Núñez" }))!.motivos).toContain("Está en Núñez");
    expect(puntuar(busca({ zonas: ["Lomas de Zamora"] }), prop({ id: "a", barrio: "Banfield", ciudad: "Lomas de Zamora" }))!.puntaje).toBe(100);
    const fuera = puntuar(busca({ zonas: ["Palermo"] }), prop({ id: "a" }))!;
    expect(fuera.puntaje).toBe(65);
    expect(fuera.avisos[0]).toMatch(/fuera de las zonas/);
  });

  it("precio: tolera hasta 15 % de más restando puntos; más que eso no aparece", () => {
    const poco = puntuar(busca(), prop({ id: "a", precio: 126000 }))!; // 5 % más
    expect(poco.puntaje).toBeLessThan(100);
    expect(poco.avisos).toContain("Se pasa 5 % del presupuesto (USD 120.000)");
    expect(puntuar(busca(), prop({ id: "a", precio: 140000 }))).toBeNull();
  });

  it("precio en otra moneda o sin precio: no se compara y avisa", () => {
    expect(puntuar(busca(), prop({ id: "a", moneda: "ARS", precio: 900000 }))!.avisos[0]).toMatch(/en pesos y el presupuesto en dólares/);
    expect(puntuar(busca(), prop({ id: "a", precio: null }))!.avisos).toContain("Sin precio cargado");
  });

  it("ambientes: uno menos resta, dos menos casi nada", () => {
    expect(puntuar(busca({ ambientes_min: 3 }), prop({ id: "a" }))!.puntaje).toBe(87);
    expect(puntuar(busca({ ambientes_min: 4 }), prop({ id: "a" }))!.puntaje).toBe(80);
  });

  it("reservada aparece con 10 puntos menos y el aviso", () => {
    const c = puntuar(busca(), prop({ id: "a", estado: "reservada" }))!;
    expect(c.puntaje).toBe(90);
    expect(c.avisos).toContain("Está reservada: puede caerse");
  });
});

describe("listas", () => {
  const cartera = [
    prop({ id: "cara", precio: 130000 }),
    prop({ id: "justa", precio: 118000 }),
    prop({ id: "barata", precio: 95000 }),
    prop({ id: "reservada", precio: 90000, estado: "reservada" }),
    prop({ id: "lejos", barrio: "Adrogué", ciudad: "Almirante Brown" }),
    prop({ id: "alquiler", operacion: "alquiler" }),
  ];

  it("ordena de mejor a peor y deja afuera lo que no llega al mínimo", () => {
    expect(propiedadesParaBusqueda(busca(), cartera).map((c) => c.propiedad.id)).toEqual(["barata", "justa", "reservada", "cara", "lejos"]);
    expect(propiedadesParaBusqueda(busca(), cartera, 90).map((c) => c.propiedad.id)).toEqual(["barata", "justa", "reservada"]);
  });

  it("interesados en una propiedad", () => {
    const busquedas = [{ ...busca(), id: "ana" }, { ...busca({ operacion: "alquiler" }), id: "beto" }, { ...busca({ zonas: ["Palermo"], ambientes_min: 4 }), id: "caro" }];
    expect(interesadosEnPropiedad(prop({ id: "x" }), busquedas).map((i) => i.busqueda.id)).toEqual(["ana"]);
  });
});

describe("textos", () => {
  it("partirZonas saca vacíos y repetidos", () => {
    expect(partirZonas("Belgrano, Núñez ,, nuñez; Palermo")).toEqual(["Belgrano", "Núñez", "Palermo"]);
  });

  it("resumen corto", () => {
    expect(resumenBusqueda(busca({ tipos: ["departamento", "ph"], zonas: ["Belgrano", "Núñez"] }))).toEqual(["Compra", "Departamento o PH", "Belgrano, Núñez", "hasta USD 120.000", "2+ amb."]);
    expect(resumenBusqueda(busca({ operacion: "alquiler", moneda: "ARS", presupuesto_max: 700000, tipos: null, zonas: null, ambientes_min: null }))).toEqual(["Alquiler", "hasta $ 700.000/mes"]);
  });

  it("tono y mensaje de WhatsApp", () => {
    expect([tonoPuntaje(95), tonoPuntaje(70), tonoPuntaje(56)]).toEqual(["alto", "medio", "bajo"]);
    const m = mensajeOpciones("Carolina Méndez", [{ ...prop({ id: "a" }), titulo: "2 ambientes con balcón", codigo: "V201" }]);
    expect(m).toBe("¡Hola Carolina! Te paso opciones que coinciden con lo que buscás:\n• 2 ambientes con balcón en Belgrano: USD 118.000 (V201)\n¿Querés que coordinemos una visita?");
  });
});
