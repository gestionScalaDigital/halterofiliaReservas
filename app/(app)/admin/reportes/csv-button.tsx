"use client";

import { Download } from "lucide-react";
import { btn } from "@/components/ui";

export function CsvButton({ rows, filename }: { rows: (string | number)[][]; filename: string }) {
  return (
    <button
      type="button"
      className={btn("secondary", "sm")}
      onClick={() => {
        const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
        const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
      }}
    >
      <Download className="size-4" /> Excel (CSV)
    </button>
  );
}
