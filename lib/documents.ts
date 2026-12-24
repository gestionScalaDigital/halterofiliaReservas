import type { SupabaseClient } from "@supabase/supabase-js";

export type Doc = { id: string; title: string; description: string | null; file_path: string; active: boolean; created_at: string };

/** Documentos activos y cuáles ya aceptó el usuario. Si la tabla aún no existe, devuelve listas vacías. */
export async function docsForUser(supabase: SupabaseClient, userId: string) {
  const [docsRes, accRes] = await Promise.all([
    supabase.from("documents").select("*").eq("active", true).order("created_at", { ascending: false }),
    supabase.from("document_acceptances").select("document_id, accepted_at").eq("user_id", userId),
  ]);
  const docs = (docsRes.data ?? []) as Doc[];
  const accepted = new Map(((accRes.data ?? []) as { document_id: string; accepted_at: string }[]).map((a) => [a.document_id, a.accepted_at]));
  return { docs, accepted, pending: docs.filter((d) => !accepted.has(d.id)) };
}
