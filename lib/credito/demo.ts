// Informes del BCRA de EJEMPLO para la demo (fase 1: no se consulta al BCRA de verdad). Cualquier CUIT válido devuelve un
// perfil inventado pero creíble, siempre el mismo para el mismo número, así el visitante puede probar con el suyo.
import type { DeudaEntidad, InformeCrediticio, MesHistorial, Situacion } from "./bcra";
import { limpiarCuit } from "./bcra";

/** Completa el dígito verificador de un CUIT de 10 números. */
export function conVerificador(diez: string): string {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(diez[i]), 0);
  const resto = 11 - (suma % 11);
  return `${diez}${resto === 11 ? 0 : resto === 10 ? 9 : resto}`;
}

type Perfil = "limpio" | "sin_deudas" | "atraso_viejo" | "atraso_hoy" | "moroso";

/** CUITs de los ejemplos de la demo (los usan las consultas guardadas y los botones de "probar con"). */
export const CUITS_DEMO: Record<Perfil, string> = {
  limpio: conVerificador("2731456789"),
  sin_deudas: conVerificador("2040111222"),
  atraso_viejo: conVerificador("2033987654"),
  atraso_hoy: conVerificador("2738222333"),
  moroso: conVerificador("2029555666"),
};

function perfilDe(cuit: string): Perfil {
  const conocido = (Object.entries(CUITS_DEMO) as [Perfil, string][]).find(([, c]) => c === cuit);
  if (conocido) return conocido[0];
  const suma = [...cuit].reduce((s, d) => s + Number(d), 0) % 10;
  return suma <= 4 ? "limpio" : suma <= 6 ? "sin_deudas" : suma === 7 ? "atraso_viejo" : suma === 8 ? "atraso_hoy" : "moroso";
}

const NOMBRES: Record<Perfil, string> = {
  limpio: "TORRES CAMILA ANDREA", sin_deudas: "HERRERA FEDERICO MARTIN", atraso_viejo: "MENDEZ LUCAS DAMIAN", atraso_hoy: "CANO SABRINA SOLEDAD", moroso: "ORTIZ GABRIEL OSCAR",
};

/** Meses "2025-12" ... hacia atrás desde el mes anterior a `hoy` (el BCRA informa con un mes de atraso). */
function meses(hoy: Date, cantidad: number): string[] {
  const out: string[] = [];
  for (let i = cantidad; i >= 1; i--) {
    const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export function informeDemo(cuitEntrada: string, hoy = new Date()): InformeCrediticio {
  const cuit = limpiarCuit(cuitEntrada);
  const perfil = perfilDe(cuit);
  const ms = meses(hoy, 24);
  const d = (entidad: string, situacion: Situacion, monto: number, diasAtraso = 0, extra: Partial<DeudaEntidad> = {}): DeudaEntidad =>
    ({ entidad, situacion, monto, diasAtraso, enRevision: false, procesoJudicial: false, refinanciada: false, ...extra });

  let deudas: DeudaEntidad[] = [];
  let situacionMes: (i: number) => Situacion | null = () => 1;
  let cheques = { sinPagar: 0, pagados: 0, monto: 0 };
  switch (perfil) {
    case "limpio":
      deudas = [d("BANCO DE GALICIA Y BUENOS AIRES S.A.U.", 1, 1_284_000), d("BANCO SANTANDER ARGENTINA S.A.", 1, 412_000)];
      break;
    case "sin_deudas":
      situacionMes = () => null;
      break;
    case "atraso_viejo":
      deudas = [d("BANCO MACRO S.A.", 1, 2_140_000), d("TARJETA NARANJA S.A.U.", 1, 356_000)];
      situacionMes = (i) => (i === 15 || i === 16 ? 2 : 1);
      break;
    case "atraso_hoy":
      deudas = [d("BANCO BBVA ARGENTINA S.A.", 2, 980_000, 47), d("MERCADOLIBRE S.R.L.", 1, 215_000)];
      situacionMes = (i) => (i >= 22 ? 2 : 1);
      break;
    case "moroso":
      deudas = [d("BANCO DE LA NACION ARGENTINA", 4, 3_870_000, 214, { procesoJudicial: false }), d("TARJETA NARANJA S.A.U.", 3, 640_000, 121)];
      situacionMes = (i) => (i >= 20 ? 4 : i >= 16 ? 3 : i >= 12 ? 2 : 1);
      cheques = { sinPagar: 1, pagados: 1, monto: 450_000 };
      break;
  }
  const total = deudas.reduce((s, x) => s + x.monto, 0);
  const historial: MesHistorial[] = ms.map((periodo, i) => {
    const sit = situacionMes(i);
    return { periodo, peorSituacion: deudas.length || sit ? sit : null, monto: sit ? Math.round(total * (0.7 + ((i * 7) % 10) / 30)) : 0 };
  });
  return {
    cuit, nombre: NOMBRES[perfil], periodo: ms.at(-1) ?? null, deudas, historial,
    chequesSinPagar: cheques.sinPagar, chequesPagados: cheques.pagados, montoChequesSinPagar: cheques.monto,
    fuente: "demo", consultadoEl: hoy.toISOString(),
  };
}
