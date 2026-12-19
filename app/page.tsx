import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";

export default async function Home() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login");
  if (!profile || profile.status !== "activo") redirect("/pendiente");
  redirect(homeFor(profile.role));
}
