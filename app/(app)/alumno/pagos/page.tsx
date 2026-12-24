import { Handshake } from "lucide-react";
import { FileDrop } from "@/components/file-drop";
import { requireProfile } from "@/lib/auth";
import { PaymentCard } from "@/components/payment-card";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Badge, Card, CardTitle, Empty, Field, PageHeader } from "@/components/ui";
import { uploadReceipt, requestCommitment } from "@/app/actions/student";
import { addDays, addMonths, clp, currentPeriod, fmtPlainDate, monthLabel, todayCL } from "@/lib/format";
import { GYM } from "@/lib/config";
import { getTransfer, TRANSFER_FIELDS } from "@/lib/settings";
import type { Commitment, Payment, PayStatus } from "@/lib/types";

export const metadata = { title: "Pagos" };

const PAY_TONE = { pendiente: "blue", aprobado: "green", rechazado: "red" } as const;
const COM_TONE = { pendiente: "blue", aprobada: "green", rechazada: "red" } as const;

export default async function StudentPayments() {
  const { supabase, profile } = await requireProfile(["alumno_clases", "alumno_fundador"]);
  const period = currentPeriod();

  const [{ data: st }, { data: pays }, { data: coms }] = await Promise.all([
    supabase.rpc("payment_status", { p_student: profile.id }),
    supabase.from("payments").select("*").eq("student_id", profile.id).order("created_at", { ascending: false }).limit(24),
    supabase.from("payment_commitments").select("*").eq("student_id", profile.id).order("created_at", { ascending: false }).limit(12),
  ]);
  const status = (st as PayStatus) ?? "por_pagar";
  const transfer = await getTransfer(supabase);
  const payments = (pays ?? []) as Payment[];
  const commitments = (coms ?? []) as Commitment[];
  const pendingCommitment = commitments.find((c) => c.period === period && c.status === "pendiente");
  const today = todayCL();

  return (
    <>
      <PageHeader kicker="Mensualidad" title="Pagos" />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <PaymentCard status={status} period={monthLabel(period)} showCta={false} />

          <Card>
            <CardTitle>Datos de transferencia</CardTitle>
            <dl className="divide-y divide-line">
              {!transfer && <p className="py-2 text-sm text-mute">El profesor administrador aún no configura los datos de transferencia.</p>}
              {transfer &&
                TRANSFER_FIELDS.filter(([k]) => transfer[k]).map(([k, label]) => (
                  <div key={k} className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-sm text-mute">{label}</dt>
                    <dd className="flex min-w-0 items-center gap-1 text-right font-semibold">
                      <span className="truncate">{transfer[k]}</span> <CopyButton text={transfer[k]} />
                    </dd>
                  </div>
                ))}
              {profile.plan && (
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-sm text-mute">Monto ({profile.plan.name})</dt>
                  <dd className="font-display text-2xl text-plate-yellow">{clp(profile.plan.price)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-xs text-mute">Paga hasta el día {GYM.dueDay} de cada mes para mantener tus reservas activas.</p>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <div id="subir" className="scroll-mt-24" />
            <CardTitle>Subir comprobante</CardTitle>
            <ActionForm action={uploadReceipt} className="space-y-4" resetOnSuccess>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Mes que pagas">
                  <select name="period" className="field" defaultValue={period}>
                    {[-1, 0, 1].map((n) => {
                      const p = addMonths(period, n);
                      return (
                        <option key={p} value={p}>
                          {monthLabel(p)}
                        </option>
                      );
                    })}
                  </select>
                </Field>
                <Field label="Monto transferido">
                  <input name="amount" className="field" inputMode="numeric" defaultValue={profile.plan?.price ?? ""} required />
                </Field>
              </div>
              <Field label="Foto o PDF del comprobante" hint="JPG, PNG, HEIC o PDF · máx. 10 MB">
                <FileDrop name="receipt" accept="image/*,application/pdf" />
              </Field>
              <Field label="Comentario (opcional)">
                <input name="note" className="field" placeholder="Ej: transferencia desde cuenta de mi papá" />
              </Field>
              <SubmitButton className="w-full" pendingText="Subiendo…">
                Enviar comprobante
              </SubmitButton>
            </ActionForm>
          </Card>

          {(status === "atrasado" || pendingCommitment) && (
            <Card className="border-plate-yellow/30">
              <div id="compromiso" className="scroll-mt-24" />
              <CardTitle>
                <span className="flex items-center gap-2">
                  <Handshake className="size-6 text-plate-yellow" /> Compromiso de pago
                </span>
              </CardTitle>
              {pendingCommitment ? (
                <p className="text-sm text-mute">
                  Solicitaste pagar el <b className="text-chalk">{fmtPlainDate(pendingCommitment.promised_date, { day: "numeric", month: "long" })}</b>.
                  El profesor administrador está revisando tu solicitud.
                </p>
              ) : (
                <ActionForm action={requestCommitment} className="space-y-4">
                  <p className="text-sm text-mute">
                    ¿No alcanzas a pagar a tiempo? Indica qué día pagarás. Si el profesor administrador lo aprueba, podrás seguir
                    reservando hasta esa fecha.
                  </p>
                  <Field label="Pagaré el día">
                    <input type="date" name="promised_date" className="field" min={today} max={addDays(today, 30)} required />
                  </Field>
                  <Field label="Mensaje (opcional)">
                    <textarea name="message" rows={2} className="field" placeholder="Ej: me pagan el día 10" />
                  </Field>
                  <SubmitButton variant="secondary" className="w-full">
                    Enviar solicitud
                  </SubmitButton>
                </ActionForm>
              )}
            </Card>
          )}
        </div>
      </div>

      <Card className="mt-5">
        <CardTitle>Historial</CardTitle>
        {payments.length === 0 && commitments.length === 0 ? (
          <Empty>Aún no registras pagos.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex-1">
                  <p className="font-semibold">
                    {monthLabel(p.period)} · {clp(p.amount)}
                  </p>
                  <p className="text-xs text-mute">
                    Enviado {fmtPlainDate(p.created_at)} · {p.method}
                    {p.admin_note ? ` · Nota: ${p.admin_note}` : ""}
                  </p>
                </div>
                <Badge tone={PAY_TONE[p.status]}>{p.status === "pendiente" ? "En revisión" : p.status === "aprobado" ? "Aprobado" : "Rechazado"}</Badge>
              </li>
            ))}
            {commitments.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex-1">
                  <p className="font-semibold">Compromiso · {monthLabel(c.period)}</p>
                  <p className="text-xs text-mute">
                    Pagar el {fmtPlainDate(c.promised_date)}
                    {c.admin_note ? ` · Nota: ${c.admin_note}` : ""}
                  </p>
                </div>
                <Badge tone={COM_TONE[c.status]}>{c.status === "pendiente" ? "En revisión" : c.status === "aprobada" ? "Aprobado" : "Rechazado"}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
