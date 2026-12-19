import Link from "next/link";
import type { Tone } from "@/lib/format";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export const TONE: Record<Tone, { bg: string; text: string; ring: string; dot: string }> = {
  green: { bg: "bg-plate-green/12", text: "text-plate-green", ring: "ring-plate-green/30", dot: "bg-plate-green" },
  yellow: { bg: "bg-plate-yellow/12", text: "text-plate-yellow", ring: "ring-plate-yellow/30", dot: "bg-plate-yellow" },
  blue: { bg: "bg-plate-blue/15", text: "text-[#6f9cf0]", ring: "ring-plate-blue/35", dot: "bg-plate-blue" },
  red: { bg: "bg-plate-red/12", text: "text-plate-red", ring: "ring-plate-red/35", dot: "bg-plate-red" },
  neutral: { bg: "bg-white/5", text: "text-mute", ring: "ring-white/10", dot: "bg-mute" },
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        t.bg,
        t.text,
        t.ring
      )}
    >
      <span className={cn("size-1.5 rounded-full", t.dot)} />
      {children}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-line bg-steel/80 p-5", className)}>{children}</section>;
}

export function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-display text-2xl tracking-wide text-chalk">{children}</h2>
      {action}
    </div>
  );
}

export function PageHeader({ title, kicker, action }: { title: string; kicker?: string; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {kicker && <p className="marker mb-1 text-lg">{kicker}</p>}
        <h1 className="title-distressed text-5xl text-chalk sm:text-6xl">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-chalk/90">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}
    </label>
  );
}

const BTN = {
  primary: "bg-plate-red text-white hover:bg-[#f04a4d] shadow-[0_6px_20px_-8px_rgb(229_56_59/.7)]",
  secondary: "bg-iron text-chalk hover:bg-line border border-line",
  ghost: "text-mute hover:text-chalk hover:bg-white/5",
  success: "bg-plate-green text-white hover:bg-[#2bc458]",
  danger: "bg-transparent text-plate-red border border-plate-red/40 hover:bg-plate-red/10",
};
export type BtnVariant = keyof typeof BTN;
export function btn(variant: BtnVariant = "primary", size: "sm" | "md" = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50",
    size === "md" ? "h-11 px-5 text-[15px]" : "h-9 px-3.5 text-sm",
    BTN[variant]
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  children,
  className,
}: {
  href: string;
  variant?: BtnVariant;
  size?: "sm" | "md";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn(btn(variant, size), className)}>
      {children}
    </Link>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-mute">{children}</div>
  );
}

export function Stat({ label, value, tone = "neutral", href }: { label: string; value: React.ReactNode; tone?: Tone; href?: string }) {
  const inner = (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-steel/80 p-4 transition hover:border-white/20">
      <span className={cn("absolute inset-y-0 left-0 w-1.5", TONE[tone].dot)} />
      <p className="text-xs font-semibold uppercase tracking-wider text-mute">{label}</p>
      <p className="mt-1 font-display text-4xl leading-none text-chalk">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export function Avatar({ name, tone = "neutral" }: { name: string; tone?: Tone }) {
  const letters =
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full font-display text-lg ring-2",
        TONE[tone].bg,
        TONE[tone].text,
        TONE[tone].ring
      )}
    >
      {letters}
    </span>
  );
}
