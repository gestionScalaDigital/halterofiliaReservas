import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardTitle, Field, PageHeader, btn } from "@/components/ui";
import { updateMyProfile, updatePassword, logout } from "@/app/actions/auth";
import { ROLE_LABEL } from "@/lib/types";

export const metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const { profile } = await requireProfile();
  return (
    <>
      <PageHeader kicker={ROLE_LABEL[profile.role]} title="Mi perfil" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Mis datos</CardTitle>
          <ActionForm action={updateMyProfile} className="space-y-4">
            <Field label="Nombre completo">
              <input name="full_name" defaultValue={profile.full_name} className="field" required />
            </Field>
            <Field label="Teléfono (WhatsApp)">
              <input name="phone" defaultValue={profile.phone ?? ""} className="field" />
            </Field>
            <p className="text-sm text-mute">Correo: {profile.email}</p>
            {profile.plan && <p className="text-sm text-mute">Plan: {profile.plan.name}{profile.plan.kind === "clases" ? ` · ${profile.shift ? `Solo ${profile.shift}` : "AM y PM"}` : ""}</p>}
            <SubmitButton>Guardar</SubmitButton>
          </ActionForm>
        </Card>
        <Card className="h-fit">
          <CardTitle>Cambiar clave</CardTitle>
          <ActionForm action={updatePassword} className="space-y-4" resetOnSuccess>
            <Field label="Nueva clave" hint="Mínimo 8 caracteres">
              <input type="password" name="password" minLength={8} className="field" autoComplete="new-password" required />
            </Field>
            <Field label="Repite la clave">
              <input type="password" name="confirm" minLength={8} className="field" autoComplete="new-password" required />
            </Field>
            <SubmitButton variant="secondary">Actualizar clave</SubmitButton>
          </ActionForm>
          <form action={logout} className="mt-6 border-t border-line pt-5">
            <button className={btn("danger") + " w-full"}>Cerrar sesión</button>
          </form>
        </Card>
      </div>
    </>
  );
}
