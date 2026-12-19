"use client";

import { useState } from "react";
import { cn } from "@/components/ui";
import { clp } from "@/lib/format";
import type { Plan } from "@/lib/types";

export function RoleChooser({ plans }: { plans: Plan[] }) {
  const [role, setRole] = useState("alumno_clases");
  const [plan, setPlan] = useState(String(plans[0]?.id ?? ""));
  const [shift, setShift] = useState("");

  const opt = (active: boolean) =>
    cn(
      "cursor-pointer rounded-xl border px-4 py-3 text-left transition",
      active ? "border-plate-red bg-plate-red/10" : "border-line bg-coal hover:border-white/25"
    );

  return (
    <div className="space-y-4">
      <input type="hidden" name="requested_role" value={role} />
      <input type="hidden" name="plan_id" value={plan} />
      <input type="hidden" name="shift" value={shift} />

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-chalk/90">Soy</legend>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["alumno_clases", "Alumno de clases"],
            ["alumno_fundador", "Alumno fundador"],
            ["profesor", "Profesor"],
          ].map(([v, l]) => (
            <button type="button" key={v} onClick={() => setRole(v)} className={cn(opt(role === v), "text-sm font-semibold")}>
              {l}
            </button>
          ))}
        </div>
      </fieldset>

      {role === "alumno_clases" && (
        <>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-chalk/90">Membresía</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {plans.map((p) => (
                <button type="button" key={p.id} onClick={() => setPlan(String(p.id))} className={opt(plan === String(p.id))}>
                  <span className="block font-display text-2xl leading-none tracking-wide">
                    {p.days_per_week} días / semana
                  </span>
                  <span className="mt-1 block text-xs text-mute">
                    {p.classes_per_month} clases/mes{p.includes_saturday ? " + sábado" : ""}
                  </span>
                  <span className="mt-2 block font-semibold text-chalk">{clp(p.price)}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-chalk/90">¿En qué horario quieres reservar?</legend>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["", "AM y PM"],
                ["AM", "Solo mañana"],
                ["PM", "Solo tarde"],
              ].map(([v, l]) => (
                <button type="button" key={v} onClick={() => setShift(v)} className={cn(opt(shift === v), "text-sm font-semibold")}>
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </div>
  );
}
