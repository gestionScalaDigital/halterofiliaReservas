import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { login } from "@/app/actions/auth";

export const metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthShell title="Ingresar" subtitle="Accede con tu correo y clave.">
      {error === "enlace" && (
        <p className="mb-4 rounded-lg bg-plate-yellow/10 px-3 py-2 text-sm text-plate-yellow">
          El enlace del correo expiró o ya fue usado. Si ya confirmaste tu cuenta, ingresa con tu correo y clave; si no, pide al profesor administrador que la active.
        </p>
      )}
      <ActionForm action={login} className="space-y-4">
        <Field label="Correo electrónico">
          <input className="field" type="email" name="email" autoComplete="email" required placeholder="tu@correo.cl" />
        </Field>
        <Field label="Clave">
          <input className="field" type="password" name="password" autoComplete="current-password" required />
        </Field>
        <div className="flex justify-end">
          <Link href="/recuperar" className="text-sm text-mute underline-offset-4 hover:text-chalk hover:underline">
            ¿Olvidaste tu clave?
          </Link>
        </div>
        <SubmitButton className="w-full" pendingText="Ingresando…">
          Ingresar
        </SubmitButton>
      </ActionForm>
      <p className="mt-8 text-center text-sm text-mute">
        ¿Primera vez?{" "}
        <Link href="/registro" className="font-semibold text-chalk underline decoration-plate-red decoration-2 underline-offset-4">
          Crea tu cuenta
        </Link>
      </p>
    </AuthShell>
  );
}
