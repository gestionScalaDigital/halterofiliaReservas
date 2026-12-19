import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, CardTitle, Empty, PageHeader, btn } from "@/components/ui";
import { generateSessions, cancelSession } from "@/app/actions/staff";
import { addDays, fmtDay, fmtPlainDate, fmtTime, localDateOf, mondayOf, todayCL } from "@/lib/format";
import type { SessionRow } from "@/lib/types";
import { Generator } from "./generator";

export const metadata = { title: "Habilitar clases" };

const STATUS_TONE = { abierta: "blue", dictada: "green", cancelada: "red" } as const;

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { supabase, profile } = await requireProfile(["admin", "profesor"]);
  const today = todayCL();
  const sp = await searchParams;
  const monday = sp.semana && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? mondayOf(sp.semana) : mondayOf(today);

  const [{ data: sessions }, { data: teachers }] = await Promise.all([
    supabase.rpc("list_sessions", { p_from: monday, p_days: 7 }),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "profesor"]).eq("status", "activo").order("full_name"),
  ]);
  const rows = (sessions ?? []) as SessionRow[];
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
    .map((d) => ({ d, items: rows.filter((r) => localDateOf(r.starts_at) === d) }))
    .filter((x) => x.items.length);

  return (
    <>
      <PageHeader kicker="Profesores" title="Habilitar clases" />
      <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
        <Card className="h-fit">
          <CardTitle>Crear clases en lote</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-mute">
            Habilita las clases de la semana o del mes. Los alumnos podrán reservarlas según su plan.
          </p>
          <Generator action={generateSessions} today={today} teachers={teachers ?? []} meId={profile.id} />
        </Card>

        <Card>
          <CardTitle
            action={
              <div className="flex items-center gap-2">
                <Link href={`/clases?semana=${addDays(monday, -7)}`} className={btn("secondary", "sm")} aria-label="Semana anterior">
                  <ChevronLeft className="size-4" />
                </Link>
                <span className="font-display text-lg">
                  {fmtPlainDate(monday)} – {fmtPlainDate(addDays(monday, 6))}
                </span>
                <Link href={`/clases?semana=${addDays(monday, 7)}`} className={btn("secondary", "sm")} aria-label="Semana siguiente">
                  <ChevronRight className="size-4" />
                </Link>
              </div>
            }
          >
            Semana
          </CardTitle>
          {days.length === 0 ? (
            <Empty>No hay clases habilitadas esta semana.</Empty>
          ) : (
            <div className="space-y-5">
              {days.map(({ d, items }) => (
                <div key={d}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-mute">{fmtDay(items[0].starts_at)}</p>
                  <ul className="space-y-2">
                    {items.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-coal p-3">
                        <span className="w-14 font-display text-2xl">{fmtTime(s.starts_at)}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">
                            {s.title} · {s.shift}
                          </p>
                          <p className="truncate text-xs text-mute">
                            {s.teacher_name ?? "Sin profesor"} · {s.booked}/{s.capacity} reservas
                          </p>
                        </div>
                        <Badge tone={STATUS_TONE[s.status]}>{s.status}</Badge>
                        <Link href={`/profesor/clase/${s.id}`} className={btn("secondary", "sm")}>
                          Ver
                        </Link>
                        {s.status === "abierta" && new Date(s.starts_at) > new Date() && (
                          <ActionForm
                            action={cancelSession}
                            compact
                            confirm={`¿Cancelar la clase del ${fmtDay(s.starts_at)} ${fmtTime(s.starts_at)}? Los alumnos verán la clase cancelada.`}
                          >
                            <input type="hidden" name="session_id" value={s.id} />
                            <SubmitButton variant="danger" size="sm" pendingText="…">
                              Cancelar
                            </SubmitButton>
                          </ActionForm>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
