import "server-only";
import { createClient } from "@supabase/supabase-js";

export const SERVICE_KEY_HELP =
  "La clave SUPABASE_SERVICE_ROLE_KEY en Vercel no es la de administrador. Copia la clave service_role (o la Secret key sb_secret_…) desde Supabase > Project Settings > API Keys y vuelve a desplegar.";

/** Traduce errores de la API de administración de Supabase a un mensaje claro. */
export function adminErrorMessage(msg: string | undefined) {
  const m = (msg ?? "").toLowerCase();
  if (m.includes("not allowed") || m.includes("not_admin") || m.includes("invalid api key") || m.includes("jwt") || m.includes("unauthorized"))
    return SERVICE_KEY_HELP;
  if (m.includes("already")) return "Ese correo ya está registrado.";
  return "Error: " + (msg ?? "desconocido");
}

// Cliente con service role: SOLO para acciones de administrador ya verificadas.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error(SERVICE_KEY_HELP);
  if (key === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || key.startsWith("sb_publishable_")) throw new Error(SERVICE_KEY_HELP);
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
