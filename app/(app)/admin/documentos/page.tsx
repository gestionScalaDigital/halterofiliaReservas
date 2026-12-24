import { ExternalLink, MessageCircle } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { FileDrop } from "@/components/file-drop";
import { Avatar, Badge, Card, CardTitle, Empty, Field, PageHeader, btn, cn } from "@/components/ui";
import { uploadDocument, toggleDocument, deleteDocument } from "@/app/actions/documents";
import { fmtDateTime, fmtDay, waLink } from "@/lib/format";
import type { Doc } from "@/lib/documents";
import { CsvButton } from "../reportes/csv-button";

export const metadata = { title: "Documentos" };

type Student = { id: string; full_name: string; phone: string | null; role: string };

export default async function AdminDocs() {
  const { supabase } = await requireProfile(["admin"]);
  const [docsRes, accRes, stuRes] = await Promise.all([
    supabase.from("documents").select("*").order("created_at", { ascending: false }),
    supabase.from("document_acceptances").select("document_id, user_id, accepted_at"),
    supabase.from("profiles").select("id, full_name, phone, role").in("role", ["alumno_clases", "alumno_fundador"]).eq("status", "activo").order("full_name"),
  ]);
  const missing = docsRes.error && /documents/i.test(docsRes.error.message);
  const docs = (docsRes.data ?? []) as Doc[];
  const acc = (accRes.data ?? []) as { document_id: string; user_id: string; accepted_at: string }[];
  const students = (stuRes.data ?? []) as Student[];

  const paths = docs.map((d) => d.file_path);
  const signed = paths.length ? (await supabase.storage.from("documentos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const urlOf = new Map(signed.map((x) => [x.path, x.signedUrl]));

  return (
    <>
      <PageHeader kicker="Reglamento y normas" title="Documentos" />

      {missing && (
        <p className="mb-5 rounded-xl bg-plate-red/10 px-4 py-3 text-sm text-plate-red">
          Falta instalar los documentos en la base de datos: ejecuta <b>supabase/migrations/003_documents.sql</b> en el SQL Editor de Supabase.
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <Card className="h-fit">
          <CardTitle>Publicar documento</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-mute">
            Todos los alumnos (de clases y fundadores) lo verán como pendiente hasta que lo lean y acepten.
          </p>
          <ActionForm action={uploadDocument} className="space-y-4" resetOnSuccess>
            <Field label="Título">
              <input name="title" className="field" placeholder="Ej: Reglamento interno 2027" required />
            </Field>
            <Field label="Descripción (opcional)">
              <textarea name="description" rows={2} className="field" placeholder="Qué contiene o por qué deben leerlo" />
            </Field>
            <Field label="Archivo" hint="PDF, JPG o PNG · máx. 10 MB">
              <FileDrop name="file" accept="application/pdf,image/jpeg,image/png,image/webp" />
            </Field>
            <SubmitButton className="w-full" pendingText="Publicando…">
              Publicar
            </SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-4">
          {docs.length === 0 && !missing && <Empty>Aún no hay documentos publicados.</Empty>}
          {docs.map((d) => {
            const mine = acc.filter((a) => a.document_id === d.id);
            const acceptedAt = new Map(mine.map((a) => [a.user_id, a.accepted_at]));
            const yes = students.filter((st) => acceptedAt.has(st.id));
            const no = students.filter((st) => !acceptedAt.has(st.id));
            const pct = students.length ? Math.round((yes.length / students.length) * 100) : 0;
            const url = urlOf.get(d.file_path);
            const csv: (string | number)[][] = [
              ["Alumno", "Tipo", "Estado", "Fecha de aceptación"],
              ...students.map((st) => [
                st.full_name,
                st.role === "alumno_fundador" ? "Fundador" : "Clases",
                acceptedAt.has(st.id) ? "Aceptado" : "Pendiente",
                acceptedAt.has(st.id) ? fmtDateTime(acceptedAt.get(st.id)!) : "",
              ]),
            ];
            return (
              <Card key={d.id} className={cn(!d.active && "opacity-60")}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-2xl leading-tight">{d.title}</h2>
                    <p className="text-xs text-mute">Publicado {fmtDay(d.created_at, { day: "numeric", month: "long", year: "numeric" })}</p>
                    {d.description && <p className="mt-1 text-sm text-chalk/80">{d.description}</p>}
                  </div>
                  {d.active ? <Badge tone="green">Activo</Badge> : <Badge>Archivado</Badge>}
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-iron">
                    <div className={cn("h-full rounded-full", pct === 100 ? "bg-plate-green" : "bg-plate-yellow")} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="font-display text-2xl">
                    {yes.length}
                    <span className="text-lg text-mute">/{students.length}</span>
                  </span>
                  <span className="text-xs text-mute">aceptaron</span>
                </div>

                <details className="mt-3 rounded-xl border border-line bg-coal">
                  <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold">
                    Ver detalle · <span className="text-plate-green">{yes.length} aceptaron</span> ·{" "}
                    <span className="text-plate-yellow">{no.length} pendientes</span>
                  </summary>
                  <div className="grid gap-4 border-t border-line p-4 md:grid-cols-2">
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-mute">Pendientes</p>
                      {no.length === 0 ? (
                        <p className="text-sm text-plate-green">Todos aceptaron 🎉</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {no.map((st) => {
                            const wa = waLink(st.phone, `Hola ${st.full_name.split(" ")[0]}, recuerda leer y aceptar "${d.title}" en la app de Halterofilia Aconcagua.`);
                            return (
                              <li key={st.id} className="flex items-center gap-2 text-sm">
                                <Avatar name={st.full_name} tone="yellow" />
                                <span className="flex-1">{st.full_name}</span>
                                {wa && (
                                  <a href={wa} target="_blank" rel="noreferrer" aria-label="Recordar por WhatsApp" className={btn("ghost", "sm")}>
                                    <MessageCircle className="size-4 text-plate-green" />
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-mute">Aceptaron</p>
                      {yes.length === 0 ? (
                        <p className="text-sm text-mute">Nadie aún.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {yes.map((st) => (
                            <li key={st.id} className="flex items-center gap-2 text-sm">
                              <Avatar name={st.full_name} tone="green" />
                              <span className="flex-1">{st.full_name}</span>
                              <span className="text-xs text-mute">{fmtDateTime(acceptedAt.get(st.id)!)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </details>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {url && (
                    <a href={url} target="_blank" rel="noreferrer" className={btn("secondary", "sm")}>
                      <ExternalLink className="size-4" /> Abrir
                    </a>
                  )}
                  <CsvButton rows={csv} filename={`aceptaciones-${d.title.replace(/[^\w-]+/g, "_")}.csv`} />
                  <ActionForm action={toggleDocument} compact>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="active" value={d.active ? "0" : "1"} />
                    <SubmitButton variant="ghost" size="sm" pendingText="…">
                      {d.active ? "Archivar" : "Reactivar"}
                    </SubmitButton>
                  </ActionForm>
                  <ActionForm action={deleteDocument} compact confirm={`¿Eliminar "${d.title}" y todas sus aceptaciones? No se puede deshacer.`}>
                    <input type="hidden" name="id" value={d.id} />
                    <SubmitButton variant="danger" size="sm" pendingText="…">
                      Eliminar
                    </SubmitButton>
                  </ActionForm>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}
