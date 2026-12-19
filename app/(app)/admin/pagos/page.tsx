import { FileText } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Avatar, Badge, Card, CardTitle, Empty, Field, PageHeader } from "@/components/ui";
import { reviewPayment, reviewCommitment, registerPayment } from "@/app/actions/admin";
import { addMonths, clp, currentPeriod, fmtDateTime, fmtPlainDate, monthLabel } from "@/lib/format";

export const metadata = { title: "Pagos" };

type Stu = { full_name: string; phone: string | null; plan: { name: string; price: number } | null } | null;
type Pay = { id: string; period: string; amount: number; method: string; receipt_path: string | null; status: string; student_note: string | null; created_at: string; student: Stu };
type Com = { id: string; period: string; promised_date: string; message: string | null; created_at: string; student: Stu };

export default async function AdminPayments() {
  const { supabase } = await requireProfile(["admin"]);
  const period = currentPeriod();
  const stuSel = "student:profiles!student_id(full_name, phone, plan:plans(name, price))";

  const [pendRes, comRes, histRes, studentsRes] = await Promise.all([
    supabase.from("payments").select(`*, ${stuSel}`).eq("status", "pendiente").order("created_at"),
    supabase.from("payment_commitments").select(`*, ${stuSel}`).eq("status", "pendiente").order("created_at"),
    supabase.from("payments").select(`*, ${stuSel}`).neq("status", "pendiente").order("reviewed_at", { ascending: false }).limit(30),
    supabase.from("profiles").select("id, full_name, plan:plans(price)").in("role", ["alumno_clases", "alumno_fundador"]).eq("status", "activo").order("full_name"),
  ]);
  const pending = (pendRes.data ?? []) as unknown as Pay[];
  const commitments = (comRes.data ?? []) as unknown as Com[];
  const history = (histRes.data ?? []) as unknown as Pay[];
  const students = (studentsRes.data ?? []) as unknown as { id: string; full_name: string }[];

  const paths = pending.map((p) => p.receipt_path).filter(Boolean) as string[];
  const signed = paths.length ? (await supabase.storage.from("comprobantes").createSignedUrls(paths, 3600)).data ?? [] : [];
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));

  return (
    <>
      <PageHeader kicker="Administración" title="Pagos" />

      <Card className="mb-5">
        <CardTitle action={<Badge tone={pending.length ? "blue" : "neutral"}>{pending.length} pendientes</Badge>}>Comprobantes por revisar</CardTitle>
        {pending.length === 0 ? (
          <Empty>No hay comprobantes pendientes.</Empty>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {pending.map((p) => {
              const url = p.receipt_path ? urlOf.get(p.receipt_path) : null;
              const isPdf = /\.(pdf|heic|heif)$/i.test(p.receipt_path ?? "");
              const expected = p.student?.plan?.price;
              return (
                <li key={p.id} className="overflow-hidden rounded-2xl border border-line bg-coal">
                  {url && !isPdf ? (
                    <a href={url} target="_blank" rel="noreferrer" className="block bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="Comprobante" className="h-56 w-full object-contain" />
                    </a>
                  ) : url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="flex h-28 items-center justify-center gap-2 bg-iron text-sm font-semibold">
                      <FileText className="size-6 text-plate-red" /> Abrir comprobante
                    </a>
                  ) : null}
                  <div className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={p.student?.full_name ?? "?"} tone="blue" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{p.student?.full_name}</p>
                        <p className="text-xs text-mute">
                          {monthLabel(p.period)} · enviado {fmtDateTime(p.created_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl">{clp(p.amount)}</p>
                        {expected != null && expected !== p.amount && <p className="text-[11px] text-plate-yellow">Plan: {clp(expected)}</p>}
                      </div>
                    </div>
                    {p.student_note && <p className="mt-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-chalk/80">“{p.student_note}”</p>}
                    <ActionForm action={reviewPayment} className="mt-3 space-y-2">
                      <input type="hidden" name="id" value={p.id} />
                      <input name="admin_note" className="field" placeholder="Nota para el alumno (opcional)" />
                      <div className="grid grid-cols-2 gap-2">
                        <SubmitButton name="decision" value="rechazar" variant="danger" size="sm">
                          Rechazar
                        </SubmitButton>
                        <SubmitButton name="decision" value="aprobar" variant="success" size="sm">
                          Aprobar y habilitar
                        </SubmitButton>
                      </div>
                    </ActionForm>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div id="compromisos" className="scroll-mt-24" />
          <CardTitle action={<Badge tone={commitments.length ? "yellow" : "neutral"}>{commitments.length}</Badge>}>Compromisos de pago</CardTitle>
          {commitments.length === 0 ? (
            <Empty>No hay solicitudes de compromiso.</Empty>
          ) : (
            <ul className="space-y-3">
              {commitments.map((c) => (
                <li key={c.id} className="rounded-xl border border-line bg-coal p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={c.student?.full_name ?? "?"} tone="yellow" />
                    <div className="flex-1">
                      <p className="font-semibold">{c.student?.full_name}</p>
                      <p className="text-xs text-mute">{monthLabel(c.period)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-mute">Pagará el</p>
                      <p className="font-display text-2xl text-plate-yellow">{fmtPlainDate(c.promised_date, { day: "numeric", month: "short" })}</p>
                    </div>
                  </div>
                  {c.message && <p className="mt-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-chalk/80">“{c.message}”</p>}
                  <ActionForm action={reviewCommitment} className="mt-3 space-y-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input name="admin_note" className="field" placeholder="Nota (opcional)" />
                    <div className="grid grid-cols-2 gap-2">
                      <SubmitButton name="decision" value="rechazar" variant="danger" size="sm">
                        Rechazar
                      </SubmitButton>
                      <SubmitButton name="decision" value="aprobar" variant="success" size="sm">
                        Aprobar
                      </SubmitButton>
                    </div>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="h-fit">
          <CardTitle>Registrar pago manual</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-mute">Para pagos en efectivo o transferencias recibidas por otro medio.</p>
          <ActionForm action={registerPayment} className="space-y-3" resetOnSuccess>
            <Field label="Alumno">
              <select name="student_id" className="field" required defaultValue="">
                <option value="" disabled>
                  Selecciona…
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Mes">
                <select name="period" className="field" defaultValue={period}>
                  {[-2, -1, 0, 1].map((n) => {
                    const p = addMonths(period, n);
                    return (
                      <option key={p} value={p}>
                        {monthLabel(p)}
                      </option>
                    );
                  })}
                </select>
              </Field>
              <Field label="Monto">
                <input name="amount" inputMode="numeric" className="field" required />
              </Field>
              <Field label="Medio">
                <select name="method" className="field">
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="otro">Otro</option>
                </select>
              </Field>
            </div>
            <input name="admin_note" className="field" placeholder="Nota (opcional)" />
            <SubmitButton className="w-full">Registrar pago</SubmitButton>
          </ActionForm>
        </Card>
      </div>

      <Card className="mt-5">
        <CardTitle>Últimos revisados</CardTitle>
        {history.length === 0 ? (
          <Empty>Sin movimientos.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-mute">
                <tr>
                  <th className="py-2 font-semibold">Alumno</th>
                  <th className="font-semibold">Mes</th>
                  <th className="font-semibold">Monto</th>
                  <th className="font-semibold">Medio</th>
                  <th className="font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {history.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-semibold">{p.student?.full_name}</td>
                    <td>{monthLabel(p.period)}</td>
                    <td className="tabular-nums">{clp(p.amount)}</td>
                    <td className="capitalize text-mute">{p.method}</td>
                    <td>
                      <Badge tone={p.status === "aprobado" ? "green" : "red"}>{p.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
