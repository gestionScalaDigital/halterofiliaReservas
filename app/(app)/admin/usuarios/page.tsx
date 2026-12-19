import Link from "next/link";
import { UserPlus, Search, Ban } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { UserFields } from "@/components/user-fields";
import { Avatar, Badge, Card, CardTitle, Empty, LinkButton, PageHeader, cn } from "@/components/ui";
import { saveUser } from "@/app/actions/admin";
import { PAY_STATUS, fmtPlainDate } from "@/lib/format";
import { ROLE_LABEL, type PayStatus, type Plan, type Profile } from "@/lib/types";

export const metadata = { title: "Usuarios" };

const FILTERS = [
  ["", "Todos"],
  ["alumno_clases", "Alumnos de clases"],
  ["alumno_fundador", "Fundadores"],
  ["profesor", "Profesores"],
  ["admin", "Administradores"],
] as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; rol?: string; estado?: string; pago?: string }> }) {
  const { supabase } = await requireProfile(["admin"]);
  const sp = await searchParams;

  const [{ data: all }, { data: plans }, { data: st }] = await Promise.all([
    supabase.from("profiles").select("*, plan:plans(*)").order("full_name"),
    supabase.from("plans").select("*").order("id"),
    supabase.rpc("students_status"),
  ]);
  const users = (all ?? []) as Profile[];
  const statusMap = new Map(((st ?? []) as { id: string; payment_status: PayStatus }[]).map((r) => [r.id, r.payment_status]));
  const pending = users.filter((u) => u.status === "pendiente");
  const q = (sp.q ?? "").toLowerCase();
  const list = users.filter(
    (u) =>
      u.status !== "pendiente" &&
      (!sp.rol || u.role === sp.rol) &&
      (!sp.estado || u.status === sp.estado) &&
      (!sp.pago || statusMap.get(u.id) === sp.pago) &&
      (!q || u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
  );
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ ...sp, ...o }).forEach(([k, v]) => v && p.set(k, v));
    return `/admin/usuarios${p.size ? "?" + p : ""}`;
  };

  return (
    <>
      <PageHeader
        kicker="Administración"
        title="Usuarios"
        action={
          <LinkButton href="/admin/usuarios/nuevo">
            <UserPlus className="size-4" /> Nuevo usuario
          </LinkButton>
        }
      />

      {pending.length > 0 && (
        <Card className="mb-5 border-plate-red/40">
          <CardTitle action={<Badge tone="red">{pending.length}</Badge>}>Solicitudes de registro</CardTitle>
          <ul className="space-y-4">
            {pending.map((u) => (
              <li key={u.id} className="rounded-xl border border-line bg-coal p-4">
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <Avatar name={u.full_name} tone="red" />
                  <div className="flex-1">
                    <p className="font-semibold">{u.full_name}</p>
                    <p className="text-xs text-mute">
                      {u.email} {u.phone ? `· ${u.phone}` : ""} · {fmtPlainDate(u.created_at)}
                    </p>
                  </div>
                  {u.requested_role && <Badge tone="blue">Pide: {ROLE_LABEL[u.requested_role]}</Badge>}
                </div>
                <ActionForm action={saveUser} className="space-y-3">
                  <input type="hidden" name="id" value={u.id} />
                  <input type="hidden" name="status" value="activo" />
                  <UserFields plans={(plans ?? []) as Plan[]} defaults={{ role: u.requested_role, plan_id: u.plan_id, shift: u.shift }} showStatus={false} />
                  <div className="flex flex-wrap gap-2">
                    <SubmitButton variant="success" size="sm">
                      Aprobar y activar
                    </SubmitButton>
                    <Link href={`/admin/usuarios/${u.id}`} className="self-center text-sm text-mute hover:text-chalk">
                      Ver / rechazar →
                    </Link>
                  </div>
                </ActionForm>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <form className="mb-4 flex flex-wrap items-center gap-2" action="/admin/usuarios">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
            <input name="q" defaultValue={sp.q} placeholder="Buscar por nombre o correo" className="field pl-9" />
            {sp.rol && <input type="hidden" name="rol" value={sp.rol} />}
          </div>
        </form>
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map(([v, l]) => (
            <Link
              key={v}
              href={qs({ rol: v || undefined })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                (sp.rol ?? "") === v ? "border-plate-red bg-plate-red/15 text-chalk" : "border-line text-mute hover:text-chalk"
              )}
            >
              {l}
            </Link>
          ))}
          <Link
            href={qs({ pago: sp.pago === "atrasado" ? undefined : "atrasado" })}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold",
              sp.pago === "atrasado" ? "border-plate-red bg-plate-red/15 text-chalk" : "border-line text-mute hover:text-chalk"
            )}
          >
            Solo atrasados
          </Link>
          <Link
            href={qs({ estado: sp.estado === "bloqueado" ? undefined : "bloqueado" })}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold",
              sp.estado === "bloqueado" ? "border-plate-red bg-plate-red/15 text-chalk" : "border-line text-mute hover:text-chalk"
            )}
          >
            Bloqueados
          </Link>
        </div>

        {list.length === 0 ? (
          <Empty>No hay usuarios con esos filtros.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((u) => {
              const ps = statusMap.get(u.id);
              const meta = ps ? PAY_STATUS[ps] : null;
              return (
                <li key={u.id}>
                  <Link href={`/admin/usuarios/${u.id}`} className="-mx-2 flex flex-wrap items-center gap-3 rounded-xl px-2 py-3 hover:bg-white/[.03]">
                    <Avatar name={u.full_name} tone={meta?.tone ?? "neutral"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {u.full_name || u.email}
                        {u.status === "bloqueado" && <span className="ml-2 text-xs font-bold text-plate-red">BLOQUEADO</span>}
                      </p>
                      <p className="truncate text-xs text-mute">
                        {u.role ? ROLE_LABEL[u.role] : "Sin rol"}
                        {u.plan ? ` · ${u.plan.name}` : ""}
                        {u.shift ? ` · ${u.shift}` : ""}
                      </p>
                    </div>
                    {u.role === "alumno_clases" && !u.booking_enabled && (
                      <span title="Reservas bloqueadas">
                        <Ban className="size-4 text-plate-red" />
                      </span>
                    )}
                    {meta && <Badge tone={meta.tone}>{meta.label}</Badge>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
