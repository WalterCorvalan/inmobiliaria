import { describe, expect, it } from "vitest";
import { INDICES_IPC, leerSerieDatosGob, mesTexto, mezclarIndices, proximoDato, sumarMes, ultimoMes, variacionMensual } from "./ipc";
import {
  agendaDeAjustes, ajustesPendientes, avanceContrato, avisoInquilino, avisoPropietario, calcularAjuste, calcularIpc, conPorcentaje, diasEntre, fechaTexto,
  fechasDeAjuste, finContrato, hoyAR, montoVigente, origenAjuste, proximoAjuste, resumenCartera, sumarMeses, telefonoWhatsApp, ultimoMonto, urgenciaAjuste,
  type Ajuste, type Contrato,
} from "./alquileres";

const contrato = (x: Partial<Contrato> = {}): Contrato => ({
  id: "c1", propiedad_id: null, propiedad_descripcion: "2 ambientes en Belgrano", inquilino_nombre: "Camila Torres", inquilino_telefono: "11 5000 4444",
  propietario_nombre: "Rubén Sosa", propietario_telefono: null, inicio: "2026-03-01", meses: 24, monto_inicial: 600_000, moneda: "ARS", indice: "ipc",
  cada_meses: 3, porcentaje_fijo: null, dia_pago: 10, deposito: 600_000, comision_admin_pct: 5, notas: null, estado: "vigente", asesor_id: null, ...x,
});
const ajuste = (fecha: string, monto_anterior: number, monto_nuevo: number, x: Partial<Ajuste> = {}): Ajuste => ({
  id: `a-${fecha}`, contrato_id: "c1", fecha, monto_anterior, monto_nuevo, porcentaje: 0, indice: "ipc", detalle: null, avisado_at: null, ...x,
});

describe("IPC", () => {
  it("suma meses y los escribe", () => {
    expect(sumarMes("2026-11", 3)).toBe("2027-02");
    expect(sumarMes("2026-01", -2)).toBe("2025-11");
    expect(mesTexto("2026-10")).toBe("octubre 2026");
    expect(mesTexto("2026-10", true)).toBe("oct 26");
  });

  it("la variación mensual da lo que publicó el INDEC", () => {
    expect(variacionMensual(INDICES_IPC, "2026-10")).toBe(2.2);
    expect(variacionMensual(INDICES_IPC, "2026-03")).toBe(3.4);
    expect(variacionMensual(INDICES_IPC, "2025-05")).toBe(1.5);
    expect(variacionMensual(INDICES_IPC, "2030-01")).toBeNull();
  });

  it("la tabla no tiene huecos", () => {
    const meses = Object.keys(INDICES_IPC).sort();
    for (let i = 1; i < meses.length; i++) expect(meses[i]).toBe(sumarMes(meses[i - 1], 1));
    expect(ultimoMes(INDICES_IPC)).toBe("2026-10");
    expect(proximoDato(INDICES_IPC)).toEqual({ mes: "2026-11", saleEn: "mediados de diciembre 2026" });
  });

  it("lee la serie de datos.gob.ar y la mezcla con la tabla", () => {
    const leidos = leerSerieDatosGob({ data: [["2026-11-01", 13040.5], ["2026-10-01", 12785.9], ["basura"], ["2026-09-01", null]] });
    expect(leidos).toEqual({ "2026-11": 13040.5, "2026-10": 12785.9 });
    expect(leerSerieDatosGob(null)).toEqual({});
    const todo = mezclarIndices(INDICES_IPC, leidos);
    expect(ultimoMes(todo)).toBe("2026-11");
    expect(todo["2026-01"]).toBe(INDICES_IPC["2026-01"]);
  });
});

describe("fechas", () => {
  it("suma meses sin pasarse de fin de mes", () => {
    expect(sumarMeses("2026-01-31", 1)).toBe("2026-02-28");
    expect(sumarMeses("2026-03-01", 24)).toBe("2028-03-01");
    expect(diasEntre("2026-12-07", "2026-12-17")).toBe(10);
    expect(diasEntre("2026-12-07", "2026-12-01")).toBe(-6);
    expect(fechaTexto("2026-06-01")).toBe("1 de junio de 2026");
    expect(fechaTexto("2026-06-01", true)).toBe("1 jun");
    expect(hoyAR(new Date("2026-12-08T02:00:00Z"))).toBe("2026-12-07");
  });
});

describe("contrato", () => {
  it("ajusta cada 3 meses en un contrato de 2 años: 7 ajustes", () => {
    const f = fechasDeAjuste(contrato());
    expect(f).toHaveLength(7);
    expect(f[0]).toBe("2026-06-01");
    expect(f.at(-1)).toBe("2027-12-01");
    expect(finContrato(contrato())).toBe("2028-03-01");
    expect(fechasDeAjuste(contrato({ indice: "ninguno" }))).toEqual([]);
    expect(fechasDeAjuste(contrato({ cada_meses: 4 }))).toHaveLength(5);
  });

  it("sabe cuánto se paga hoy y cuál es el próximo ajuste", () => {
    const c = contrato();
    const aj = [ajuste("2026-06-01", 600_000, 646_000), ajuste("2026-09-01", 646_000, 683_000)];
    expect(montoVigente(c, aj, "2026-08-31")).toBe(646_000);
    expect(montoVigente(c, aj, "2026-09-01")).toBe(683_000);
    expect(montoVigente(c, [], "2026-09-01")).toBe(600_000);
    expect(ultimoMonto(c, aj)).toBe(683_000);
    expect(ajustesPendientes(c, aj)[0]).toBe("2026-12-01");
    expect(proximoAjuste(c, aj)).toBe("2026-12-01");
    expect(proximoAjuste({ ...c, estado: "finalizado" }, aj)).toBeNull();
  });

  it("marca la urgencia y el avance", () => {
    expect(urgenciaAjuste("2026-12-01", "2026-12-07")).toBe("atrasado");
    expect(urgenciaAjuste("2027-01-01", "2026-12-07")).toBe("pronto");
    expect(urgenciaAjuste("2027-03-01", "2026-12-07")).toBe("mas_adelante");
    expect(avanceContrato(contrato(), "2027-03-01")).toBeCloseTo(0.5, 2);
    expect(avanceContrato(contrato(), "2020-01-01")).toBe(0);
  });
});

describe("cálculo del ajuste", () => {
  it("IPC trimestral: usa los 3 últimos meses publicados (para junio: febrero, marzo y abril)", () => {
    const r = calcularIpc(600_000, "2026-06-01", 3, INDICES_IPC);
    expect(r.detalle.desde).toBe("2026-02");
    expect(r.detalle.hasta).toBe("2026-04");
    expect(r.detalle.meses?.map((m) => m.variacion)).toEqual([2.9, 3.4, 2.6]);
    // índice(abril) / índice(enero)
    const factor = INDICES_IPC["2026-04"] / INDICES_IPC["2026-01"];
    expect(r.montoNuevo).toBe(Math.round(600_000 * factor));
    expect(r.porcentaje).toBe(9.12);
    expect(r.completo).toBe(true);
  });

  it("es igual a multiplicar las variaciones mes a mes", () => {
    const r = calcularIpc(1_000_000, "2026-12-01", 4, INDICES_IPC);
    const porMes = ["2026-07", "2026-08", "2026-09", "2026-10"].reduce((f, m) => f * INDICES_IPC[m] / INDICES_IPC[sumarMes(m, -1)], 1);
    expect(r.montoNuevo).toBe(Math.round(1_000_000 * porMes));
  });

  it("si falta el último dato, estima con lo que hay y dice qué falta", () => {
    const r = calcularIpc(700_000, "2027-01-01", 3, INDICES_IPC);
    expect(r.completo).toBe(false);
    expect(r.faltan).toEqual(["2026-11"]);
    expect(r.porcentaje).toBeCloseTo((INDICES_IPC["2026-10"] / INDICES_IPC["2026-08"] - 1) * 100, 1);
  });

  it("porcentaje fijo y sin ajuste", () => {
    expect(calcularAjuste(contrato({ indice: "fijo", porcentaje_fijo: 8 }), 500_000, "2026-06-01", INDICES_IPC).montoNuevo).toBe(540_000);
    expect(calcularAjuste(contrato({ indice: "ninguno" }), 500_000, "2026-06-01", INDICES_IPC).porcentaje).toBe(0);
    expect(conPorcentaje(500_000, 7.5)).toBe(537_500);
  });
});

describe("tablero", () => {
  const otro = contrato({ id: "c2", inicio: "2026-10-15", monto_inicial: 900_000, comision_admin_pct: 6, cada_meses: 4 });
  const usd = contrato({ id: "c3", moneda: "USD", monto_inicial: 1000, indice: "ninguno", inicio: "2025-02-01" });
  const fin = contrato({ id: "c4", estado: "finalizado" });
  const aj = [ajuste("2026-06-01", 600_000, 654_700), ajuste("2026-09-01", 654_700, 693_000)];

  it("ordena los ajustes, primero el atrasado", () => {
    const a = agendaDeAjustes([otro, contrato(), usd, fin], aj, INDICES_IPC, "2026-12-07");
    expect(a.map((x) => [x.contrato.id, x.fecha, x.urgencia])).toEqual([["c1", "2026-12-01", "atrasado"], ["c2", "2027-02-15", "mas_adelante"]]);
    expect(a[0].montoActual).toBe(693_000);
  });

  it("resume la cartera: solo vigentes, la plata en pesos", () => {
    const r = resumenCartera([otro, contrato(), usd, fin], aj, "2026-12-07");
    expect(r.vigentes).toBe(3);
    expect(r.alquileresMes).toBe(900_000 + 693_000);
    expect(r.comisionMes).toBe(Math.round(900_000 * 0.06 + 693_000 * 0.05));
    expect(r.atrasados).toBe(1);
    expect(r.porVencer).toBe(1); // el de dólares vence el 1/2/2027
  });
});

describe("avisos", () => {
  const datos = {
    nombre: "Camila Torres", propiedad: "2 ambientes en Belgrano", fecha: "2026-06-01", montoAnterior: 600_000, montoNuevo: 654_700, porcentaje: 9.12,
    indice: "ipc" as const, detalle: { desde: "2026-02", hasta: "2026-04" }, moneda: "ARS" as const, diaPago: 10, inmobiliaria: "Propiedades del Sur",
  };
  it("al inquilino: montos, desde cuándo y de dónde sale", () => {
    const t = avisoInquilino(datos);
    expect(t).toContain("Hola Camila!");
    expect(t).toContain("de Propiedades del Sur");
    expect(t).toContain("desde el 1 de junio de 2026");
    expect(t).toContain("IPC del INDEC) de febrero a abril 2026");
    expect(t).toContain("$ 600.000");
    expect(t).toContain("$ 654.700 por mes");
    expect(t).toContain("9,12 %");
    expect(t).toContain("día 10");
  });
  it("al dueño", () => {
    expect(avisoPropietario({ ...datos, nombre: "Rubén" })).toContain("Pasa de $ 600.000 a $ 654.700");
  });
  it("de dónde sale cada ajuste", () => {
    expect(origenAjuste("fijo", null)).toBe("el porcentaje fijo del contrato");
    expect(origenAjuste("ipc", { desde: "2025-11", hasta: "2026-01" })).toBe("la inflación (IPC del INDEC) de noviembre 2025 a enero 2026");
    expect(origenAjuste("ipc", { desde: "2026-04", hasta: "2026-04" })).toBe("la inflación (IPC del INDEC) de abril 2026");
  });
  it("arma el teléfono para WhatsApp", () => {
    expect(telefonoWhatsApp("11 5000 4444")).toBe("5491150004444");
    expect(telefonoWhatsApp("5491150004444")).toBe("5491150004444");
    expect(telefonoWhatsApp("123")).toBeNull();
  });
});

describe("IPC desde el servidor", () => {
  it("usa el INDEC si contesta y la tabla si no", async () => {
    const { obtenerIndicesIpc } = await import("./ipcServidor");
    const ok = (async () => new Response(JSON.stringify({ data: [["2026-11-01", 13000]] }), { status: 200 })) as unknown as typeof fetch;
    const caido = (async () => new Response("", { status: 521 })) as unknown as typeof fetch;
    const roto = (async () => { throw new Error("sin red"); }) as unknown as typeof fetch;
    expect((await obtenerIndicesIpc({ pedir: ok })).ultimo).toBe("2026-11");
    expect((await obtenerIndicesIpc({ pedir: ok })).fuente).toBe("indec");
    expect((await obtenerIndicesIpc({ pedir: caido })).fuente).toBe("tabla");
    expect((await obtenerIndicesIpc({ pedir: roto })).ultimo).toBe("2026-10");
    expect((await obtenerIndicesIpc({ pedir: ok, sinRed: true })).fuente).toBe("tabla");
  });
});
