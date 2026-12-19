import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { updatePassword } from "@/app/actions/auth";

export const metadata = { title: "Nueva clave" };

export default function UpdatePasswordPage() {
  return (
    <AuthShell title="Nueva clave" subtitle="Elige una clave nueva para tu cuenta.">
      <ActionForm action={updatePassword} className="space-y-4">
        <Field label="Nueva clave" hint="Mínimo 8 caracteres">
          <input className="field" type="password" name="password" minLength={8} autoComplete="new-password" required />
        </Field>
        <Field label="Repite la clave">
          <input className="field" type="password" name="confirm" minLength={8} autoComplete="new-password" required />
        </Field>
        <SubmitButton className="w-full">Guardar clave</SubmitButton>
      </ActionForm>
      <p className="mt-8 text-center text-sm">
        <Link href="/" className="text-mute hover:text-chalk">
          Ir a la app →
        </Link>
      </p>
    </AuthShell>
  );
}
