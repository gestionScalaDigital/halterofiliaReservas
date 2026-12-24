import { AppShell, type NavItem } from "@/components/app-shell";
import { requireProfile } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { ROLE_LABEL } from "@/lib/types";
import { docsForUser } from "@/lib/documents";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireProfile();
  let items: NavItem[];

  switch (profile.role) {
    case "admin": {
      const [pay, com, users] = await Promise.all([
        supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
        supabase.from("payment_commitments").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
      ]);
      items = [
        { href: "/admin", label: "Panel", icon: "LayoutDashboard" },
        { href: "/admin/pagos", label: "Pagos", icon: "Wallet", badge: (pay.count ?? 0) + (com.count ?? 0) },
        { href: "/admin/usuarios", label: "Usuarios", icon: "Users", badge: users.count ?? 0 },
        { href: "/clases", label: "Clases", icon: "CalendarPlus" },
        { href: "/profesor", label: "Mis clases", icon: "ClipboardList" },
        { href: "/admin/reportes", label: "Reportes", icon: "ChartColumn" },
        { href: "/admin/documentos", label: "Documentos", icon: "FileText" },
        { href: "/admin/planes", label: "Planes", icon: "Tags" },
        { href: "/perfil", label: "Perfil", icon: "User" },
      ];
      break;
    }
    case "profesor":
      items = [
        { href: "/profesor", label: "Mis clases", icon: "ClipboardList" },
        { href: "/clases", label: "Habilitar", icon: "CalendarPlus" },
        { href: "/perfil", label: "Perfil", icon: "User" },
      ];
      break;
    case "alumno_clases": {
      const { pending } = await docsForUser(supabase, profile.id);
      items = [
        { href: "/alumno", label: "Inicio", icon: "House" },
        { href: "/alumno/reservar", label: "Reservar", icon: "CalendarCheck" },
        { href: "/alumno/pagos", label: "Pagos", icon: "Wallet" },
        { href: "/alumno/documentos", label: "Documentos", icon: "FileText", badge: pending.length },
        { href: "/perfil", label: "Perfil", icon: "User" },
      ];
      break;
    }
    default: {
      const { pending } = await docsForUser(supabase, profile.id);
      items = [
        { href: "/alumno", label: "Inicio", icon: "House" },
        { href: "/alumno/pagos", label: "Pagos", icon: "Wallet" },
        { href: "/alumno/documentos", label: "Documentos", icon: "FileText", badge: pending.length },
        { href: "/perfil", label: "Perfil", icon: "User" },
      ];
    }
  }

  return (
    <AppShell items={items} name={profile.full_name || profile.email} roleLabel={ROLE_LABEL[profile.role]} logoutAction={logout}>
      {children}
    </AppShell>
  );
}
