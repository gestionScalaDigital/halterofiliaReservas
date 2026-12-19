import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { requestReset } from "@/app/actions/auth";

export const metadata = { title: "Recuperar clave" };

export default function ResetPage() {
  return (
    <AuthShell title="Recuperar clave" subtitle="Te enviaremos un enlace a tu correo para crear una nueva clave.">
      <ActionForm action={requestReset} className="space-y-4">
        <Field label="Correo electrónico">
          <input className="field" type="email" name="email" required />
        </Field>
        <SubmitButton className="w-full" pendingText="Enviando…">
          Enviar enlace
        </SubmitButton>
      </ActionForm>
      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="text-mute hover:text-chalk">
          ← Volver a ingresar
        </Link>
      </p>
    </AuthShell>
  );
}
