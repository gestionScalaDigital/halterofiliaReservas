import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, CardTitle, Field, PageHeader } from "@/components/ui";
import { savePlan, saveTransfer } from "@/app/actions/admin";
import { getTransfer, TRANSFER_FIELDS } from "@/lib/settings";
import type { Plan } from "@/lib/types";

export const metadata = { title: "Planes" };

export default async function PlansPage() {
  const { supabase } = await requireProfile(["admin"]);
  const { data } = await supabase.from("plans").select("*").order("id");
  const plans = (data ?? []) as Plan[];
  const transfer = await getTransfer(supabase);
  return (
    <>
      <PageHeader kicker="Administración" title="Planes y precios" />
      <Card className="mb-5">
        <CardTitle>Datos de transferencia</CardTitle>
        <p className="-mt-2 mb-4 text-sm text-mute">Los alumnos ven estos datos en su pantalla de Pagos, con botón para copiarlos.</p>
        <ActionForm action={saveTransfer} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TRANSFER_FIELDS.map(([k, label]) => (
              <Field key={k} label={label}>
                <input
                  name={k}
                  defaultValue={transfer?.[k] ?? (k === "account_type" ? "Cuenta Corriente" : "")}
                  type={k === "email" ? "email" : "text"}
                  className="field"
                />
              </Field>
            ))}
          </div>
          <SubmitButton size="sm">Guardar datos de transferencia</SubmitButton>
        </ActionForm>
      </Card>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.id}>
            <CardTitle>{p.kind === "fundador" ? "Fundador" : `${p.days_per_week} días/semana`}</CardTitle>
            <ActionForm action={savePlan} className="space-y-3">
              <input type="hidden" name="id" value={p.id} />
              <Field label="Nombre">
                <input name="name" defaultValue={p.name} className="field" />
              </Field>
              <Field label="Precio mensual (CLP)">
                <input name="price" defaultValue={p.price} inputMode="numeric" className="field" />
              </Field>
              {p.kind === "clases" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Días/semana">
                    <input name="days_per_week" type="number" min={1} max={5} defaultValue={p.days_per_week ?? ""} className="field" />
                  </Field>
                  <Field label="Clases/mes">
                    <input name="classes_per_month" type="number" min={1} max={31} defaultValue={p.classes_per_month ?? ""} className="field" />
                  </Field>
                </div>
              )}
              <div className="flex flex-wrap gap-4 text-sm">
                {p.kind === "clases" && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name="includes_saturday" defaultChecked={p.includes_saturday} className="size-4 accent-[#e5383b]" /> Incluye sábado
                  </label>
                )}
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="active" defaultChecked={p.active} className="size-4 accent-[#e5383b]" /> Activo
                </label>
              </div>
              <SubmitButton variant="secondary" size="sm">
                Guardar
              </SubmitButton>
            </ActionForm>
          </Card>
        ))}
      </div>
    </>
  );
}
