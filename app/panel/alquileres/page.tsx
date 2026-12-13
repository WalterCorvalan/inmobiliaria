import { createClient } from "@/lib/supabase/server";
import { esDemoDelPedido } from "@/lib/demo/modoPedido";
import { obtenerIndicesIpc } from "@/lib/alquileres/ipcServidor";
import { hoyAR, type Ajuste, type Contrato } from "@/lib/alquileres/alquileres";
import AlquileresClient, { type PropiedadAlquiler } from "./AlquileresClient";

export const metadata = { title: "Alquileres | Inmobiliaria CRM" };

// Alquileres con ajuste por IPC (Pro, 7/12/2026): los contratos que administra la inmobiliaria, cuándo toca cada ajuste,
// el monto nuevo con el IPC del INDEC y el aviso al inquilino y al dueño por WhatsApp. Cuentas en lib/alquileres.
export default async function AlquileresPage({ searchParams }: { searchParams: Promise<{ contrato?: string; nuevo?: string; propiedad?: string }> }) {
  const q = await searchParams;
  const supabase = await createClient();
  const demo = await esDemoDelPedido();
  const { data: { user } } = await supabase.auth.getUser();
  const [contratos, ajustes, { data: propiedades }, { data: perfiles }, { data: marca }, ipc] = await Promise.all([
    supabase.from("contratos_alquiler").select("*").order("inicio", { ascending: false }).limit(500),
    supabase.from("ajustes_alquiler").select("*").order("fecha", { ascending: true }).limit(5000),
    supabase.from("propiedades").select("id, codigo, titulo, barrio, precio, moneda, estado, operacion").eq("operacion", "alquiler").order("titulo"),
    supabase.from("perfiles").select("id, nombre").eq("activo", true).order("nombre"),
    supabase.from("configuracion_empresa").select("branding_nombre").maybeSingle(),
    // En la demo no se sale a internet: alcanza con la tabla.
    obtenerIndicesIpc({ sinRed: demo }),
  ]);
  const aviso = contratos.error || ajustes.error
    ? `No se pudieron cargar los contratos (${(contratos.error ?? ajustes.error)?.message}). Si es la primera vez, falta correr la migración sql_016_alquileres.sql.`
    : null;
  return (
    <AlquileresClient
      contratosIniciales={(contratos.data as Contrato[] | null) ?? []}
      ajustesIniciales={(ajustes.data as Ajuste[] | null) ?? []}
      propiedades={(propiedades as PropiedadAlquiler[] | null) ?? []}
      asesores={perfiles ?? []}
      miId={user?.id ?? ""}
      inmobiliaria={(marca as { branding_nombre?: string | null } | null)?.branding_nombre ?? null}
      indices={ipc.indices}
      fuenteIpc={ipc.fuente}
      hoy={hoyAR()}
      aviso={aviso}
      abrir={{ contrato: q.contrato ?? null, nuevo: q.nuevo === "1", propiedad: q.propiedad ?? null }}
    />
  );
}
