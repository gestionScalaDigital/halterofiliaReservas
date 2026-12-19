export type Role = "admin" | "profesor" | "alumno_clases" | "alumno_fundador";
export type PayStatus = "al_dia" | "por_pagar" | "en_revision" | "compromiso" | "atrasado";

export interface Plan {
  id: number;
  code: string;
  name: string;
  kind: "clases" | "fundador";
  days_per_week: number | null;
  classes_per_month: number | null;
  includes_saturday: boolean;
  price: number;
  active: boolean;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role | null;
  requested_role: Role | null;
  status: "pendiente" | "activo" | "bloqueado";
  plan_id: number | null;
  shift: "AM" | "PM" | null;
  booking_enabled: boolean;
  notes: string | null;
  created_at: string;
  plan?: Plan | null;
}

export interface SessionRow {
  id: string;
  starts_at: string;
  duration_min: number;
  shift: "AM" | "PM";
  title: string;
  capacity: number;
  status: "abierta" | "cancelada" | "dictada";
  teacher_name: string | null;
  booked: number;
  my_booking_id: string | null;
  my_booking_status: string | null;
}

export interface Payment {
  id: string;
  student_id: string;
  period: string;
  amount: number;
  method: string;
  receipt_path: string | null;
  status: "pendiente" | "aprobado" | "rechazado";
  student_note: string | null;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface Commitment {
  id: string;
  student_id: string;
  period: string;
  promised_date: string;
  message: string | null;
  status: "pendiente" | "aprobada" | "rechazada";
  admin_note: string | null;
  created_at: string;
}

export type ActionResult = { ok: boolean; message: string } | null;

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Profesor administrador",
  profesor: "Profesor",
  alumno_clases: "Alumno de clases",
  alumno_fundador: "Alumno fundador",
};
