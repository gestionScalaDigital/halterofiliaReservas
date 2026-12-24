"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  House,
  CalendarCheck,
  Wallet,
  User,
  Users,
  ClipboardList,
  ChartColumn,
  Tags,
  CalendarPlus,
  LayoutDashboard,
  LogOut,
  Ellipsis,
  X,
  FileText,
} from "lucide-react";
import { cn } from "./ui";

const ICONS = { FileText, House, CalendarCheck, Wallet, User, Users, ClipboardList, ChartColumn, Tags, CalendarPlus, LayoutDashboard };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

export function AppShell({
  items,
  name,
  roleLabel,
  logoutAction,
  children,
}: {
  items: NavItem[];
  name: string;
  roleLabel: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const active = (href: string) =>
    path === href || (href !== "/admin" && href !== "/alumno" && href !== "/profesor" && path.startsWith(href + "/"));
  const mobileMain = items.length > 5 ? items.slice(0, 4) : items;
  const mobileMore = items.length > 5 ? items.slice(4) : [];

  const Badge = ({ n }: { n?: number }) =>
    n ? (
      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-plate-red px-1 text-[11px] font-bold text-white">
        {n > 99 ? "99+" : n}
      </span>
    ) : null;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Barra lateral escritorio */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-coal/70 px-4 py-6 backdrop-blur lg:flex">
        <Link href="/" className="mb-8 px-2">
          <Image src="/logo.png" alt="Halterofilia Aconcagua" style={{ mixBlendMode: "lighten" }} width={1180} height={480} className="w-full" priority />
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {items.map((it) => {
            const Icon = ICONS[it.icon];
            const on = active(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition",
                  on ? "bg-white/[.06] text-chalk" : "text-mute hover:bg-white/[.03] hover:text-chalk"
                )}
              >
                {on && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-plate-red" />}
                <Icon className="size-5" strokeWidth={2.2} />
                <span className="flex-1">{it.label}</span>
                <Badge n={it.badge} />
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 rounded-xl border border-line bg-steel/60 p-3">
          <p className="truncate font-semibold text-chalk">{name}</p>
          <p className="text-xs text-mute">{roleLabel}</p>
          <form action={logoutAction} className="mt-3">
            <button className="flex items-center gap-2 text-sm text-mute hover:text-plate-red">
              <LogOut className="size-4" /> Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      {/* Encabezado móvil */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-ink/85 px-4 pb-2 pt-[max(.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
        <Link href="/">
          <Image src="/logo.png" alt="Halterofilia Aconcagua" style={{ mixBlendMode: "lighten" }} width={1180} height={480} className="h-11 w-auto" priority />
        </Link>
        <p className="max-w-[45%] truncate text-right text-xs text-mute">
          <span className="block font-semibold text-chalk">{name.split(" ")[0]}</span>
          {roleLabel}
        </p>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>

      {/* Barra inferior móvil */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-coal/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg">
          {mobileMain.map((it) => {
            const Icon = ICONS[it.icon];
            const on = active(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                className={cn("relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold", on ? "text-chalk" : "text-mute")}
              >
                {on && <span className="absolute top-0 h-0.5 w-10 rounded-full bg-plate-red" />}
                <span className="relative">
                  <Icon className="size-6" strokeWidth={on ? 2.4 : 2} />
                  {!!it.badge && <span className="absolute -right-2 -top-1 size-2.5 rounded-full bg-plate-red ring-2 ring-coal" />}
                </span>
                {it.label}
              </Link>
            );
          })}
          {mobileMore.length > 0 && (
            <button onClick={() => setMore(true)} className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold text-mute">
              <Ellipsis className="size-6" /> Más
            </button>
          )}
        </div>
      </nav>

      {more && (
        <div className="fixed inset-0 z-50 bg-black/60 lg:hidden" onClick={() => setMore(false)}>
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-line bg-steel p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="font-display text-2xl">Más opciones</p>
              <button onClick={() => setMore(false)} aria-label="Cerrar" className="p-2 text-mute">
                <X className="size-5" />
              </button>
            </div>
            {mobileMore.map((it) => {
              const Icon = ICONS[it.icon];
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  onClick={() => setMore(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-3 font-semibold text-chalk hover:bg-white/5"
                >
                  <Icon className="size-5 text-mute" /> <span className="flex-1">{it.label}</span> <Badge n={it.badge} />
                </Link>
              );
            })}
            <form action={logoutAction}>
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 font-semibold text-plate-red hover:bg-white/5">
                <LogOut className="size-5" /> Cerrar sesión
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
