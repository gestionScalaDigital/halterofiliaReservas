"use client";

import { useState } from "react";
import { Camera, FileCheck } from "lucide-react";

export function FileDrop({ name, accept }: { name: string; accept: string }) {
  const [file, setFile] = useState<string | null>(null);
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-line bg-coal px-4 py-5 transition hover:border-plate-red/60 has-[:focus-visible]:border-plate-red">
      {file ? <FileCheck className="size-7 shrink-0 text-plate-green" /> : <Camera className="size-7 shrink-0 text-plate-red" />}
      <span className="truncate text-sm text-mute">{file ?? "Toca para tomar una foto o elegir el archivo"}</span>
      <input
        type="file"
        name={name}
        accept={accept}
        required
        className="sr-only"
        onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)}
      />
    </label>
  );
}
