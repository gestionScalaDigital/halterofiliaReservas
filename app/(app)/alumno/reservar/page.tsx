import Link from "next/link";
import { ChevronLeft, ChevronRight, Check, TriangleAlert } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Empty, PageHeader, btn, cn } from "@/components/ui";
import { bookClass, cancelBooking } from "@/app/actions/student";
import { addDays, fmtPlainDate, fmtTime, localDateOf, mondayOf, paymentAllowsBooking, todayCL } from "@/lib/format";
import type { PayStatus, SessionRow } from "@/lib/types";

export const metadata = { title: "Reservar" };

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default async function BookPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { supabase, profile } = await requireProfile(["alumno_clases"]);
  const today = todayCL();
  const thisMonday = mondayOf(today);
  const sp = await searchParams;
  const monday = sp.semana && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? mondayOf(sp.semana) : thisMonday;

  const [{ data: sessions }, { data: st }, { data: usageRows }] = await Promise.all([
    supabase.rpc("list_sessions", { p_from: monday, p_days: 7 }),
    supabase.rpc("payment_status", { p_student: profile.id }),
    supabase.rpc("my_usage", { p_ref: monday }),
  ]);
  const rows = ((sessions ?? []) as SessionRow[]).filter((s) => s.status !== "cancelada");
  const usage = (usageRows as { week_used: number; saturday_used: number; days_per_week: number }[] | null)?.[0];
  const payOk = paymentAllowsBooking(st as PayStatus);
  const canBook = payOk && profile.booking_enabled;
  const now = Date.now();

  const byDay = DAYS.map((label, i) => {
    const date = addDays(monday, i);
    return { label, date, items: rows.filter((r) => localDateOf(r.starts_at) === date) };
  });

  return (
    <>
      <PageHeader
        kicker="Agenda"
        title="Reservar clases"
        action={
          <div className="flex items-center gap-2">
            <Link
              href={`/alumno/reservar?semana=${addDays(monday, -7)}`}
              aria-label="Semana anterior"
              className={cn(btn("secondary", "sm"), monday <= thisMonday && "pointer-events-none opacity-40")}
            >
              <ChevronLeft className="size-4" />
            </Link>
            <span className="min-w-36 text-center font-display text-xl tracking-wide">
              {fmtPlainDate(monday)} – {fmtPlainDate(addDays(monday, 5))}
            </span>
            <Link href={`/alumno/reservar?semana=${addDays(monday, 7)}`} aria-label="Semana siguiente" className={btn("secondary", "sm")}>
              <ChevronRight className="size-4" />
            </Link>
          </div>
        }
      />

      {!canBook && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-plate-red/40 bg-plate-red/10 p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-plate-red" />
          <div>
            <p className="font-semibold text-plate-red">No puedes reservar por ahora.</p>
            <p className="text-chalk/80">
              {!profile.booking_enabled
                ? "Tus reservas fueron bloqueadas por el profesor administrador."
                : st === "en_revision"
                  ? "Tu comprobante está en revisión. Podrás reservar apenas sea aprobado."
                  : "Tu mensualidad está atrasada. Sube tu comprobante o solicita un compromiso de pago."}
            </p>
            {profile.booking_enabled && st !== "en_revision" && (
              <Link href="/alumno/pagos" className="mt-2 inline-block font-semibold text-chalk underline underline-offset-4">
                Ir a pagos →
              </Link>
            )}
          </div>
        </div>
      )}

      {usage && (
        <div className="mb-5 flex flex-wrap gap-2 text-sm">
          <Badge tone={usage.week_used >= usage.days_per_week ? "red" : "green"}>
            Semana: {usage.week_used}/{usage.days_per_week} días
          </Badge>
          <Badge tone={usage.saturday_used >= 1 ? "red" : "yellow"}>Sábado: {usage.saturday_used}/1</Badge>
          <Badge tone="blue">Tu horario: {profile.shift ? `solo ${profile.shift}` : "AM y PM"}</Badge>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {byDay.map((d) => {
          const past = d.date < today;
          return (
            <Card key={d.date} className={cn("p-4", past && "opacity-50", d.date === today && "border-plate-red/50")}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="font-display text-2xl tracking-wide">{d.label}</h2>
                <span className="text-sm text-mute">{fmtPlainDate(d.date)}</span>
              </div>
              {d.items.length === 0 ? (
                <Empty>Sin clases habilitadas</Empty>
              ) : (
                <ul className="space-y-2">
                  {d.items.map((s) => {
                    const mine = s.my_booking_status && s.my_booking_status !== "cancelada";
                    const full = s.booked >= s.capacity;
                    const started = new Date(s.starts_at).getTime() <= now;
                    const otherShift = d.label !== "Sábado" && profile.shift && s.shift !== profile.shift;
                    const pct = Math.min(100, (s.booked / s.capacity) * 100);
                    return (
                      <li
                        key={s.id}
                        className={cn(
                          "rounded-xl border p-3",
                          mine ? "border-plate-green/50 bg-plate-green/10" : "border-line bg-coal",
                          otherShift && !mine && "opacity-45"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-display text-3xl leading-none">{fmtTime(s.starts_at)}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {s.title} <span className="text-mute">· {s.shift}</span>
                            </p>
                            <p className="truncate text-xs text-mute">{s.teacher_name ? `Prof. ${s.teacher_name}` : `${s.duration_min} min`}</p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-iron">
                            <div
                              className={cn("h-full rounded-full", full ? "bg-plate-red" : pct > 70 ? "bg-plate-yellow" : "bg-plate-green")}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs tabular-nums text-mute">
                            {s.booked}/{s.capacity}
                          </span>
                        </div>
                        <div className="mt-3">
                          {mine ? (
                            s.my_booking_status === "reservada" && !started ? (
                              <ActionForm action={cancelBooking} confirm="¿Cancelar esta reserva?" compact className="flex flex-wrap items-center gap-2">
                                <span className="flex flex-1 items-center gap-1.5 text-sm font-semibold text-plate-green">
                                  <Check className="size-4" /> Reservada
                                </span>
                                <input type="hidden" name="booking_id" value={s.my_booking_id!} />
                                <SubmitButton variant="ghost" size="sm" pendingText="…">
                                  Cancelar
                                </SubmitButton>
                              </ActionForm>
                            ) : (
                              <span className="text-sm font-semibold text-plate-green">
                                {s.my_booking_status === "asistio" ? "✓ Asististe" : s.my_booking_status === "ausente" ? "Ausente" : "✓ Reservada"}
                              </span>
                            )
                          ) : started || past ? (
                            <span className="text-xs text-mute">Finalizada</span>
                          ) : full ? (
                            <span className="text-sm font-semibold text-plate-red">Clase llena</span>
                          ) : otherShift ? (
                            <span className="text-xs text-mute">Fuera de tu horario ({s.shift})</span>
                          ) : (
                            <ActionForm action={bookClass} compact className="flex flex-wrap">
                              <input type="hidden" name="session_id" value={s.id} />
                              <SubmitButton size="sm" className="w-full" pendingText="Reservando…" variant={canBook ? "primary" : "secondary"}>
                                Reservar
                              </SubmitButton>
                            </ActionForm>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
