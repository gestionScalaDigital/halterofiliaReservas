"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label="Copiar"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="rounded-lg p-1.5 text-mute transition hover:bg-white/5 hover:text-chalk"
    >
      {done ? <Check className="size-4 text-plate-green" /> : <Copy className="size-4" />}
    </button>
  );
}
