import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null, profileError: null as string | null };
  let { data, error } = await supabase.from("profiles").select("*, plan:plans(*)").eq("id", user.id).maybeSingle();
  if (error) {
    // Respaldo: leer el perfil sin el plan por si falla la relación
    const retry = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (!retry.error) {
      data = retry.data;
      error = null;
    }
  }
  return { supabase, user, profile: (data as Profile | null) ?? null, profileError: error?.message ?? null };
});

export function homeFor(role: Role | null | undefined) {
  if (role === "admin") return "/admin";
  if (role === "profesor") return "/profesor";
  if (role === "alumno_clases" || role === "alumno_fundador") return "/alumno";
  return "/pendiente";
}

/** Exige sesión con perfil activo (y opcionalmente uno de los roles). */
export async function requireProfile(roles?: Role[]) {
  const s = await getSession();
  if (!s.user) redirect("/login");
  const p = s.profile;
  if (!p || p.status !== "activo" || !p.role) redirect("/pendiente");
  if (roles && !roles.includes(p.role)) redirect(homeFor(p.role));
  return { supabase: s.supabase, user: s.user, profile: p as Profile & { role: Role } };
}

export const isStaff = (r: Role | null | undefined) => r === "admin" || r === "profesor";
