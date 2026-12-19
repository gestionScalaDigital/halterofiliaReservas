"use client";

import { useState } from "react";
import { Field } from "./ui";
import type { Plan, Role } from "@/lib/types";

export function UserFields({
  plans,
  defaults,
  showStatus = true,
}: {
  plans: Plan[];
  defaults?: { role?: Role | null; status?: string; plan_id?: number | null; shift?: string | null };
  showStatus?: boolean;
}) {
  const [role, setRole] = useState<string>(defaults?.role ?? "alumno_clases");
  const studentPlans = plans.filter((p) => (role === "alumno_fundador" ? p.kind === "fundador" : p.kind === "clases"));
  const isStudent = role === "alumno_clases" || role === "alumno_fundador";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Perfil / rol">
        <select name="role" className="field" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="alumno_clases">Alumno de clases</option>
          <option value="alumno_fundador">Alumno fundador</option>
          <option value="profesor">Profesor</option>
          <option value="admin">Profesor administrador</option>
        </select>
      </Field>
      {showStatus && (
        <Field label="Estado de la cuenta">
          <select name="status" className="field" defaultValue={defaults?.status === "pendiente" ? "activo" : defaults?.status ?? "activo"}>
            <option value="activo">Activo</option>
            <option value="bloqueado">Bloqueado</option>
            <option value="pendiente">Pendiente</option>
          </select>
        </Field>
      )}
      {isStudent && (
        <Field label="Plan">
          <select
            name="plan_id"
            key={role}
            className="field"
            defaultValue={studentPlans.some((p) => p.id === defaults?.plan_id) ? String(defaults?.plan_id) : String(studentPlans[0]?.id ?? "")}
          >
            {studentPlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {role === "alumno_clases" && (
        <Field label="Horario">
          <select name="shift" className="field" defaultValue={defaults?.shift ?? ""}>
            <option value="">AM y PM (ambos)</option>
            <option value="AM">Solo AM (mañana)</option>
            <option value="PM">Solo PM (tarde)</option>
          </select>
        </Field>
      )}
    </div>
  );
}
