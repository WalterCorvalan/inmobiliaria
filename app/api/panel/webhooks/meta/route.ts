import { dentroDeEmpresa, empresaPorCuentaDeMeta } from "@/lib/empresa/db";
import { firmaCoincide } from "@/lib/empresa/credenciales";
import { registrarError } from "@/lib/panel/logger";
import { firmarComoMeta, secretosDePlataforma } from "@/lib/meta/plataforma";
import { canalDelAviso, repartirPorCuenta } from "@/lib/meta/altaMeta";
import { POST as postMessenger } from "../messenger/[token]/route";
import { POST as postInstagram } from "../instagram/[token]/route";

// Dirección única de Instagram y Messenger para la app de Meta de la plataforma (alta con un botón).
// Meta manda a una sola dirección los mensajes de TODAS las páginas e Instagram conectados. Acá se comprueba la firma,
// se separa cada aviso por cuenta, se busca de qué empresa es y se le pasa a la misma ruta de siempre
// (/api/panel/webhooks/<canal>/<token de la empresa>), firmado de nuevo solo con su parte. Cada empresa ve solo lo suyo.
// WhatsApp no pasa por acá: cada número se suscribe con la dirección propia de su empresa.
// En Meta: dirección https://<dominio>/api/panel/webhooks/meta y token de verificación = META_VERIFY_TOKEN.
// Si la app de Meta de AppsYa atiende varios productos, el panel de AppsYa reenvía acá (ver microapps-admin).

export const maxDuration = 120;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const esperado = process.env.META_VERIFY_TOKEN ?? "";
  if (esperado.length >= 16 && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === esperado) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request) {
  const secretos = secretosDePlataforma();
  if (secretos.length === 0) return new Response("Not found", { status: 404 });

  const rawBody = await req.text();
  if (!firmaCoincide(secretos, rawBody, req.headers.get("x-hub-signature-256") ?? "")) return new Response("Unauthorized", { status: 401 });

  let payload: unknown;
  try { payload = JSON.parse(rawBody); } catch { return Response.json({ received: true }); }
  const canal = canalDelAviso(payload);
  if (!canal) return Response.json({ received: true });

  const manejador = canal === "messenger" ? postMessenger : postInstagram;
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "";

  await Promise.all(repartirPorCuenta(payload).map(async (parte) => {
    try {
      const empresa = await empresaPorCuentaDeMeta(canal, parte.cuenta);
      if (!empresa) return; // cuenta de otro producto o de una empresa suspendida
      const pedido = new Request(new URL(`/api/panel/webhooks/${canal}/${empresa.token}`, req.url), {
        method: "POST",
        headers: { "content-type": "application/json", "x-hub-signature-256": firmarComoMeta(secretos[0], parte.cuerpo), "x-forwarded-for": ip },
        body: parte.cuerpo,
      });
      await dentroDeEmpresa(empresa.id, () => manejador(pedido, { params: Promise.resolve({ token: empresa.token }) }), empresa.zona);
    } catch (err) {
      registrarError(`webhook-meta:${canal}`, err, { cuenta: parte.cuenta });
    }
  }));

  return Response.json({ received: true });
}
