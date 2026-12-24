import Link from "next/link";
import { CalendarCheck, Ban, FileText, Infinity as InfinityIcon } from "lucide-react";
import { docsForUser } from "@/lib/documents";
import { requireProfile } from "@/lib/auth";
import { PaymentCard } from "@/components/payment-card";
import { Barbell } from "@/components/barbell";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardTitle, Empty, LinkButton, PageHeader, Badge } from "@/components/ui";
import { cancelBooking } from "@/app/actions/student";
import { clp, currentPeriod, fmtDay, fmtTime, monthLabel } from "@/lib/format";
import type { PayStatus } from "@/lib/types";

export const metadata = { title: "Inicio" };

export default async function StudentHome() {
  const { supabase, profile } = await requireProfile(["alumno_clases", "alumno_fundador"]);
  const period = currentPeriod();
  const isClass = profile.role === "alumno_clases";

  const [{ data: status }, usageRes, upcomingRes] = await Promise.all([
    supabase.rpc("payment_status", { p_student: profile.id }),
    isClass ? supabase.rpc("my_usage") : Promise.resolve({ data: null }),
    isClass
      ? supabase
          .from("bookings")
          .select("id, status, session:class_sessions!inner(id, starts_at, shift, title, status)")
          .eq("student_id", profile.id)
          .eq("status", "reservada")
          .gte("session.starts_at", new Date().toISOString())
          .order("starts_at", { referencedTable: "session", ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const { pending: pendingDocs } = await docsForUser(supabase, profile.id);
  const usage = (usageRes.data as { week_used: number; month_used: number; saturday_used: number; days_per_week: number; classes_per_month: number }[] | null)?.[0];
  type Up = { id: string; session: { starts_at: string; shift: string; title: string; status: string } };
  const upcoming = ((upcomingRes.data ?? []) as unknown as Up[])
    .filter((b) => b.session && b.session.status === "abierta")
    .sort((a, b) => a.session.starts_at.localeCompare(b.session.starts_at))
    .slice(0, 6);

  return (
    <>
      <PageHeader kicker={`¡Hola, ${profile.full_name.split(" ")[0] || "atleta"}!`} title="Tu entrenamiento" />

      {pendingDocs.length > 0 && (
        <Link
          href="/alumno/documentos"
          className="mb-5 flex items-start gap-3 rounded-2xl border border-plate-yellow/40 bg-plate-yellow/10 p-4 text-sm transition hover:border-plate-yellow/70"
        >
          <FileText className="mt-0.5 size-5 shrink-0 text-plate-yellow" />
          <p className="flex-1">
            <b className="text-plate-yellow">Tienes {pendingDocs.length} documento{pendingDocs.length > 1 ? "s" : ""} por aceptar.</b>{" "}
            {pendingDocs.map((d) => d.title).join(", ")}. Léelo{pendingDocs.length > 1 ? "s" : ""} y acepta para quedar al día.
          </p>
          <span className="font-semibold text-chalk">Ver →</span>
        </Link>
      )}

      {!profile.booking_enabled && isClass && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-plate-red/40 bg-plate-red/10 p-4 text-sm">
          <Ban className="mt-0.5 size-5 shrink-0 text-plate-red" />
          <p>
            <b className="text-plate-red">Reservas bloqueadas.</b> El profesor administrador bloqueó temporalmente tus reservas.
            Contáctalo para regularizar tu situación.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          <PaymentCard status={(status as PayStatus) ?? "por_pagar"} period={monthLabel(period)} />

          {isClass ? (
            <Card>
              <CardTitle action={<Badge tone="blue">{profile.shift ? `Solo ${profile.shift}` : "AM y PM"}</Badge>}>
                {profile.plan?.name ?? "Sin plan asignado"}
              </CardTitle>
              {usage?.classes_per_month ? (
                <>
                  <Barbell used={usage.month_used} total={usage.classes_per_month} label={`clases usadas en ${monthLabel(period).toLowerCase()}`} />
                  <div className="mt-5 grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-xl bg-coal p-3">
                      <p className="text-xs uppercase tracking-wider text-mute">Esta semana</p>
                      <p className="font-display text-3xl">
                        {usage.week_used}
                        <span className="text-xl text-mute">/{usage.days_per_week}</span>
                      </p>
                    </div>
                    <div className="rounded-xl bg-coal p-3">
                      <p className="text-xs uppercase tracking-wider text-mute">Sábado</p>
                      <p className="font-display text-3xl">
                        {usage.saturday_used}
                        <span className="text-xl text-mute">/1</span>
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <Empty>Aún no tienes un plan asignado. El profesor administrador lo configurará.</Empty>
              )}
            </Card>
          ) : (
            <Card>
              <div className="flex items-start gap-4">
                <InfinityIcon className="size-10 shrink-0 text-plate-yellow" />
                <div>
                  <h2 className="font-display text-3xl">Alumno fundador</h2>
                  <p className="mt-1 text-sm text-mute">
                    Acceso libre: entrena cuando quieras, sin reservar. Solo mantén tu mensualidad al día
                    {profile.plan ? ` (${clp(profile.plan.price)} mensual)` : ""}.
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>

        {isClass && (
          <Card>
            <CardTitle action={<LinkButton href="/alumno/reservar" size="sm"><CalendarCheck className="size-4" /> Reservar</LinkButton>}>
              Próximas clases
            </CardTitle>
            {upcoming.length === 0 ? (
              <Empty>No tienes clases reservadas. ¡Reserva tu próxima sesión!</Empty>
            ) : (
              <ul className="space-y-2">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-coal p-3">
                    <div className="grid w-14 place-items-center rounded-lg bg-iron py-1.5 text-center">
                      <span className="font-display text-2xl leading-none">{fmtTime(b.session.starts_at)}</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold">{fmtDay(b.session.starts_at)}</p>
                      <p className="text-xs text-mute">
                        {b.session.title} · {b.session.shift}
                      </p>
                    </div>
                    <ActionForm action={cancelBooking} confirm="¿Cancelar esta reserva?" compact className="flex flex-wrap justify-end">
                      <input type="hidden" name="booking_id" value={b.id} />
                      <SubmitButton variant="ghost" size="sm" pendingText="…">
                        Cancelar
                      </SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-mute">Puedes cancelar hasta 2 horas antes del inicio de la clase.</p>
          </Card>
        )}
      </div>
    </>
  );
}
