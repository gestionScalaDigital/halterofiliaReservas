import { FileText, CircleCheck } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { docsForUser } from "@/lib/documents";
import { acceptDocument } from "@/app/actions/documents";
import { Badge, Card, Empty, PageHeader, btn } from "@/components/ui";
import { fmtDateTime, fmtDay } from "@/lib/format";
import { DocAccept } from "./doc-accept";

export const metadata = { title: "Documentos" };

export default async function StudentDocs() {
  const { supabase, profile } = await requireProfile(["alumno_clases", "alumno_fundador"]);
  const { docs, accepted, pending } = await docsForUser(supabase, profile.id);
  const paths = docs.map((d) => d.file_path);
  const signed = paths.length ? (await supabase.storage.from("documentos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const urlOf = new Map(signed.map((x) => [x.path, x.signedUrl]));
  const done = docs.filter((d) => accepted.has(d.id));

  return (
    <>
      <PageHeader kicker="Reglamento y normas" title="Documentos" />
      {docs.length === 0 && <Empty>No hay documentos publicados.</Empty>}

      {pending.length > 0 && (
        <section className="mb-6 space-y-4">
          <p className="text-sm font-semibold text-plate-yellow">
            Tienes {pending.length} documento{pending.length > 1 ? "s" : ""} por leer y aceptar.
          </p>
          {pending.map((d) => (
            <Card key={d.id} className="border-plate-yellow/40">
              <div className="mb-3 flex items-start gap-3">
                <FileText className="mt-1 size-6 shrink-0 text-plate-yellow" />
                <div className="flex-1">
                  <h2 className="font-display text-2xl leading-tight">{d.title}</h2>
                  <p className="text-xs text-mute">Publicado {fmtDay(d.created_at, { day: "numeric", month: "long", year: "numeric" })}</p>
                  {d.description && <p className="mt-2 text-sm text-chalk/80">{d.description}</p>}
                </div>
                <Badge tone="yellow">Pendiente</Badge>
              </div>
              <DocAccept id={d.id} title={d.title} url={urlOf.get(d.file_path) ?? null} action={acceptDocument} />
            </Card>
          ))}
        </section>
      )}

      {done.length > 0 && (
        <Card>
          <h2 className="mb-3 font-display text-2xl">Aceptados</h2>
          <ul className="divide-y divide-line">
            {done.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
                <CircleCheck className="size-5 text-plate-green" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{d.title}</p>
                  <p className="text-xs text-mute">Aceptado el {fmtDateTime(accepted.get(d.id)!)}</p>
                </div>
                {urlOf.get(d.file_path) && (
                  <a href={urlOf.get(d.file_path)!} target="_blank" rel="noreferrer" className={btn("ghost", "sm")}>
                    Ver
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
