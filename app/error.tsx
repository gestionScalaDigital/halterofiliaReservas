"use client";

import { useEffect } from "react";

// Pantalla amigable cuando algo falla dentro de la app
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const stale = /server action|failed to fetch|loading chunk|chunkloaderror/i.test(error.message);

  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="marker mb-2 text-xl">¡Ups!</p>
      <h1 className="title-distressed text-5xl text-chalk">Algo falló</h1>
      <p className="mt-3 text-mute">
        {stale
          ? "La app se actualizó mientras la tenías abierta. Recarga la página para continuar."
          : "Ocurrió un error inesperado. Recarga la página; si se repite, envía este detalle al administrador."}
      </p>
      <p className="mt-4 w-full break-all rounded-lg bg-white/5 px-3 py-2 text-left font-mono text-xs text-mute">
        {error.message || "Sin detalle"}
        {error.digest ? ` · ref ${error.digest}` : ""}
      </p>
      <div className="mt-6 flex gap-3">
        <button
          onClick={() => window.location.reload()}
          className="h-11 rounded-xl bg-plate-red px-5 font-semibold text-white hover:bg-[#f04a4d]"
        >
          Recargar página
        </button>
        <button onClick={reset} className="h-11 rounded-xl border border-line bg-iron px-5 font-semibold text-chalk">
          Reintentar
        </button>
      </div>
    </div>
  );
}
