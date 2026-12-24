"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { btn } from "@/components/ui";
import type { ActionResult } from "@/lib/types";

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

/** Abrir el documento habilita la casilla de aceptación. */
export function DocAccept({ id, title, url, action }: { id: string; title: string; url: string | null; action: Action }) {
  const [opened, setOpened] = useState(false);
  return (
    <div className="space-y-3">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" onClick={() => setOpened(true)} className={btn("secondary", "sm")}>
          <ExternalLink className="size-4" /> Abrir documento
        </a>
      ) : (
        <p className="text-sm text-plate-red">No se pudo cargar el archivo.</p>
      )}
      <ActionForm action={action} className="space-y-3">
        <input type="hidden" name="id" value={id} />
        <label className={`flex items-start gap-3 rounded-xl border border-line bg-coal p-3 text-sm ${opened ? "" : "opacity-50"}`}>
          <input type="checkbox" name="confirm" disabled={!opened} required className="mt-0.5 size-5 accent-[#22b14c]" />
          <span>
            Leí y entiendo <b>{title}</b>, y acepto cumplirlo.
            {!opened && <span className="block text-xs text-mute">Primero abre el documento.</span>}
          </span>
        </label>
        <SubmitButton variant="success" size="sm" className="w-full sm:w-auto">
          Aceptar documento
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
