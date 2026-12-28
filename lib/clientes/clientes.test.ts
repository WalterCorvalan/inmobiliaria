import { describe, expect, it } from "vitest";
import { coincideBusqueda, diasSinContacto, historialCliente, mismoTelefono, rolDeCliente, type ClienteFicha } from "./clientes";

const c: ClienteFicha = { id: "c1", nombre: "Carolina", apellido: "Méndez", telefono: "+54 9 11 4123-4567", created_at: "2026-11-01T10:00:00Z", origen: "WhatsApp" };

describe("clientes", () => {
  it("rol: lo cargado o Interesado", () => {
    expect(rolDeCliente("Propietario")).toBe("Propietario");
    expect(rolDeCliente("Regular")).toBe("Interesado");
    expect(rolDeCliente(null)).toBe("Interesado");
  });
  it("compara teléfonos con y sin 54 9", () => {
    expect(mismoTelefono("5491141234567", "11 4123 4567")).toBe(true);
    expect(mismoTelefono("1141234567", "1141234568")).toBe(false);
    expect(mismoTelefono("123", "123")).toBe(false);
  });
  it("busca por nombre sin tildes y por teléfono", () => {
    expect(coincideBusqueda(c, "mendez")).toBe(true);
    expect(coincideBusqueda(c, "4123")).toBe(true);
    expect(coincideBusqueda(c, "Pérez")).toBe(false);
  });
  it("arma el historial cruzando por id, teléfono o nombre, de lo más nuevo a lo más viejo", () => {
    const h = historialCliente(c, {
      charlas: [{ id: "w1", canal: "whatsapp", cliente_id: "c1", created_at: "2026-11-02T10:00:00Z", last_message_at: "2026-11-05T10:00:00Z" }, { id: "w2", canal: "whatsapp", cliente_id: "otro", created_at: "2026-11-02T10:00:00Z" }],
      visitas: [{ id: "v1", telefono_cliente: "1141234567", fecha_visita: "2026-11-06", horario_visita: "11:00", estado: "Confirmada", propiedad: "A102" }],
      operaciones: [{ id: "o1", cliente_nombre: "carolina mendez", fecha: "2026-11-20", tipo: "alquiler", propiedad_descripcion: "2 ambientes" }],
      contratos: [{ id: "k1", inquilino_nombre: "Otro", propietario_nombre: "Carolina Méndez", fecha_inicio: "2026-11-21" }],
    });
    expect(h.map((e) => e.tipo)).toEqual(["contrato", "operacion", "visita", "charla", "alta"]);
    expect(h[0].titulo).toContain("dueño");
    expect(h[3].href).toBe("/panel/leads?lead=w1&origen=whatsapp");
  });
  it("días sin contacto", () => {
    expect(diasSinContacto("2026-11-01T10:00:00Z", new Date("2026-11-11T10:00:00Z"))).toBe(10);
    expect(diasSinContacto(null)).toBeNull();
  });
});
