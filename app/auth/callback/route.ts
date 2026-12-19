import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Recibe los enlaces de confirmación de correo y de recuperación de clave
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = searchParams.get("next")?.startsWith("/") ? searchParams.get("next")! : "/";
  const supabase = await createClient();

  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (token_hash && type) ok = !(await supabase.auth.verifyOtp({ token_hash, type })).error;

  if (!ok) return NextResponse.redirect(`${origin}/login?error=enlace`);
  const dest = type === "recovery" ? "/actualizar-clave" : next;
  return NextResponse.redirect(`${origin}${dest}`);
}
