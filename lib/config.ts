// Configuración editable del centro
export const GYM = {
  name: "Halterofilia Aconcagua",
  whatsapp: "", // ej: "56912345678" para botón de contacto
  dueDay: 5, // pagar hasta el día 5 de cada mes (mantener igual que due_day() en SQL)
  cancelHours: 2, // horas mínimas para cancelar (igual que cancel_booking en SQL)
  // Datos para transferencia que verán los alumnos
  transfer: [
    ["Titular", "Halterofilia Aconcagua"],
    ["RUT", "XX.XXX.XXX-X"],
    ["Banco", "Banco ..."],
    ["Tipo de cuenta", "Cuenta Corriente"],
    ["N° de cuenta", "000000000"],
    ["Correo", "pagos@halterofiliaaconcagua.cl"],
  ] as [string, string][],
};
