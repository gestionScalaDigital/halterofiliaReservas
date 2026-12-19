import type { PayStatus } from "./types";

export const TZ = "America/Santiago";

export const clp = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

/** Fecha local de Chile en formato YYYY-MM-DD */
export function todayCL(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}
export function localDateOf(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
}
export function currentPeriod(): string {
  return todayCL().slice(0, 7) + "-01";
}
export function dayOfMonthCL(): number {
  return Number(todayCL().slice(8, 10));
}

// Aritmética de fechas "puras" (sin hora) en UTC para evitar saltos de zona horaria
const toUTC = (d: string) => new Date(d + "T00:00:00Z");
const fromUTC = (d: Date) => d.toISOString().slice(0, 10);
export function addDays(d: string, n: number): string {
  const x = toUTC(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fromUTC(x);
}
export function mondayOf(d: string): string {
  const x = toUTC(d);
  const dow = (x.getUTCDay() + 6) % 7; // 0 = lunes
  return addDays(d, -dow);
}
export function addMonths(period: string, n: number): string {
  const x = toUTC(period);
  x.setUTCMonth(x.getUTCMonth() + n, 1);
  return fromUTC(x);
}

export function fmtPlainDate(d: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", ...opts }).format(toUTC(d.slice(0, 10)));
}
export function monthLabel(period: string) {
  const s = fmtPlainDate(period, { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function fmtTime(iso: string) {
  return new Intl.DateTimeFormat("es-CL", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(
    new Date(iso)
  );
}
export function fmtDay(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "short" }) {
  const s = new Intl.DateTimeFormat("es-CL", { timeZone: TZ, ...opts }).format(new Date(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function fmtDateTime(iso: string) {
  return `${fmtDay(iso, { day: "numeric", month: "short" })} · ${fmtTime(iso)}`;
}

export const PAY_STATUS: Record<PayStatus, { label: string; tone: Tone; desc: string }> = {
  al_dia: { label: "Al día", tone: "green", desc: "Tu mensualidad de este mes está pagada. ¡A entrenar!" },
  por_pagar: { label: "Por pagar", tone: "yellow", desc: "Tienes plazo hasta el día 5 para pagar la mensualidad." },
  en_revision: {
    label: "En revisión",
    tone: "blue",
    desc: "Recibimos tu comprobante. El profesor administrador lo revisará pronto.",
  },
  compromiso: {
    label: "Compromiso de pago",
    tone: "yellow",
    desc: "Tienes un compromiso de pago aprobado. Recuerda pagar antes de la fecha acordada.",
  },
  atrasado: {
    label: "Atrasado",
    tone: "red",
    desc: "Tu mensualidad está atrasada. Sube tu comprobante o solicita un compromiso de pago para seguir reservando.",
  },
};

export type Tone = "green" | "yellow" | "blue" | "red" | "neutral";

export function paymentAllowsBooking(st: PayStatus | null): boolean {
  if (!st) return false;
  return st === "al_dia" || st === "por_pagar" || st === "compromiso" || (st === "en_revision" && dayOfMonthCL() <= 5);
}

export function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function waLink(phone: string | null | undefined, text = "") {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 9) digits = "56" + digits;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
