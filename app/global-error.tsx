"use client";

// Último recurso si falla el layout principal
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="es-CL">
      <body style={{ background: "#0b0d0f", color: "#ececea", fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <div style={{ maxWidth: 420, margin: "20vh auto", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 28, marginBottom: 8 }}>Algo falló</h1>
          <p style={{ color: "#8e959f" }}>Recarga la página. Si se repite, envía este detalle al administrador.</p>
          <p style={{ fontFamily: "monospace", fontSize: 12, color: "#8e959f", wordBreak: "break-all" }}>
            {error.message}
            {error.digest ? ` · ref ${error.digest}` : ""}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{ marginTop: 16, height: 44, padding: "0 20px", borderRadius: 12, border: 0, background: "#e5383b", color: "#fff", fontWeight: 600 }}
          >
            Recargar página
          </button>
        </div>
      </body>
    </html>
  );
}
