// Quién puede conectar las cuentas de Meta de la empresa: solo Admin o Director (igual que las pantallas de Configuración).
import { clienteDeSesion } from "@/lib/empresa/sesion";

export async function esAdminDeLaSesion(): Promise<boolean> {
  const supabase = await clienteDeSesion();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: perfil } = await supabase.from("perfiles").select("roles").eq("id", user.id).maybeSingle();
  return (perfil?.roles as string[] | undefined)?.some((r) => r === "admin" || r === "director") ?? false;
}
