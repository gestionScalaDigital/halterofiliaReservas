import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, KeyRound } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { UserFields } from "@/components/user-fields";
import { PaymentCard } from "@/components/payment-card";
import { Badge, Card, CardTitle, Empty, Field, PageHeader, btn } from "@/components/ui";
import { saveUser, toggleBooking, resetPassword, deleteUser } from "@/app/actions/admin";
import { clp, currentPeriod, fmtDateTime, monthLabel, waLink } from "@/lib/format";
import { ROLE_LABEL, type PayStatus, type Plan, type Profile } from "@/lib/types";

export const metadata = { title: "Usuario" };

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile: me } = await requireProfile(["admin"]);

  const [{ data: u }, { data: plans }, { data: st }, { data: pays }, { data: bks }] = await Promise.all([
    supabase.from("profiles").select("*, plan:plans(*)").eq("id", id).maybeSingle(),
    supabase.from("plans").select("*").order("id"),
    supabase.rpc("payment_status", { p_student: id }),
    supabase.from("payments").select("*").eq("student_id", id).order("period", { ascending: false }).limit(12),
    supabase
      .from("bookings")
      .select("id, status, session:class_sessions(starts_at, shift)")
      .eq("student_id", id)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  if (!u) notFound();
  const user = u as Profile;
  const isStudent = user.role === "alumno_clases" || user.role === "alumno_fundador";
  const wa = waLink(user.phone);
  const bookings = (bks ?? []) as unknown as { id: string; status: string; session: { starts_at: string; shift: string } | null }[];

  return (
    <>
      <Link href="/admin/usuarios" className="mb-3 inline-block text-sm text-mute hover:text-chalk">
        ← Usuarios
      </Link>
      <PageHeader
        kicker={user.role ? ROLE_LABEL[user.role] : "Pendiente de aprobación"}
        title={user.full_name || user.email}
        action={
          wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className={btn("success", "sm")}>
              <MessageCircle className="size-4" /> WhatsApp
            </a>
          ) : undefined
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardTitle>Datos y perfil</CardTitle>
            <ActionForm action={saveUser} className="space-y-4">
              <input type="hidden" name="id" value={user.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre completo">
                  <input name="full_name" defaultValue={user.full_name} className="field" />
                </Field>
                <Field label="Teléfono">
                  <input name="phone" defaultValue={user.phone ?? ""} className="field" />
                </Field>
              </div>
              <p className="text-sm text-mute">Correo: {user.email}</p>
              <UserFields plans={(plans ?? []) as Plan[]} defaults={{ role: user.role ?? user.requested_role, status: user.status, plan_id: user.plan_id, shift: user.shift }} />
              <Field label="Notas internas">
                <textarea name="notes" rows={2} defaultValue={user.notes ?? ""} className="field" />
              </Field>
              <SubmitButton>Guardar</SubmitButton>
            </ActionForm>
          </Card>

          {isStudent && (
            <Card>
              <CardTitle>Pagos</CardTitle>
              {(pays ?? []).length === 0 ? (
                <Empty>Sin pagos registrados.</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {(pays ?? []).map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="flex-1 font-semibold">{monthLabel(p.period)}</span>
                      <span className="tabular-nums">{clp(p.amount)}</span>
                      <Badge tone={p.status === "aprobado" ? "green" : p.status === "pendiente" ? "blue" : "red"}>{p.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-5">
          {isStudent && st && <PaymentCard status={st as PayStatus} period={monthLabel(currentPeriod())} showCta={false} />}

          {user.role === "alumno_clases" && (
            <Card>
              <CardTitle>Reservas</CardTitle>
              <ActionForm action={toggleBooking} className="mb-4">
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="enable" value={user.booking_enabled ? "0" : "1"} />
                <div className="flex items-center justify-between gap-3 rounded-xl bg-coal p-3">
                  <div>
                    <p className="font-semibold">{user.booking_enabled ? "Puede reservar" : "Reservas bloqueadas"}</p>
                    <p className="text-xs text-mute">Bloqueo manual, independiente del estado de pago.</p>
                  </div>
                  <SubmitButton size="sm" variant={user.booking_enabled ? "danger" : "success"}>
                    {user.booking_enabled ? "Bloquear" : "Habilitar"}
                  </SubmitButton>
                </div>
              </ActionForm>
              {bookings.length === 0 ? (
                <Empty>Sin reservas.</Empty>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {bookings.map((b) => (
                    <li key={b.id} className="flex items-center justify-between py-2">
                      <span>{b.session ? `${fmtDateTime(b.session.starts_at)} · ${b.session.shift}` : "—"}</span>
                      <Badge tone={b.status === "asistio" ? "green" : b.status === "reservada" ? "blue" : b.status === "ausente" ? "red" : "neutral"}>
                        {b.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card>
            <CardTitle>
              <span className="flex items-center gap-2">
                <KeyRound className="size-5 text-plate-yellow" /> Resetear clave
              </span>
            </CardTitle>
            <ActionForm action={resetPassword} className="space-y-3">
              <input type="hidden" name="id" value={user.id} />
              <input name="password" className="field" placeholder="Nueva clave (vacío = generar)" minLength={8} autoComplete="off" />
              <SubmitButton variant="secondary" size="sm">
                Asignar nueva clave
              </SubmitButton>
            </ActionForm>
          </Card>

          {user.id !== me.id && (
            <Card className="border-plate-red/30">
              <CardTitle>Eliminar cuenta</CardTitle>
              <p className="mb-3 text-sm text-mute">Borra la cuenta, sus reservas y pagos. Para pausar a alguien, mejor usa el estado “Bloqueado”.</p>
              <ActionForm action={deleteUser} confirm={`¿Eliminar definitivamente a ${user.full_name}? No se puede deshacer.`}>
                <input type="hidden" name="id" value={user.id} />
                <SubmitButton variant="danger" size="sm">
                  Eliminar definitivamente
                </SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
