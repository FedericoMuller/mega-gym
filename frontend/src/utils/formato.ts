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

/**
 * Fecha de hoy en formato AAAA-MM-DD según la hora LOCAL. Ojo: toISOString() usa UTC,
 * así que en Argentina después de las 21 h devuelve el día siguiente.
 */
export function hoyISO() {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** 87.5 -> "87,5" (máximo un decimal, con coma). */
export function formatearPeso(kg: number) {
  return kg.toLocaleString("es-AR", { maximumFractionDigits: 1 });
}

/** Junta los mensajes de validación que manda DRF (por campo o generales). */
export function mensajesDeError(err: any, porDefecto: string): string[] {
  const salida: string[] = [];
  const recorrer = (v: any) => {
    if (typeof v === "string") salida.push(v);
    else if (Array.isArray(v)) v.forEach(recorrer);
    else if (v && typeof v === "object") Object.values(v).forEach(recorrer);
  };
  recorrer(err?.response?.data);
  return salida.length ? salida : [porDefecto];
}
