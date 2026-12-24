"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createAdminClient, adminErrorMessage } from "@/lib/supabase/admin";
import type { ActionResult, Role } from "@/lib/types";

const ROLES: Role[] = ["admin", "profesor", "alumno_clases", "alumno_fundador"];
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function profilePatch(fd: FormData) {
  const role = s(fd, "role") as Role;
  if (!ROLES.includes(role)) throw new Error("Rol inválido");
  const isStudent = role === "alumno_clases" || role === "alumno_fundador";
  return {
    role,
    status: (["pendiente", "activo", "bloqueado"].includes(s(fd, "status")) ? s(fd, "status") : "activo") as string,
    plan_id: isStudent && s(fd, "plan_id") ? Number(s(fd, "plan_id")) : null,
    shift: role === "alumno_clases" && ["AM", "PM"].includes(s(fd, "shift")) ? s(fd, "shift") : null,
    ...(fd.has("full_name") ? { full_name: s(fd, "full_name") } : {}),
    ...(fd.has("phone") ? { phone: s(fd, "phone") || null } : {}),
    ...(fd.has("notes") ? { notes: s(fd, "notes") || null } : {}),
    ...(fd.has("booking_enabled_present") ? { booking_enabled: fd.get("booking_enabled") === "on" } : {}),
  };
}

function genPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 10 }, () => chars[randomInt(chars.length)]).join("");
}

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function saveUser(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["admin"]);
  const id = s(fd, "id");
  let patch;
  try {
    patch = profilePatch(fd);
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  if (id === profile.id && (patch.role !== "admin" || patch.status !== "activo"))
    return { ok: false, message: "No puedes quitarte el rol de administrador ni bloquearte a ti mismo." };
  if (patch.role === "alumno_clases" && !patch.plan_id) return { ok: false, message: "Asigna un plan al alumno de clases." };
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidateAll();
  return { ok: true, message: patch.status === "activo" ? "Usuario guardado y activo." : "Usuario guardado." };
}

export async function toggleBooking(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const enable = s(fd, "enable") === "1";
  const { error } = await supabase.from("profiles").update({ booking_enabled: enable }).eq("id", s(fd, "id"));
  if (error) return { ok: false, message: error.message };
  revalidateAll();
  return { ok: true, message: enable ? "Reservas habilitadas." : "Reservas bloqueadas." };
}

export async function createUser(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireProfile(["admin"]);
  const email = s(fd, "email").toLowerCase();
  const full_name = s(fd, "full_name");
  if (!email.includes("@") || full_name.length < 3) return { ok: false, message: "Completa nombre y correo." };
  let patch;
  try {
    patch = profilePatch(fd);
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  if (patch.role === "alumno_clases" && !patch.plan_id) return { ok: false, message: "Asigna un plan al alumno de clases." };
  const password = s(fd, "password") || genPassword();
  if (password.length < 8) return { ok: false, message: "La clave debe tener al menos 8 caracteres." };

  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name, phone: s(fd, "phone") },
  });
  if (error || !data.user) {
    return {
      ok: false,
      message: adminErrorMessage(error?.message),
    };
  }
  const up = await admin
    .from("profiles")
    .update({ ...patch, status: "activo", full_name, phone: s(fd, "phone") || null })
    .eq("id", data.user.id);
  if (up.error) return { ok: false, message: up.error.message };
  revalidateAll();
  return {
    ok: true,
    message: `Usuario creado. Comparte con ${full_name}: correo ${email} · clave temporal ${password} (puede cambiarla en su Perfil).`,
  };
}

export async function resetPassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireProfile(["admin"]);
  const password = s(fd, "password") || genPassword();
  if (password.length < 8) return { ok: false, message: "La clave debe tener al menos 8 caracteres." };
  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  const { error } = await admin.auth.admin.updateUserById(s(fd, "id"), { password });
  if (error) return { ok: false, message: adminErrorMessage(error.message) };
  return { ok: true, message: `Nueva clave temporal: ${password} — compártela con el usuario.` };
}

export async function deleteUser(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { profile } = await requireProfile(["admin"]);
  const id = s(fd, "id");
  if (id === profile.id) return { ok: false, message: "No puedes eliminar tu propia cuenta." };
  let admin;
  try {
    admin = createAdminClient();
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return { ok: false, message: adminErrorMessage(error.message) };
  revalidateAll();
  redirect("/admin/usuarios");
}

export async function reviewPayment(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["admin"]);
  const decision = s(fd, "decision");
  if (decision !== "aprobar" && decision !== "rechazar") return { ok: false, message: "No se recibió la decisión. Recarga la página e intenta de nuevo." };
  const approve = decision === "aprobar";
  const { error } = await supabase
    .from("payments")
    .update({
      status: approve ? "aprobado" : "rechazado",
      admin_note: s(fd, "admin_note") || null,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
      ...(fd.get("amount") ? { amount: Number(s(fd, "amount").replace(/\D/g, "")) } : {}),
    })
    .eq("id", s(fd, "id"));
  if (error) return { ok: false, message: error.message };
  revalidateAll();
  return { ok: true, message: approve ? "Pago aprobado: el alumno ya puede reservar." : "Pago rechazado." };
}

export async function registerPayment(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["admin"]);
  const amount = Number(s(fd, "amount").replace(/\D/g, ""));
  if (!s(fd, "student_id") || !amount) return { ok: false, message: "Elige alumno y monto." };
  const { error } = await supabase.from("payments").insert({
    student_id: s(fd, "student_id"),
    period: s(fd, "period"),
    amount,
    method: s(fd, "method") || "efectivo",
    status: "aprobado",
    admin_note: s(fd, "admin_note") || "Registrado por administrador",
    reviewed_by: profile.id,
    reviewed_at: new Date().toISOString(),
  });
  if (error) return { ok: false, message: error.message };
  revalidateAll();
  return { ok: true, message: "Pago registrado y aprobado." };
}

export async function reviewCommitment(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireProfile(["admin"]);
  const decision = s(fd, "decision");
  if (decision !== "aprobar" && decision !== "rechazar") return { ok: false, message: "No se recibió la decisión. Recarga la página e intenta de nuevo." };
  const approve = decision === "aprobar";
  const { error } = await supabase
    .from("payment_commitments")
    .update({
      status: approve ? "aprobada" : "rechazada",
      admin_note: s(fd, "admin_note") || null,
      reviewed_by: profile.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", s(fd, "id"));
  if (error) return { ok: false, message: error.message };
  revalidateAll();
  return { ok: true, message: approve ? "Compromiso aprobado: el alumno puede reservar hasta esa fecha." : "Compromiso rechazado." };
}

export async function savePlan(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const num = (k: string) => (s(fd, k) ? Number(s(fd, k)) : null);
  const { error } = await supabase
    .from("plans")
    .update({
      name: s(fd, "name"),
      price: Number(s(fd, "price").replace(/\D/g, "")),
      days_per_week: num("days_per_week"),
      classes_per_month: num("classes_per_month"),
      includes_saturday: fd.get("includes_saturday") === "on",
      active: fd.get("active") === "on",
    })
    .eq("id", Number(s(fd, "id")));
  if (error) return { ok: false, message: error.message };
  revalidateAll();
  return { ok: true, message: "Plan actualizado." };
}

export async function saveTransfer(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { supabase } = await requireProfile(["admin"]);
  const value = {
    holder: s(fd, "holder"),
    rut: s(fd, "rut"),
    bank: s(fd, "bank"),
    account_type: s(fd, "account_type"),
    account_number: s(fd, "account_number"),
    email: s(fd, "email"),
  };
  if (!value.holder || !value.account_number) return { ok: false, message: "Completa al menos titular y número de cuenta." };
  const { error } = await supabase
    .from("settings")
    .upsert({ key: "transfer", value, updated_at: new Date().toISOString() });
  if (error) {
    if (error.message.includes("settings"))
      return { ok: false, message: "Falta crear la tabla de configuración: ejecuta supabase/migrations/002_settings.sql en Supabase." };
    return { ok: false, message: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Datos de transferencia guardados. Los alumnos ya los ven en Pagos." };
}
