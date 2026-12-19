import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { Badge, Card, CardTitle, Empty, LinkButton, PageHeader, Stat, btn, cn } from "@/components/ui";
import { currentPeriod, fmtDay, fmtTime, monthLabel } from "@/lib/format";

export const metadata = { title: "Mis clases" };

type Row = {
  id: string;
  starts_at: string;
  shift: string;
  title: string;
  status: "abierta" | "dictada" | "cancelada";
  capacity: number;
  teacher_id: string | null;
  taught_by: string | null;
  teacher: { full_name: string } | null;
  bookings: { status: string }[];
};

export default async function TeacherHome() {
  const { supabase, profile } = await requireProfile(["admin", "profesor"]);
  const now = new Date();
  const past14 = new Date(now.getTime() - 14 * 864e5).toISOString();
  const next7 = new Date(now.getTime() + 7 * 864e5).toISOString();
  const sel = "id, starts_at, shift, title, status, capacity, teacher_id, taught_by, teacher:profiles!teacher_id(full_name), bookings(status)";

  const [pendingRes, upcomingRes, mineRes] = await Promise.all([
    supabase.from("class_sessions").select(sel).eq("status", "abierta").gte("starts_at", past14).lte("starts_at", now.toISOString()).order("starts_at"),
    supabase.from("class_sessions").select(sel).neq("status", "cancelada").gt("starts_at", now.toISOString()).lte("starts_at", next7).order("starts_at"),
    supabase
      .from("class_sessions")
      .select("id", { count: "exact", head: true })
      .eq("status", "dictada")
      .eq("taught_by", profile.id)
      .gte("starts_at", new Date(currentPeriod() + "T04:00:00Z").toISOString()),
  ]);
  const pending = (pendingRes.data ?? []) as unknown as Row[];
  const upcoming = (upcomingRes.data ?? []) as unknown as Row[];
  const count = (r: Row) => r.bookings.filter((b) => b.status !== "cancelada").length;

  const Item = ({ r, cta }: { r: Row; cta: string }) => {
    const mine = r.teacher_id === profile.id;
    return (
      <li className={cn("flex flex-wrap items-center gap-3 rounded-xl border bg-coal p-3", mine ? "border-plate-blue/40" : "border-line")}>
        <div className="w-16 text-center">
          <p className="font-display text-2xl leading-none">{fmtTime(r.starts_at)}</p>
          <p className="text-[11px] text-mute">{r.shift}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{fmtDay(r.starts_at)}</p>
          <p className="truncate text-xs text-mute">
            {r.teacher?.full_name ?? "Sin profesor"} · {count(r)}/{r.capacity} alumnos
          </p>
        </div>
        {mine && <Badge tone="blue">Tuya</Badge>}
        <Link href={`/profesor/clase/${r.id}`} className={btn(cta === "Cerrar clase" ? "primary" : "secondary", "sm")}>
          {cta}
        </Link>
      </li>
    );
  };

  return (
    <>
      <PageHeader kicker="Profesor" title="Mis clases" action={<LinkButton href="/clases" variant="secondary">Habilitar clases</LinkButton>} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label={`Dictadas en ${monthLabel(currentPeriod()).split(" ")[0]}`} value={mineRes.count ?? 0} tone="green" />
        <Stat label="Por cerrar" value={pending.length} tone={pending.length ? "red" : "neutral"} />
        <Stat label="Próximos 7 días" value={upcoming.length} tone="blue" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Por cerrar</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-mute">
            Clases que ya comenzaron. Toma asistencia y márcalas como dictadas: así queda registrado quién las realizó.
          </p>
          {pending.length === 0 ? <Empty>Todo al día 💪</Empty> : <ul className="space-y-2">{pending.map((r) => <Item key={r.id} r={r} cta="Cerrar clase" />)}</ul>}
        </Card>
        <Card>
          <CardTitle>Próximas</CardTitle>
          {upcoming.length === 0 ? <Empty>No hay clases en los próximos 7 días.</Empty> : <ul className="space-y-2">{upcoming.map((r) => <Item key={r.id} r={r} cta="Ver" />)}</ul>}
        </Card>
      </div>
    </>
  );
}
