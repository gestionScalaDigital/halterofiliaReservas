import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { getSession, homeFor } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { btn } from "@/components/ui";
import { waLink } from "@/lib/format";
import { GYM } from "@/lib/config";

export const metadata = { title: "Cuenta en revisión" };

export default async function PendingPage() {
  const { user, profile } = await getSession();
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
