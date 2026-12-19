import "server-only";

/** Envía un aviso por correo a los administradores (si Resend está configurado). */
export async function notifyAdmins(subject: string, lines: string[]) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ADMIN_NOTIFY_EMAIL;
  if (!key || !to) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const html = `
    <div style="font-family:Arial,sans-serif;background:#0b0d0f;color:#ececec;padding:24px;border-radius:12px">
      <h2 style="margin:0 0 12px;letter-spacing:1px">HALTEROFILIA ACONCAGUA</h2>
      ${lines.map((l) => `<p style="margin:6px 0">${l}</p>`).join("")}
      ${site ? `<p style="margin-top:18px"><a href="${site}/admin" style="background:#e5383b;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Abrir panel</a></p>` : ""}
    </div>`;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || "Halterofilia Aconcagua <onboarding@resend.dev>",
        to: to.split(",").map((s) => s.trim()),
        subject,
        html,
      }),
    });
  } catch {
    // el aviso por correo nunca debe romper la acción principal
  }
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
