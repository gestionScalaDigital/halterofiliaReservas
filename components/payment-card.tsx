import Link from "next/link";
import { TriangleAlert, CircleCheck, Clock, Handshake, Hourglass } from "lucide-react";
import { PAY_STATUS } from "@/lib/format";
import type { PayStatus } from "@/lib/types";
import { TONE, btn, cn } from "./ui";

const ICON = { al_dia: CircleCheck, por_pagar: Clock, en_revision: Hourglass, compromiso: Handshake, atrasado: TriangleAlert };

export function PaymentCard({ status, period, showCta = true }: { status: PayStatus; period: string; showCta?: boolean }) {
  const meta = PAY_STATUS[status];
  const t = TONE[meta.tone];
  const Icon = ICON[status];
  return (
    <section className={cn("relative overflow-hidden rounded-2xl border p-5", t.bg, "border-white/10")}>
      <span className={cn("absolute inset-y-0 left-0 w-2", t.dot)} />
      <div className="flex items-start gap-4 pl-2">
        <Icon className={cn("mt-1 size-8 shrink-0", t.text)} strokeWidth={2.2} />
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-mute">Mensualidad · {period}</p>
          <p className={cn("font-display text-4xl leading-tight", t.text)}>{meta.label}</p>
          <p className="mt-1 text-sm text-chalk/80">{meta.desc}</p>
          {showCta && status !== "al_dia" && status !== "en_revision" && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/alumno/pagos#subir" className={btn("primary", "sm")}>
                Subir comprobante
              </Link>
              {status === "atrasado" && (
                <Link href="/alumno/pagos#compromiso" className={btn("secondary", "sm")}>
                  Solicitar compromiso de pago
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
