// Arreglo para OpenNext en Cloudflare: @opennextjs/aws importa "cookie" como default, pero cookie 1.1.x
// se marca como módulo ES y ese default queda vacío. Resultado: cualquier pedido con una cookie
// (sesión del panel o la demo) da error 500. Lo cambiamos por un import de todo el módulo.
// Corre solo después de `npm install` (postinstall). Si OpenNext lo arregla, este script no toca nada.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const archivos = [
  "node_modules/@opennextjs/aws/dist/overrides/converters/edge.js",
  "node_modules/@opennextjs/aws/dist/overrides/converters/node.js",
];
const viejo = 'import cookieParser from "cookie";';
const nuevo = 'import * as cookieParser from "cookie";';

for (const archivo of archivos) {
  if (!existsSync(archivo)) continue;
  const texto = readFileSync(archivo, "utf8");
  if (texto.includes(viejo)) {
    writeFileSync(archivo, texto.replace(viejo, nuevo));
    console.log(`arreglar-cookie: corregido ${archivo}`);
  }
}
