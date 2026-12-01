export function formatearFecha(fecha: string | null) {
  if (!fecha) return "-";
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}

export const NIVEL_LABEL: Record<string, string> = {
  adaptativo: "Adaptativo",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};

export const OBJETIVOS_SEGUIMIENTO = [
  { value: "perdida_peso", label: "Pérdida de peso" },
  { value: "incremento_muscular", label: "Incremento muscular" },
  { value: "recomposicion_corporal", label: "Recomposición corporal" },
  { value: "mantenimiento", label: "Mantenimiento" },
];
