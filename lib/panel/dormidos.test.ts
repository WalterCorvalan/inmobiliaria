import { describe, expect, it } from "vitest";
import { claveDeEvento, claveLead, leadsDormidos, linkWhatsapp, mensajeRecontacto, type LeadBasico } from "./dormidos";

const ahora = new Date("2026-12-28T12:00:00Z");
const hace = (d: number) => new Date(ahora.getTime() - d * 86_400_000).toISOString();
const l = (p: Partial<LeadBasico>): LeadBasico => ({ id: "1", canal: "whatsapp", nombre: "Ana", telefono: "5491100000000", vendedor_id: null, calificacion: "tibio", estado_lead: "asignado", last_message_at: hace(40), created_at: hace(50), ...p });

describe("dormidos", () => {
  it("solo abiertos y quietos hace X días, calientes primero", () => {
    const r = leadsDormidos([
      l({ id: "a", last_message_at: hace(45) }), l({ id: "b", calificacion: "caliente", last_message_at: hace(31) }), l({ id: "c", last_message_at: hace(5) }),
      l({ id: "d", estado_lead: "convertido" }), l({ id: "e", es_basura: true }),
    ], [], { dias: 30, ahora });
    expect(r.map((x) => x.id)).toEqual(["b", "a"]);
    expect(r[1].dias).toBe(45);
  });
  it("un recontacto reciente lo saca de la lista por 14 días", () => {
    const leads = [l({ id: "a" }), l({ id: "b" })];
    const r = leadsDormidos(leads, [{ clave: claveLead("whatsapp", "a"), fecha: hace(3) }, { clave: claveLead("whatsapp", "b"), fecha: hace(20) }], { dias: 30, ahora });
    expect(r.map((x) => x.id)).toEqual(["b"]);
    expect(r[0].ultimoRecontacto).toBe(hace(20));
  });
  it("clave del evento por su columna", () => {
    expect(claveDeEvento({ instagram_conversacion_id: "x", whatsapp_conversacion_id: null })).toBe("instagram:x");
    expect(claveDeEvento({})).toBeNull();
  });
  it("mensaje y link de WhatsApp", () => {
    expect(mensajeRecontacto("@sofi.paz", "Propiedades del Sur", "Laura Gómez")).toMatch(/^¡Hola sofi.paz! Soy Laura de Propiedades del Sur/);
    expect(linkWhatsapp("54 9 11 4000-0000", "hola")).toBe("https://wa.me/5491140000000?text=hola");
    expect(linkWhatsapp(null, "x")).toBeNull();
  });
});
