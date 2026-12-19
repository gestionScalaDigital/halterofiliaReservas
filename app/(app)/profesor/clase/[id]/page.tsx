import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Avatar, Badge, Card, CardTitle, Empty, Field, PageHeader } from "@/components/ui";
import { saveAttendance, updateSession } from "@/app/actions/staff";
import { fmtDay, fmtTime } from "@/lib/format";

export const metadata = { title: "Clase" };

type B = { id: string; status: string; student: { full_name: string; phone: string | null } | null };

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireProfile(["admin", "profesor"]);
  const isAdmin = profile.role === "admin";

  const [{ data: s }, { data: bk }, { data: teachers }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("*, teacher:profiles!teacher_id(full_name), taught:profiles!taught_by(full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("bookings").select("id, status, student:profiles(full_name, phone)").eq("session_id", id).neq("status", "cancelada"),
    supabase.from("profiles").select("id, full_name").in("role", ["admin", "profesor"]).order("full_name"),
  ]);
  if (!s) notFound();
  const bookings = ((bk ?? []) as unknown as B[]).sort((a, b) => (a.student?.full_name ?? "").localeCompare(b.student?.full_name ?? ""));
  const started = new Date(s.starts_at).getTime() <= Date.now();
  const tone = s.status === "dictada" ? "green" : s.status === "cancelada" ? "red" : "blue";

  return (
    <>
      <Link href="/profesor" className="mb-3 inline-block text-sm text-mute hover:text-chalk">
        ← Mis clases
      </Link>
      <PageHeader
        kicker={`${s.title} · ${s.shift}`}
        title={`${fmtDay(s.starts_at, { weekday: "short", day: "numeric", month: "short" })} ${fmtTime(s.starts_at)}`}
        action={<Badge tone={tone}>{s.status === "dictada" ? `Dictada por ${s.taught?.full_name ?? "—"}` : s.status}</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardTitle>
            Asistencia · {bookings.length}/{s.capacity}
          </CardTitle>
          {bookings.length === 0 ? (
            <Empty>Nadie ha reservado esta clase.</Empty>
          ) : null}
          {s.status !== "cancelada" && (
            <ActionForm action={saveAttendance} className="space-y-4">
              <input type="hidden" name="session_id" value={s.id} />
              <ul className="space-y-2">
                {bookings.map((b) => (
                  <li key={b.id}>
                    <input type="hidden" name="booking_ids" value={b.id} />
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-coal p-3 has-[:checked]:border-plate-green/50 has-[:checked]:bg-plate-green/10">
                      <Avatar name={b.student?.full_name ?? "?"} tone={b.status === "ausente" ? "red" : "green"} />
                      <span className="flex-1 font-semibold">{b.student?.full_name}</span>
                      <input
                        type="checkbox"
                        name="present"
                        value={b.id}
                        defaultChecked={b.status !== "ausente"}
                        className="size-6 accent-[#22b14c]"
                      />
                    </label>
                  </li>
                ))}
              </ul>
              {isAdmin && (
                <Field label="Profesor que realizó la clase">
                  <select name="taught_by" className="field" defaultValue={s.taught_by ?? s.teacher_id ?? profile.id}>
                    {(teachers ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {started ? (
                <SubmitButton variant="success" className="w-full" pendingText="Guardando…">
                  {s.status === "dictada" ? "Actualizar asistencia" : "Guardar asistencia y marcar como dictada"}
                </SubmitButton>
              ) : (
                <p className="rounded-lg bg-white/5 px-3 py-2 text-center text-sm text-mute">
                  Podrás tomar asistencia cuando comience la clase.
                </p>
              )}
            </ActionForm>
          )}
        </Card>

        <Card className="h-fit">
          <CardTitle>Detalle</CardTitle>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-mute">Profesor asignado</dt>
              <dd className="font-semibold">{s.teacher?.full_name ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-mute">Duración</dt>
              <dd className="font-semibold">{s.duration_min} min</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-mute">Cupos</dt>
              <dd className="font-semibold">{s.capacity}</dd>
            </div>
          </dl>
          {isAdmin && (
            <ActionForm action={updateSession} className="mt-5 space-y-3 border-t border-line pt-5">
              <input type="hidden" name="session_id" value={s.id} />
              <Field label="Cambiar profesor asignado">
                <select name="teacher_id" className="field" defaultValue={s.teacher_id ?? ""}>
                  <option value="">Sin profesor</option>
                  {(teachers ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Cupos">
                <input type="number" name="capacity" min={1} max={50} defaultValue={s.capacity} className="field" />
              </Field>
              <SubmitButton variant="secondary" size="sm">
                Guardar cambios
              </SubmitButton>
            </ActionForm>
          )}
        </Card>
      </div>
    </>
  );
}
