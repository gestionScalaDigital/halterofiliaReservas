import type { SupabaseClient } from "@supabase/supabase-js";

export type TransferInfo = {
  holder: string;
  rut: string;
  bank: string;
  account_type: string;
  account_number: string;
  email: string;
};

export const TRANSFER_FIELDS: [keyof TransferInfo, string][] = [
  ["holder", "Titular"],
  ["rut", "RUT"],
  ["bank", "Banco"],
  ["account_type", "Tipo de cuenta"],
  ["account_number", "N° de cuenta"],
  ["email", "Correo"],
];

/** Datos de transferencia guardados por el administrador (o null si aún no se configuran). */
export async function getTransfer(supabase: SupabaseClient): Promise<TransferInfo | null> {
  const { data } = await supabase.from("settings").select("value").eq("key", "transfer").maybeSingle();
  return (data?.value as TransferInfo | undefined) ?? null;
}
