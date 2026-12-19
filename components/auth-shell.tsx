import Image from "next/image";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="knurl pointer-events-none absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute -bottom-40 -left-40 size-[34rem] rounded-full bg-wine/25 blur-3xl" />
        <p className="relative font-display text-xl tracking-[0.3em] text-mute">CENTRO DE ENTRENAMIENTO</p>
        <div className="relative">
          <Image src="/logo.png" alt="Halterofilia Aconcagua" style={{ mixBlendMode: "lighten" }} width={1180} height={480} priority className="w-full max-w-xl" />
          <p className="mt-10 max-w-md text-lg text-mute">
            Arranque. Envión. Constancia. Reserva tus clases, sube tus pagos y entrena sin depender del WhatsApp.
          </p>
        </div>
        <div className="relative flex gap-2">
          {["bg-plate-red", "bg-plate-blue", "bg-plate-yellow", "bg-plate-green"].map((c) => (
            <span key={c} className={`h-2 w-14 rounded-full ${c}`} />
          ))}
        </div>
      </aside>

      <section className="flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <Image src="/logo.png" alt="Halterofilia Aconcagua" style={{ mixBlendMode: "lighten" }} width={1180} height={480} priority className="mb-8 w-64 lg:hidden" />
        <div className="w-full max-w-md">
          <h1 className="title-distressed text-5xl text-chalk">{title}</h1>
          {subtitle && <p className="mt-2 text-mute">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}
