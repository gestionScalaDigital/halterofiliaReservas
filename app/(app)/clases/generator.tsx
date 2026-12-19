"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, cn } from "@/components/ui";
import type { ActionResult } from "@/lib/types";

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
const WD = [
  [1, "Lun"],
  [2, "Mar"],
  [3, "Mié"],
  [4, "Jue"],
  [5, "Vie"],
  [6, "Sáb"],
] as const;

function addDays(d: string, n: number) {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
function monday(d: string) {
  const x = new Date(d + "T00:00:00Z");
  return addDays(d, -((x.getUTCDay() + 6) % 7));
}
function monthEnd(d: string) {
  const x = new Date(d.slice(0, 7) + "-01T00:00:00Z");
  x.setUTCMonth(x.getUTCMonth() + 1, 0);
  return x.toISOString().slice(0, 10);
}

export function Generator({
  action,
  today,
  teachers,
  meId,
}: {
  action: Action;
  today: string;
  teachers: { id: string; full_name: string }[];
  meId: string;
}) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDays(monday(today), 5));
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [time, setTime] = useState("07:00");

  const nextMonth = (() => {
    const x = new Date(today.slice(0, 7) + "-01T00:00:00Z");
    x.setUTCMonth(x.getUTCMonth() + 1);
    return x.toISOString().slice(0, 10);
  })();
  const presets: [string, string, string][] = [
    ["Esta semana", today, addDays(monday(today), 5)],
    ["Próxima semana", addDays(monday(today), 7), addDays(monday(today), 12)],
    ["Resto del mes", today, monthEnd(today)],
    ["Próximo mes", nextMonth, monthEnd(nextMonth)],
  ];

  return (
    <ActionForm action={action} className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-semibold text-chalk/90">Período</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {presets.map(([l, f, t]) => (
            <button
              key={l}
              type="button"
              onClick={() => {
                setFrom(f);
                setTo(t);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition",
                from === f && to === t ? "border-plate-red bg-plate-red/15 text-chalk" : "border-line text-mute hover:text-chalk"
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input type="date" name="from" value={from} min={today} onChange={(e) => setFrom(e.target.value)} className="field" required />
          <input type="date" name="to" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="field" required />
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-chalk/90">Días</p>
        <div className="grid grid-cols-6 gap-1.5">
          {WD.map(([n, l]) => {
            const on = days.includes(n);
            return (
              <label
                key={n}
                className={cn(
                  "cursor-pointer rounded-lg border py-2 text-center text-sm font-semibold transition",
                  on ? "border-plate-red bg-plate-red/15 text-chalk" : "border-line bg-coal text-mute"
                )}
              >
                <input
                  type="checkbox"
                  name="weekdays"
                  value={n}
                  checked={on}
                  onChange={() => setDays(on ? days.filter((d) => d !== n) : [...days, n])}
                  className="sr-only"
                />
                {l}
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="Hora">
          <input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} className="field" required />
        </Field>
        <Field label="Turno">
          <select name="shift" className="field" key={time} defaultValue={Number(time.slice(0, 2)) < 13 ? "AM" : "PM"}>
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </Field>
        <Field label="Duración">
          <select name="duration" className="field" defaultValue="90">
            {[60, 75, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cupos">
          <input type="number" name="capacity" min={1} max={50} defaultValue={10} className="field" />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Profesor">
          <select name="teacher_id" className="field" defaultValue={meId}>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nombre de la clase">
          <input name="title" defaultValue="Halterofilia" className="field" />
        </Field>
      </div>

      <SubmitButton className="w-full" pendingText="Habilitando…">
        Habilitar clases
      </SubmitButton>
    </ActionForm>
  );
}
