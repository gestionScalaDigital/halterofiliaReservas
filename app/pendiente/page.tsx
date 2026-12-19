import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { getSession, homeFor } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { btn } from "@/components/ui";
import { waLink } from "@/lib/format";
import { GYM } from "@/lib/config";

export const metadata = { title: "Cuenta en revisión" };

export default async function PendingPage() {
  const { user, profile, profileError } = await getSession();
  if (!user) redirect("/login");
  if (profile?.status === "activo" && profile.role) redirect(homeFor(profile.role));
  const blocked = profile?.status === "bloqueado";
  const wa = waLink(GYM.whatsapp, `Hola, soy ${profile?.full_name ?? ""} y quiero activar mi cuenta en la app.`);

  return (
    <AuthShell
      title={blocked ? "Cuenta bloqueada" : "Cuenta en revisión"}
      subtitle={
        blocked
          ? "Tu cuenta fue bloqueada por el profesor administrador. Contáctalo para regularizar tu situación."
          : `Hola ${profile?.full_name?.split(" ")[0] ?? ""}, recibimos tu registro. El profesor administrador activará tu cuenta y te asignará tu plan. Te avisaremos cuando esté lista.`
      }
    >
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-line bg-coal p-3 text-xs text-mute">
          <p className="mb-1 font-semibold text-chalk/80">Estado de tu cuenta</p>
          <p>Correo: {user.email}</p>
          <p className="break-all">ID: {user.id}</p>
          <p className="break-all">Proyecto: {process.env.NEXT_PUBLIC_SUPABASE_URL?.replace("https://", "")}</p>
          {profileError && <p className="mt-1 break-all text-plate-red">Error al leer el perfil: {profileError}</p>}
          {profile ? (
            <>
              <p>Estado: {profile.status}</p>
              <p>Perfil: {profile.role ?? "sin asignar"}</p>
              {profile.status === "activo" && !profile.role && (
                <p className="mt-1 text-plate-yellow">La cuenta está activa, pero falta asignarle un perfil (rol).</p>
              )}
            </>
          ) : (
            <p className="mt-1 text-plate-yellow">
              No existe un perfil para este usuario en la base de datos. Pide al administrador que lo cree (ver README).
            </p>
          )}
        </div>
        <a href="/" className={btn("primary")}>
          Volver a revisar
        </a>
        {wa && (
          <a href={wa} className={btn("success")} target="_blank" rel="noreferrer">
            Escribir por WhatsApp
          </a>
        )}
        <form action={logout}>
          <button className={btn("secondary") + " w-full"}>Cerrar sesión</button>
        </form>
      </div>
    </AuthShell>
  );
}
