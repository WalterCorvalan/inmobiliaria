import { describe, expect, it } from "vitest";
import { consultarBcra, cuitTexto, cuitValido, leerRespuestaBcra, resumirInforme } from "./bcra";
import { BANCOS_EJEMPLO, SUPUESTOS_EJEMPLO, type Banco } from "./bancos";
import { compararBancos, cuotaFrancesa, montoPorCuota, precalificar, precioMaximoUsd, simularBanco } from "./hipotecario";
import { CUITS_DEMO, informeDemo } from "./demo";

const banco: Banco = { id: "x", nombre: "Banco X", tna: 6, financiacionMax: 0.75, plazoMaxAnios: 30, relacionCuotaIngreso: 0.25, edadMaxFin: 75 };
const s = { dolar: 1000, valorUva: 1500, gastosPct: 7 };

describe("CUIT", () => {
  it("valida el dígito verificador", () => {
    expect(cuitValido("20-12345678-6")).toBe(true);
    expect(cuitValido("20123456786")).toBe(true);
    expect(cuitValido("20123456787")).toBe(false);
    expect(cuitValido("123")).toBe(false);
    expect(cuitValido("99123456786")).toBe(false);
    expect(cuitTexto("20123456786")).toBe("20-12345678-6");
  });
  it("los de la demo son válidos", () => {
    for (const c of Object.values(CUITS_DEMO)) expect(cuitValido(c)).toBe(true);
  });
});

describe("respuesta del BCRA", () => {
  const deudas = { status: 200, results: { identificacion: 20123456786, denominacion: "PEREZ JUAN", periodos: [{ periodo: "202610", entidades: [
    { entidad: "BANCO A", situacion: 1, monto: 150.5, diasAtrasoPago: 0, refinanciaciones: false, recategorizacionOblig: false, situacionJuridica: false, procesoJud: false, enRevision: false },
    { entidad: "BANCO B", situacion: 2, monto: 20, diasAtrasoPago: 40, procesoJud: false },
  ] }] } };
  const historicas = { status: 200, results: { periodos: [
    { periodo: "202609", entidades: [{ entidad: "BANCO A", situacion: 1, monto: 100 }] },
    { periodo: "202610", entidades: [{ entidad: "BANCO A", situacion: 1, monto: 150 }, { entidad: "BANCO B", situacion: 2, monto: 20 }] },
    { periodo: "202608", entidades: [] },
  ] } };
  const cheques = { status: 200, results: { causales: [{ causal: "SIN FONDOS", entidades: [{ entidad: 11, detalle: [{ nroCheque: 1, monto: 50000, fechaPago: null }, { nroCheque: 2, monto: 1000, fechaPago: "2026-01-02" }] }] }] } };

  it("pasa los montos de miles a pesos, ordena el historial y cuenta cheques", () => {
    const inf = leerRespuestaBcra("20-12345678-6", deudas, historicas, cheques);
    expect(inf.nombre).toBe("PEREZ JUAN");
    expect(inf.periodo).toBe("2026-10");
    expect(inf.deudas.map((d) => d.monto)).toEqual([150500, 20000]);
    expect(inf.historial.map((m) => m.periodo)).toEqual(["2026-08", "2026-09", "2026-10"]);
    expect(inf.historial[0].peorSituacion).toBeNull();
    expect(inf.historial[2].peorSituacion).toBe(2);
    expect(inf.chequesSinPagar).toBe(1);
    expect(inf.chequesPagados).toBe(1);
    const r = resumirInforme(inf);
    expect(r.deudaTotal).toBe(170500);
    expect(r.peorActual).toBe(2);
    expect(r.bancos).toBe(2);
  });

  it("sin deudas (404) queda vacío y sin peor situación", () => {
    const inf = leerRespuestaBcra("20123456786", null, null, null);
    expect(inf.deudas).toEqual([]);
    expect(resumirInforme(inf).peorActual).toBeNull();
  });

  it("consultarBcra pide las tres partes y entiende el 404", async () => {
    const pedidas: string[] = [];
    const falso = (async (url: string) => {
      pedidas.push(url);
      if (url.includes("Cheques")) return new Response("", { status: 404 });
      return Response.json(url.includes("Historicas") ? historicas : deudas);
    }) as unknown as typeof fetch;
    const inf = await consultarBcra("20-12345678-6", falso);
    expect(pedidas).toHaveLength(3);
    expect(pedidas.every((u) => u.endsWith("/20123456786"))).toBe(true);
    expect(inf.chequesSinPagar).toBe(0);
    await expect(consultarBcra("123", falso)).rejects.toThrow();
  });
});

describe("cuentas del hipotecario", () => {
  it("cuota francesa y su inversa", () => {
    const c = cuotaFrancesa(100_000_000, 6, 240);
    expect(Math.round(c)).toBe(716_431);
    expect(Math.round(montoPorCuota(c, 6, 240))).toBe(100_000_000);
    expect(cuotaFrancesa(1200, 0, 12)).toBe(100);
  });

  it("le presta lo que necesita si le alcanzan ahorro e ingreso", () => {
    const r = simularBanco({ ingresoHogar: 3_000_000, precioUsd: 100_000, ahorroUsd: 32_000, plazoAnios: 20 }, banco, s);
    expect(r.necesitaUsd).toBe(75_000);
    expect(r.prestamoUsd).toBe(75_000);
    expect(r.veredicto).toBe("apto");
    expect(r.relacionCuota).toBeLessThan(0.25);
  });

  it("si el ingreso no alcanza, recorta el préstamo y dice cuánto tiene que ganar", () => {
    const r = simularBanco({ ingresoHogar: 1_000_000, precioUsd: 100_000, ahorroUsd: 32_000, plazoAnios: 20 }, banco, s);
    expect(r.prestamoUsd).toBeLessThan(75_000);
    expect(r.ingresoNecesario).toBeGreaterThan(1_000_000);
    expect(r.veredicto).toBe("no_apto");
  });

  it("no pasa del plazo máximo del banco", () => {
    expect(simularBanco({ ingresoHogar: 3_000_000, precioUsd: 100_000, ahorroUsd: 40_000, plazoAnios: 40 }, banco, s).plazoAnios).toBe(30);
  });

  it("ordena los bancos: primero los aptos", () => {
    const lista = compararBancos({ ingresoHogar: 2_200_000, precioUsd: 100_000, ahorroUsd: 32_000, plazoAnios: 20 }, BANCOS_EJEMPLO, SUPUESTOS_EJEMPLO);
    expect(lista).toHaveLength(BANCOS_EJEMPLO.length);
    const ord = { apto: 0, revisar: 1, no_apto: 2 };
    for (let i = 1; i < lista.length; i++) expect(ord[lista[i].veredicto]).toBeGreaterThanOrEqual(ord[lista[i - 1].veredicto]);
  });

  it("precio máximo: con ese precio le alcanza justo", () => {
    const d = { ingresoHogar: 2_500_000, ahorroUsd: 30_000, plazoAnios: 20 };
    const p = precioMaximoUsd(d, banco, s);
    expect(p).toBeGreaterThan(50_000);
    expect(simularBanco({ ...d, precioUsd: p }, banco, s).veredicto).toBe("apto");
    expect(simularBanco({ ...d, precioUsd: p + 5_000 }, banco, s).veredicto).not.toBe("apto");
  });
});

describe("precalificación", () => {
  const datos = { ingresoHogar: 3_000_000, precioUsd: 100_000, ahorroUsd: 32_000, plazoAnios: 20, edad: 35, empleo: "dependencia" as const, antiguedadMeses: 36 };
  const limpio = resumirInforme(informeDemo(CUITS_DEMO.limpio));

  it("todo bien: puede", () => {
    const p = precalificar(datos, [banco], s, limpio);
    expect(p.veredicto).toBe("apto");
    expect(p.motivos.map((m) => m.tema)).toEqual(["bcra", "ahorro", "ingreso", "trabajo", "edad"]);
  });

  it("deudas atrasadas o cheques sin pagar: no califica", () => {
    const moroso = informeDemo(CUITS_DEMO.moroso);
    expect(precalificar(datos, [banco], s, resumirInforme(moroso), moroso.chequesSinPagar).veredicto).toBe("no_apto");
  });

  it("atraso corto hoy, poca antigüedad o edad al límite: con ajustes", () => {
    expect(precalificar(datos, [banco], s, resumirInforme(informeDemo(CUITS_DEMO.atraso_hoy))).veredicto).toBe("revisar");
    expect(precalificar({ ...datos, empleo: "monotributo", antiguedadMeses: 10 }, [banco], s, limpio).veredicto).toBe("revisar");
    expect(precalificar({ ...datos, edad: 62 }, [banco], s, limpio).veredicto).toBe("revisar");
  });

  it("sin consultar el BCRA no da apto", () => {
    expect(precalificar(datos, [banco], s, null).veredicto).toBe("revisar");
  });

  it("le falta mucho ahorro: no califica", () => {
    expect(precalificar({ ...datos, ahorroUsd: 5_000 }, [banco], s, limpio).veredicto).toBe("no_apto");
  });
});

describe("informes de la demo", () => {
  it("son siempre iguales para el mismo CUIT y traen 24 meses", () => {
    const a = informeDemo("20123456786", new Date("2026-11-29T12:00:00Z"));
    const b = informeDemo("20123456786", new Date("2026-11-29T12:00:00Z"));
    expect(a).toEqual(b);
    expect(a.historial).toHaveLength(24);
    expect(a.periodo).toBe("2026-10");
    expect(a.fuente).toBe("demo");
  });
});
