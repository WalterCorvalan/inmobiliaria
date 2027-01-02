import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { leerAvisoAltaWhatsapp, esIdDeMeta, repartirPorCuenta, canalDelAviso, tocaRenovarInstagram } from "./altaMeta";
import { firmarComoMeta } from "./plataforma";

const fin = (event: string, data: Record<string, unknown>) => JSON.stringify({ type: "WA_EMBEDDED_SIGNUP", event, data, version: 3 });

describe("leerAvisoAltaWhatsapp", () => {
  it("lee el número y la cuenta al terminar el alta", () => {
    expect(leerAvisoAltaWhatsapp("https://www.facebook.com", fin("FINISH", { phone_number_id: "111", waba_id: "222" })))
      .toEqual({ phoneNumberId: "111", wabaId: "222", coexistencia: false });
  });
  it("marca la coexistencia cuando el número sigue en WhatsApp Business", () => {
    const r = leerAvisoAltaWhatsapp("https://web.facebook.com", fin("FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING", { phone_number_id: "111", waba_id: "222" }));
    expect(r).toEqual({ phoneNumberId: "111", wabaId: "222", coexistencia: true });
  });
  it("avisa cuando la persona cerró la ventana", () => {
    expect(leerAvisoAltaWhatsapp("https://www.facebook.com", fin("CANCEL", { current_step: "PHONE_NUMBER_SETUP" }))).toBe("cancelado");
  });
  it("ignora avisos de otros sitios o con datos raros", () => {
    expect(leerAvisoAltaWhatsapp("https://facebook.com.trucho.com", fin("FINISH", { phone_number_id: "1", waba_id: "2" }))).toBeNull();
    expect(leerAvisoAltaWhatsapp("https://www.facebook.com", fin("FINISH", { phone_number_id: "1<script>", waba_id: "2" }))).toBeNull();
    expect(leerAvisoAltaWhatsapp("https://www.facebook.com", "no es json")).toBeNull();
    expect(leerAvisoAltaWhatsapp("https://www.facebook.com", { type: "OTRA_COSA" })).toBeNull();
  });
});

describe("esIdDeMeta", () => {
  it("acepta solo números de largo razonable", () => {
    expect(esIdDeMeta("123456789012345")).toBe(true);
    expect(esIdDeMeta("12")).toBe(false);
    expect(esIdDeMeta("12345a")).toBe(false);
    expect(esIdDeMeta(12345)).toBe(false);
  });
});

describe("firmarComoMeta", () => {
  it("firma igual que Meta", () => {
    const esperada = "sha256=" + createHmac("sha256", "secreto").update("{}").digest("hex");
    expect(firmarComoMeta("secreto", "{}")).toBe(esperada);
  });
});

describe("repartirPorCuenta", () => {
  it("separa los mensajes de cada página o Instagram", () => {
    const partes = repartirPorCuenta({ object: "page", entry: [{ id: "1", messaging: [1] }, { id: "2", messaging: [2] }, { id: "1", messaging: [3] }] });
    expect(partes.map((p) => p.cuenta)).toEqual(["1", "2"]);
    expect(JSON.parse(partes[0].cuerpo)).toEqual({ object: "page", entry: [{ id: "1", messaging: [1] }, { id: "1", messaging: [3] }] });
  });
  it("descarta lo que no tiene cuenta válida", () => {
    expect(repartirPorCuenta({ object: "page", entry: [{ id: "x" }, {}] })).toEqual([]);
    expect(repartirPorCuenta(null)).toEqual([]);
  });
});

describe("canalDelAviso", () => {
  it("reconoce Messenger e Instagram", () => {
    expect(canalDelAviso({ object: "page" })).toBe("messenger");
    expect(canalDelAviso({ object: "instagram" })).toBe("instagram");
    expect(canalDelAviso({ object: "whatsapp_business_account" })).toBeNull();
  });
});

describe("tocaRenovarInstagram", () => {
  const ahora = Date.parse("2027-03-01T00:00:00Z");
  it("renueva pasados 2 días y antes de los 60", () => {
    expect(tocaRenovarInstagram("2027-01-20T00:00:00Z", ahora)).toBe(true);
    expect(tocaRenovarInstagram("2027-02-27T00:00:00Z", ahora)).toBe(true);
    expect(tocaRenovarInstagram("2027-02-28T12:00:00Z", ahora)).toBe(false);
  });
  it("no intenta con uno vencido o sin fecha", () => {
    expect(tocaRenovarInstagram("2026-12-01T00:00:00Z", ahora)).toBe(false);
    expect(tocaRenovarInstagram(null, ahora)).toBe(false);
  });
});
