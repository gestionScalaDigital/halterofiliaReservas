import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Avatar, Badge, Card, CardTitle, Empty, PageHeader, Stat, btn } from "@/components/ui";
import { toggleBooking } from "@/app/actions/admin";
import { clp, currentPeriod, fmtDay, fmtTime, monthLabel, todayCL, waLink } from "@/lib/format";
import type { PayStatus, Profile, SessionRow } from "@/lib/types";

export const metadata = { title: "Panel" };

export default async function AdminHome() {
  const { supabase } = await requireProfile(["admin"]);
  const period = currentPeriod();
  const [stRes, studentsRes, payRes, comRes, pendUsers, todayRes, paidRes] = await Promise.all([
    supabase.rpc("students_status"),
    supabase.from("profiles").select("*, plan:plans(*)").in("role", ["alumno_clases", "alumno_fundador"]).eq("status", "activo"),
    supabase.from("payments").select("id, amount, created_at, student:profiles!student_id(full_name)").eq("status", "pendiente").order("created_at"),
    supabase.from("payment_commitments").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    supabase.rpc("list_sessions", { p_from: todayCL(), p_days: 1 }),
    supabase.from("payments").select("amount").eq("status", "aprobado").eq("period", period),
  ]);

  const statusMap = new Map(((stRes.data ?? []) as { id: string; payment_status: PayStatus }[]).map((r) => [r.id, r.payment_status]));
  const students = (studentsRes.data ?? []) as Profile[];
  const late = students.filter((p) => statusMap.get(p.id) === "atrasado");
  const upToDate = students.filter((p) => statusMap.get(p.id) === "al_dia").length;
  const pendingPays = (payRes.data ?? []) as unknown as { id: string; amount: number; created_at: string; student: { full_name: string } | null }[];
  const today = ((todayRes.data ?? []) as SessionRow[]).filter((s) => s.status !== "cancelada");
  const collected = ((paidRes.data ?? []) as { amount: number }[]).reduce((a, b) => a + b.amount, 0);

  return (
    <>
      <PageHeader kicker="Profesor administrador" title="Panel" />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Comprobantes por revisar" value={pendingPays.length} tone={pendingPays.length ? "blue" : "neutral"} href="/admin/pagos" />
        <Stat label="Compromisos por revisar" value={comRes.count ?? 0} tone={comRes.count ? "yellow" : "neutral"} href="/admin/pagos#compromisos" />
        <Stat label="Registros por aprobar" value={pendUsers.count ?? 0} tone={pendUsers.count ? "red" : "neutral"} href="/admin/usuarios?estado=pendiente" />
        <Stat label="Alumnos atrasados" value={late.length} tone={late.length ? "red" : "green"} href="/admin/usuarios?pago=atrasado" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>{monthLabel(period)}</CardTitle>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-coal p-4">
              <p className="text-xs uppercase tracking-wider text-mute">Recaudado</p>
              <p className="font-display text-4xl text-plate-green">{clp(collected)}</p>
            </div>
            <div className="rounded-xl bg-coal p-4">
              <p className="text-xs uppercase tracking-wider text-mute">Al día</p>
              <p className="font-display text-4xl">
                {upToDate}
                <span className="text-2xl text-mute">/{students.length}</span>
              </p>
            </div>
          </div>
          {pendingPays.length > 0 && (
            <>
              <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-mute">Comprobantes recientes</p>
              <ul className="space-y-2">
                {pendingPays.slice(0, 5).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-xl bg-coal p-3">
                    <Avatar name={p.student?.full_name ?? "?"} tone="blue" />
                    <span className="flex-1 font-semibold">{p.student?.full_name}</span>
                    <span className="font-display text-xl">{clp(p.amount)}</span>
                  </li>
                ))}
              </ul>
              <Link href="/admin/pagos" className={btn("primary", "sm") + " mt-3 w-full"}>
                Revisar comprobantes
              </Link>
            </>
          )}
        </Card>

        <Card>
          <CardTitle>Atrasados</CardTitle>
          {late.length === 0 ? (
            <Empty>Todos los alumnos están al día o dentro de plazo. 🏋️</Empty>
          ) : (
            <ul className="space-y-2">
              {late.map((p) => {
                const wa = waLink(p.phone, `Hola ${p.full_name.split(" ")[0]}, te recordamos que tu mensualidad de ${monthLabel(period)} está pendiente. Puedes subir tu comprobante en la app.`);
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-coal p-3">
                    <Avatar name={p.full_name} tone="red" />
                    <Link href={`/admin/usuarios/${p.id}`} className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{p.full_name}</p>
                      <p className="truncate text-xs text-mute">{p.plan?.name ?? "Sin plan"}</p>
                    </Link>
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className={btn("ghost", "sm")} aria-label="WhatsApp">
                        <MessageCircle className="size-4 text-plate-green" />
                      </a>
                    )}
                    {p.role === "alumno_clases" && (
                      <ActionForm action={toggleBooking} compact>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="enable" value={p.booking_enabled ? "0" : "1"} />
                        <SubmitButton size="sm" variant={p.booking_enabled ? "danger" : "success"} pendingText="…">
                          {p.booking_enabled ? "Bloquear" : "Habilitar"}
                        </SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardTitle action={<Link href="/clases" className={btn("secondary", "sm")}>Gestionar clases</Link>}>Hoy</CardTitle>
          {today.length === 0 ? (
            <Empty>No hay clases hoy.</Empty>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {today.map((s) => (
                <li key={s.id}>
                  <Link href={`/profesor/clase/${s.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-coal p-3 hover:border-white/25">
                    <span className="font-display text-3xl">{fmtTime(s.starts_at)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{s.teacher_name ?? "Sin profesor"}</p>
                      <p className="text-xs text-mute">
                        {s.shift} · {s.booked}/{s.capacity}
                      </p>
                    </div>
                    <Badge tone={s.status === "dictada" ? "green" : "blue"}>{s.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-mute">{fmtDay(new Date().toISOString())}</p>
        </Card>
      </div>
    </>
  );
}
