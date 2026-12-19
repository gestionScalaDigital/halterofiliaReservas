import { cn } from "./ui";

const PLATES = ["bg-plate-red", "bg-plate-blue", "bg-plate-yellow", "bg-plate-green"];

/**
 * Barra olímpica que se "carga" con discos: cada disco = una clase usada.
 * Los discos se reparten en ambos lados como en una carga real.
 */
export function Barbell({ used, total, label }: { used: number; total: number; label?: string }) {
  const perSide = Math.ceil(total / 2);
  const side = (offset: number, mirror: boolean) => {
    const plates = Array.from({ length: perSide }, (_, i) => {
      const idx = i * 2 + offset; // pares a la izquierda, impares a la derecha
      const filled = idx < used && idx < total;
      const exists = idx < total;
      return (
        <span
          key={i}
          style={{ animationDelay: `${idx * 60}ms` }}
          className={cn(
            "block w-2.5 rounded-[3px] sm:w-3",
            !exists && "invisible",
            filled
              ? cn(PLATES[Math.floor(idx / 2) % PLATES.length], "plate-in h-14 shadow-[inset_0_-6px_0_rgb(0_0_0/.25)] sm:h-16")
              : "h-14 border border-dashed border-white/15 sm:h-16"
          )}
        />
      );
    });
    return <div className={cn("flex items-center gap-[3px]", mirror && "flex-row-reverse")}>{plates}</div>;
  };

  return (
    <div aria-label={`${used} de ${total} clases usadas`} role="img">
      <div className="flex items-center justify-center">
        <span className="h-2 w-5 rounded-l bg-gradient-to-b from-zinc-300 to-zinc-500" />
        <span className="h-5 w-1.5 bg-zinc-400" />
        {side(0, true)}
        <span className="h-5 w-1.5 bg-zinc-400" />
        <span className="knurl h-2 min-w-10 flex-1 bg-gradient-to-b from-zinc-300 to-zinc-500 sm:min-w-20" />
        <span className="h-5 w-1.5 bg-zinc-400" />
        {side(1, false)}
        <span className="h-5 w-1.5 bg-zinc-400" />
        <span className="h-2 w-5 rounded-r bg-gradient-to-b from-zinc-300 to-zinc-500" />
      </div>
      {label && (
        <p className="mt-3 text-center text-sm text-mute">
          <span className="font-display text-2xl text-chalk">{used}</span>
          <span className="font-display text-xl text-mute">/{total}</span> {label}
        </p>
      )}
    </div>
  );
}
