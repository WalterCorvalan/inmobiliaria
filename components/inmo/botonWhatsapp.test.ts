import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Regla de Walter (28/12/2026): un botón que abre WhatsApp lleva el logo y el verde de WhatsApp (#25D366), nunca el color de
// la empresa ni gris. Lo más simple es usar <BotonWhatsapp>; un <a> hecho a mano tiene que tener `IconoWhatsapp` y el verde
// (`bg-[#25D366]` o `BTN.whatsapp`). Si esta prueba falla, se cambia el botón, no la prueba.
function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "node_modules" ? [] : archivos(p);
    return p.endsWith(".tsx") ? [p] : [];
  });
}

describe("botones de WhatsApp", () => {
  it("todo link a WhatsApp usa BotonWhatsapp (verde y con el logo)", () => {
    const malos: string[] = [];
    for (const f of [...archivos("app"), ...archivos("components")]) {
      if (f.endsWith("BotonWhatsapp.tsx")) continue;
      const texto = readFileSync(f, "utf8");
      for (const m of texto.matchAll(/<a\b[^>]*?href=\{([^}]*(?:\{[^}]*\}[^}]*)*)\}[\s\S]*?<\/a>/g)) {
        if (!/wa\.me|whats ?app|\bwa\b/i.test(m[1])) continue;
        const ok = m[0].includes("IconoWhatsapp") && /bg-\[#25D366\]|BTN\.whatsapp/.test(m[0]);
        if (!ok) malos.push(`${f}: ${m[1].slice(0, 60)}`);
      }
    }
    expect(malos).toEqual([]);
  });
});
