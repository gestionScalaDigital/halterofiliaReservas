"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { notifyAdmins, esc } from "@/lib/notify";
import { clp, currentPeriod, monthLabel, todayCL, addDays } from "@/lib/format";
import type { ActionResult } from "@/lib/types";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];

export async function bookClass(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["alumno_clases"]);
  const { error } = await supabase.rpc("book_class", { p_session: String(fd.get("session_id")) });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/alumno", "layout");
  return { ok: true, message: "¡Clase reservada!" };
}

export async function cancelBooking(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["alumno_clases"]);
  const { error } = await supabase.rpc("cancel_booking", { p_booking: String(fd.get("booking_id")) });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/alumno", "layout");
  return { ok: true, message: "Reserva cancelada." };
}

export async function uploadReceipt(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["alumno_clases", "alumno_fundador"]);
  const file = fd.get("receipt");
  const amount = Number(String(fd.get("amount") ?? "").replace(/\D/g, ""));
  const period = String(fd.get("period") ?? currentPeriod());

  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Adjunta la foto o PDF del comprobante." };
  if (file.size > 10 * 1024 * 1024) return { ok: false, message: "El archivo supera 10 MB." };
  if (file.type && !ALLOWED.includes(file.type)) return { ok: false, message: "Formato no permitido. Usa JPG, PNG, HEIC o PDF." };
  if (!amount || amount < 1000) return { ok: false, message: "Ingresa el monto transferido." };
  if (!/^\d{4}-\d{2}-01$/.test(period)) return { ok: false, message: "Mes inválido." };

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${profile.id}/${period}-${Date.now()}.${ext}`;
  const up = await supabase.storage.from("comprobantes").upload(path, file, { contentType: file.type || undefined });
  if (up.error) return { ok: false, message: "No se pudo subir el archivo: " + up.error.message };

  const { error } = await supabase.from("payments").insert({
    student_id: profile.id,
    period,
    amount,
    receipt_path: path,
    student_note: String(fd.get("note") ?? "").trim() || null,
  });
  if (error) return { ok: false, message: error.message };

  await notifyAdmins(`Nuevo comprobante: ${profile.full_name}`, [
    `<b>${esc(profile.full_name)}</b> subió un comprobante por <b>${clp(amount)}</b> para ${monthLabel(period)}.`,
    "Revísalo en Pagos para aprobarlo y habilitar sus reservas.",
  ]);
  revalidatePath("/alumno", "layout");
  return { ok: true, message: "Comprobante enviado. Te avisaremos cuando el profesor administrador lo apruebe." };
}

export async function requestCommitment(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["alumno_clases", "alumno_fundador"]);
  const promised = String(fd.get("promised_date") ?? "");
  const today = todayCL();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(promised) || promised < today)
    return { ok: false, message: "Elige una fecha de pago desde hoy en adelante." };
  if (promised > addDays(today, 30)) return { ok: false, message: "La fecha no puede ser a más de 30 días." };

  const period = currentPeriod();
  const { data: existing } = await supabase
    .from("payment_commitments")
    .select("id")
    .eq("student_id", profile.id)
    .eq("period", period)
    .eq("status", "pendiente")
    .maybeSingle();
  if (existing) return { ok: false, message: "Ya tienes una solicitud pendiente de revisión." };

  const message = String(fd.get("message") ?? "").trim() || null;
  const { error } = await supabase
    .from("payment_commitments")
    .insert({ student_id: profile.id, period, promised_date: promised, message });
  if (error) return { ok: false, message: error.message };

  await notifyAdmins(`Compromiso de pago: ${profile.full_name}`, [
    `<b>${esc(profile.full_name)}</b> solicita pagar ${monthLabel(period)} el <b>${promised.split("-").reverse().join("-")}</b>.`,
    message ? `Mensaje: “${esc(message)}”` : "",
  ]);
  revalidatePath("/alumno", "layout");
  return { ok: true, message: "Solicitud enviada al profesor administrador." };
}
