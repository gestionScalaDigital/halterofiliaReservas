"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";

const STAFF = ["admin", "profesor"] as const;

export async function generateSessions(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile([...STAFF]);
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7);
  if (weekdays.length === 0) return { ok: false, message: "Elige al menos un día." };
  const time = String(fd.get("time") ?? "");
  const shift = String(fd.get("shift") ?? "") || (Number(time.slice(0, 2)) < 13 ? "AM" : "PM");
  const { data, error } = await supabase.rpc("generate_sessions", {
    p_from: String(fd.get("from")),
    p_to: String(fd.get("to")),
    p_weekdays: weekdays,
    p_time: time,
    p_duration: Number(fd.get("duration") || 90),
    p_shift: shift,
    p_capacity: Number(fd.get("capacity") || 10),
    p_teacher: String(fd.get("teacher_id") || profile.id),
    p_title: String(fd.get("title") ?? "Halterofilia"),
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/clases");
  revalidatePath("/profesor");
  return data === 0
    ? { ok: true, message: "No se crearon clases nuevas (ya existían en esos horarios)." }
    : { ok: true, message: `Se habilitaron ${data} clases.` };
}

export async function cancelSession(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile([...STAFF]);
  const { error } = await supabase
    .from("class_sessions")
    .update({ status: "cancelada" })
    .eq("id", String(fd.get("session_id")))
    .eq("status", "abierta");
  if (error) return { ok: false, message: error.message };
  revalidatePath("/clases");
  revalidatePath("/profesor", "layout");
  return { ok: true, message: "Clase cancelada." };
}

/** Guarda asistencia y registra quién realizó la clase (para el pago del profesor). */
export async function saveAttendance(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile([...STAFF]);
  const sessionId = String(fd.get("session_id"));
  const { data: s } = await supabase.from("class_sessions").select("id, starts_at, status, taught_by").eq("id", sessionId).single();
  if (!s) return { ok: false, message: "Clase no encontrada." };
  if (s.status === "cancelada") return { ok: false, message: "La clase está cancelada." };
  if (new Date(s.starts_at).getTime() > Date.now()) return { ok: false, message: "Podrás cerrar la clase cuando comience." };

  const all = fd.getAll("booking_ids").map(String);
  const present = new Set(fd.getAll("present").map(String));
  const yes = all.filter((id) => present.has(id));
  const no = all.filter((id) => !present.has(id));
  if (yes.length) {
    const r = await supabase.from("bookings").update({ status: "asistio" }).in("id", yes).eq("session_id", sessionId);
    if (r.error) return { ok: false, message: r.error.message };
  }
  if (no.length) {
    const r = await supabase.from("bookings").update({ status: "ausente" }).in("id", no).eq("session_id", sessionId);
    if (r.error) return { ok: false, message: r.error.message };
  }

  // El profesor que cierra la clase queda como quien la realizó (el admin puede corregirlo)
  const taughtBy = profile.role === "admin" && fd.get("taught_by") ? String(fd.get("taught_by")) : s.taught_by ?? profile.id;
  const { error } = await supabase
    .from("class_sessions")
    .update({ status: "dictada", taught_by: taughtBy, completed_at: new Date().toISOString() })
    .eq("id", sessionId);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/profesor", "layout");
  revalidatePath("/clases");
  return { ok: true, message: `Clase registrada: ${yes.length} presentes, ${no.length} ausentes.` };
}

export async function updateSession(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const patch: Record<string, unknown> = {
    teacher_id: String(fd.get("teacher_id") || "") || null,
    capacity: Number(fd.get("capacity") || 10),
  };
  if (fd.has("taught_by")) patch.taught_by = String(fd.get("taught_by") || "") || null;
  const { error } = await supabase.from("class_sessions").update(patch).eq("id", String(fd.get("session_id")));
  if (error) return { ok: false, message: error.message };
  revalidatePath("/profesor", "layout");
  revalidatePath("/clases");
  return { ok: true, message: "Clase actualizada." };
}
