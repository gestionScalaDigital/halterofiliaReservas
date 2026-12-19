import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { UserFields } from "@/components/user-fields";
import { Card, Field, PageHeader } from "@/components/ui";
import { createUser } from "@/app/actions/admin";
import type { Plan } from "@/lib/types";

export const metadata = { title: "Nuevo usuario" };

export default async function NewUserPage() {
  const { supabase } = await requireProfile(["admin"]);
  const { data: plans } = await supabase.from("plans").select("*").eq("active", true).order("id");
  return (
    <>
      <Link href="/admin/usuarios" className="mb-3 inline-block text-sm text-mute hover:text-chalk">
        ← Usuarios
      </Link>
      <PageHeader kicker="Administración" title="Nuevo usuario" />
      <Card className="max-w-2xl">
        <ActionForm action={createUser} className="space-y-4" resetOnSuccess>
          <Field label="Nombre completo">
            <input name="full_name" className="field" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Correo electrónico">
              <input name="email" type="email" className="field" required />
            </Field>
            <Field label="Teléfono">
              <input name="phone" type="tel" className="field" placeholder="+56 9…" />
            </Field>
          </div>
          <UserFields plans={(plans ?? []) as Plan[]} showStatus={false} />
          <input type="hidden" name="status" value="activo" />
          <Field label="Clave inicial" hint="Déjala vacía para generar una automática. El usuario podrá cambiarla en su perfil.">
            <input name="password" className="field" minLength={8} autoComplete="off" />
          </Field>
          <SubmitButton className="w-full" pendingText="Creando…">
            Crear usuario
          </SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
