"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { notifyAdmins, esc } from "@/lib/notify";
import type { ActionResult } from "@/lib/types";

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function login(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(fd, "email").toLowerCase(),
    password: String(fd.get("password") ?? ""),
  });
  if (error) {
    if (error.message.toLowerCase().includes("confirm"))
      return { ok: false, message: "Debes confirmar tu correo. Revisa tu bandeja de entrada (y spam)." };
    return { ok: false, message: "Correo o clave incorrectos." };
  }
  redirect("/");
}

export async function register(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const full_name = str(fd, "full_name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const requested_role = str(fd, "requested_role");
  if (full_name.length < 3) return { ok: false, message: "Ingresa tu nombre completo." };
  if (password.length < 8) return { ok: false, message: "La clave debe tener al menos 8 caracteres." };
  if (password !== String(fd.get("confirm") ?? "")) return { ok: false, message: "Las claves no coinciden." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback`,
      data: {
        full_name,
        phone: str(fd, "phone"),
        requested_role,
        plan_id: requested_role === "alumno_clases" ? str(fd, "plan_id") : "",
        shift: requested_role === "alumno_clases" ? str(fd, "shift") : "",
      },
    },
  });
  if (error) {
    if (error.message.toLowerCase().includes("registered"))
      return { ok: false, message: "Ese correo ya está registrado. Intenta iniciar sesión o recuperar tu clave." };
    if (error.message.toLowerCase().includes("rate limit"))
      return { ok: false, message: "Se alcanzó el límite de correos por hora. Intenta en un rato o avisa al profesor administrador." };
    return { ok: false, message: "No pudimos crear tu cuenta: " + error.message };
  }
  await notifyAdmins("Nueva solicitud de registro", [
    `<b>${esc(full_name)}</b> (${esc(email)}) se registró y espera aprobación.`,
  ]);
  // Si Supabase no exige confirmar el correo, el usuario queda con sesión: va directo a "en revisión"
  if (data.session) redirect("/pendiente");
  return {
    ok: true,
    message:
      "¡Listo! Te enviamos un correo para confirmar tu cuenta. Luego el profesor administrador la activará y te asignará tu plan.",
  };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestReset(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(str(fd, "email").toLowerCase(), {
    redirectTo: `${await siteUrl()}/auth/callback?next=/actualizar-clave`,
  });
  return {
    ok: true,
    message: "Si el correo existe, te enviamos un enlace para crear una nueva clave. También puedes pedírsela al profesor administrador.",
  };
}

export async function updatePassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { ok: false, message: "La clave debe tener al menos 8 caracteres." };
  if (password !== String(fd.get("confirm") ?? "")) return { ok: false, message: "Las claves no coinciden." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: "No se pudo actualizar la clave: " + error.message };
  return { ok: true, message: "Clave actualizada correctamente." };
}

export async function updateMyProfile(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Sesión expirada." };
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: str(fd, "full_name"), phone: str(fd, "phone") || null })
    .eq("id", user.id);
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "Datos guardados." };
}
