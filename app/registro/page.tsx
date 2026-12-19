import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { RoleChooser } from "./role-chooser";
import { register } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import type { Plan } from "@/lib/types";

export const metadata = { title: "Crear cuenta" };

export default async function RegisterPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("*").eq("active", true).eq("kind", "clases").order("price");
  const plans = (data ?? []) as Plan[];

  return (
    <AuthShell title="Crear cuenta" subtitle="El profesor administrador revisará y activará tu cuenta.">
      <ActionForm action={register} className="space-y-4" resetOnSuccess>
        <Field label="Nombre completo">
          <input className="field" name="full_name" autoComplete="name" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Correo electrónico">
            <input className="field" type="email" name="email" autoComplete="email" required />
          </Field>
          <Field label="Teléfono (WhatsApp)">
            <input className="field" type="tel" name="phone" autoComplete="tel" placeholder="+56 9 1234 5678" />
          </Field>
        </div>
        <RoleChooser plans={plans} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Clave" hint="Mínimo 8 caracteres">
            <input className="field" type="password" name="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <Field label="Repite la clave">
            <input className="field" type="password" name="confirm" autoComplete="new-password" minLength={8} required />
          </Field>
        </div>
        <SubmitButton className="w-full" pendingText="Creando cuenta…">
          Crear cuenta
        </SubmitButton>
      </ActionForm>
      <p className="mt-8 text-center text-sm text-mute">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-chalk underline decoration-plate-red decoration-2 underline-offset-4">
          Ingresar
        </Link>
      </p>
    </AuthShell>
  );
}
