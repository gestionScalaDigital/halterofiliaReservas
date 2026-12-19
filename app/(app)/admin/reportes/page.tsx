import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { Avatar, Badge, Card, CardTitle, Empty, PageHeader, btn } from "@/components/ui";
import { addMonths, clp, currentPeriod, fmtDay, fmtTime, monthLabel } from "@/lib/format";
import { CsvButton } from "./csv-button";

export const metadata = { title: "Reportes" };

type Row = { session_id: string; starts_at: string; shift: string; teacher_id: string | null; teacher_name: string; attended: number; booked: number };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { supabase } = await requireProfile(["admin"]);
  const sp = await searchParams;
  const month = sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes + "-01" : currentPeriod();

  const [{ data, error }, { data: pays }] = await Promise.all([
    supabase.rpc("teacher_report", { p_month: month }),
    supabase.from("payments").select("amount, method").eq("status", "aprobado").eq("period", month),
  ]);
  const rows = (data ?? []) as Row[];
  const byTeacher = new Map<string, { name: string; rows: Row[] }>();
  for (const r of rows) {
    const k = r.teacher_id ?? "none";
    if (!byTeacher.has(k)) byTeacher.set(k, { name: r.teacher_name, rows: [] });
    byTeacher.get(k)!.rows.push(r);
  }
  const teachers = [...byTeacher.values()].sort((a, b) => b.rows.length - a.rows.length);
  const income = (pays ?? []).reduce((a, p) => a + p.amount, 0);

  const csv: (string | number)[][] = [
    ["Profesor", "Fecha", "Hora", "Turno", "Asistentes", "Reservas"],
    ...rows.map((r) => [r.teacher_name, fmtDay(r.starts_at, { day: "2-digit", month: "2-digit", year: "numeric" }), fmtTime(r.starts_at), r.shift, r.attended, r.booked]),
  ];

  return (
    <>
      <PageHeader
        kicker="Pago a profesores"
        title="Reportes"
        action={
          <div className="flex items-center gap-2">
            <Link href={`/admin/reportes?mes=${addMonths(month, -1).slice(0, 7)}`} className={btn("secondary", "sm")} aria-label="Mes anterior">
              <ChevronLeft className="size-4" />
            </Link>
            <span className="min-w-40 text-center font-display text-2xl">{monthLabel(month)}</span>
            <Link href={`/admin/reportes?mes=${addMonths(month, 1).slice(0, 7)}`} className={btn("secondary", "sm")} aria-label="Mes siguiente">
              <ChevronRight className="size-4" />
            </Link>
          </div>
        }
      />

      {error && <p className="mb-4 rounded-lg bg-plate-red/10 px-3 py-2 text-sm text-plate-red">{error.message}</p>}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-steel/80 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-mute">Clases dictadas</p>
          <p className="font-display text-4xl">{rows.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-steel/80 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-mute">Asistencias</p>
          <p className="font-display text-4xl">{rows.reduce((a, r) => a + r.attended, 0)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-steel/80 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-mute">Profesores</p>
          <p className="font-display text-4xl">{teachers.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-steel/80 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-mute">Ingresos del mes</p>
          <p className="font-display text-4xl text-plate-green">{clp(income)}</p>
        </div>
      </div>

      <Card>
        <CardTitle action={rows.length > 0 && <CsvButton rows={csv} filename={`clases-profesores-${month.slice(0, 7)}.csv`} />}>
          Clases por profesor
        </CardTitle>
        {teachers.length === 0 ? (
          <Empty>No hay clases marcadas como dictadas en {monthLabel(month).toLowerCase()}.</Empty>
        ) : (
          <div className="space-y-4">
            {teachers.map((t) => (
              <details key={t.name} className="group rounded-xl border border-line bg-coal" open={teachers.length === 1}>
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
                  <Avatar name={t.name} tone="blue" />
                  <span className="flex-1 font-semibold">{t.name}</span>
                  <Badge tone="green">{t.rows.reduce((a, r) => a + r.attended, 0)} asistencias</Badge>
                  <span className="font-display text-3xl">{t.rows.length}</span>
                  <span className="text-xs text-mute">clases</span>
                </summary>
                <ul className="grid gap-1.5 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {t.rows.map((r) => (
                    <li key={r.session_id}>
                      <Link href={`/profesor/clase/${r.session_id}`} className="flex justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-white/5">
                        <span>
                          {fmtDay(r.starts_at, { weekday: "short", day: "numeric" })} · {fmtTime(r.starts_at)} {r.shift}
                        </span>
                        <span className="text-mute">{r.attended} pres.</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-mute">
          Solo cuentan las clases que el profesor cerró como “dictadas”. Revisa “Mis clases → Por cerrar” para que no falte ninguna.
        </p>
      </Card>
    </>
  );
}
