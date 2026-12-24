"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";

const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function tableMissing(msg: string) {
  return /documents|document_acceptances|bucket/i.test(msg) && /not find|does not exist|schema cache|not found/i.test(msg);
}
const MISSING = "Falta instalar los documentos en la base: ejecuta supabase/migrations/003_documents.sql en Supabase.";

export async function uploadDocument(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const title = s(fd, "title");
  const file = fd.get("file");
  if (title.length < 3) return { ok: false, message: "Escribe un título para el documento." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Adjunta el archivo (PDF o imagen)." };
  if (file.size > 10 * 1024 * 1024) return { ok: false, message: "El archivo supera 10 MB." };
  if (file.type && !ALLOWED.includes(file.type)) return { ok: false, message: "Formato no permitido. Usa PDF, JPG o PNG." };

  const ext = (file.name.split(".").pop() || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "");
  const slug = title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const path = `${Date.now()}-${slug || "documento"}.${ext}`;
  const up = await supabase.storage.from("documentos").upload(path, file, { contentType: file.type || undefined });
  if (up.error) return { ok: false, message: tableMissing(up.error.message) ? MISSING : "No se pudo subir el archivo: " + up.error.message };

  const { error } = await supabase.from("documents").insert({ title, description: s(fd, "description") || null, file_path: path });
  if (error) {
    await supabase.storage.from("documentos").remove([path]);
    return { ok: false, message: tableMissing(error.message) ? MISSING : error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Documento publicado. Los alumnos lo verán como pendiente de aceptar." };
}

export async function toggleDocument(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const active = s(fd, "active") === "1";
  const { error } = await supabase.from("documents").update({ active }).eq("id", s(fd, "id"));
  if (error) return { ok: false, message: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: active ? "Documento visible para los alumnos." : "Documento archivado (ya no se pide aceptar)." };
}

export async function deleteDocument(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const { data: doc } = await supabase.from("documents").select("file_path").eq("id", s(fd, "id")).maybeSingle();
  const { error } = await supabase.from("documents").delete().eq("id", s(fd, "id"));
  if (error) return { ok: false, message: error.message };
  if (doc?.file_path) await supabase.storage.from("documentos").remove([doc.file_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Documento eliminado junto con sus aceptaciones." };
}

export async function acceptDocument(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["alumno_clases", "alumno_fundador"]);
  if (fd.get("confirm") !== "on") return { ok: false, message: "Marca la casilla confirmando que leíste el documento." };
  const { error } = await supabase
    .from("document_acceptances")
    .upsert({ document_id: s(fd, "id"), user_id: profile.id }, { onConflict: "document_id,user_id", ignoreDuplicates: true });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "¡Gracias! Quedó registrado que leíste y aceptaste el documento." };
}
