import { describe, expect, it } from "vitest";
import { diasDePrueba, estadoDelPlan, finDePrueba, slugParaRegistro, validarRegistro } from "./alta";

const bien = { inmobiliaria: "  Propiedades del Sol ", nombre: "Ana Gómez", email: "Ana@Ejemplo.com", telefono: "+54 9 385 412-3456", clave: "unaclave123", plan: "pro", acepto: "si" };

describe("validarRegistro", () => {
  it("limpia y acepta un alta completa", () => {
    const r = validarRegistro(bien);
    expect(r).toEqual({ ok: true, datos: { inmobiliaria: "Propiedades del Sol", nombre: "Ana Gómez", email: "ana@ejemplo.com", telefono: "+5493854123456", clave: "unaclave123", plan: "pro" } });
  });
  it("plan desconocido queda en Básico", () => {
    const r = validarRegistro({ ...bien, plan: "gratis" });
    expect(r.ok && r.datos.plan).toBe("basico");
  });
  it("rechaza lo que falta o está mal", () => {
    expect(validarRegistro({ ...bien, inmobiliaria: "" }).ok).toBe(false);
    expect(validarRegistro({ ...bien, inmobiliaria: "!!!" }).ok).toBe(false);
    expect(validarRegistro({ ...bien, email: "ana@" }).ok).toBe(false);
    expect(validarRegistro({ ...bien, telefono: "123" }).ok).toBe(false);
    expect(validarRegistro({ ...bien, clave: "corta" }).ok).toBe(false);
    expect(validarRegistro({ ...bien, acepto: undefined }).ok).toBe(false);
  });
});

describe("slugParaRegistro", () => {
  it("sale del nombre y suma un número si ya existe", () => {
    expect(slugParaRegistro("Propiedades del Sol", 0)).toBe("propiedades-del-sol");
    expect(slugParaRegistro("Propiedades del Sol", 1, () => 0.5)).toBe("propiedades-del-sol-5500");
  });
});

describe("prueba gratis", () => {
  it("días por variable, con tope", () => {
    expect(diasDePrueba(undefined)).toBe(14);
    expect(diasDePrueba("7")).toBe(7);
    expect(diasDePrueba("900")).toBe(14);
  });
  it("estado del plan", () => {
    const hoy = new Date("2026-12-13T12:00:00Z");
    expect(estadoDelPlan({ plan: "pro", prueba_hasta: finDePrueba(hoy, 14).toISOString(), pago_estado: "prueba" }, hoy)).toEqual({ plan: "pro", estado: "prueba", diasRestantes: 14 });
    expect(estadoDelPlan({ plan: "basico", prueba_hasta: "2026-12-01T00:00:00Z", pago_estado: "prueba" }, hoy).estado).toBe("vencido");
    expect(estadoDelPlan({ plan: "basico", prueba_hasta: "2026-12-01T00:00:00Z", pago_estado: "activo" }, hoy).estado).toBe("activo");
    expect(estadoDelPlan({ plan: "basico", prueba_hasta: null }, hoy).estado).toBe("activo");
  });
});
