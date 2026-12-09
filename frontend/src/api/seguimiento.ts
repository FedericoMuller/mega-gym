import { api } from "./client";

/** Un registro de peso (pesaje) del historial del plan. */
export interface RegistroPeso {
  id: number;
  seguimiento: number;
  fecha_actualizacion: string;
  peso_actualizacion: number;
}

export interface Seguimiento {
  id: number;
  usuario: number;
  objetivo: string;
  fecha_inicio: string;
  fecha_objetivo: string;
  peso_inicial: number; // primer registro del historial (solo lectura)
  peso_actual: number; // último registro del historial
  peso_objetivo: number;
  lineas: RegistroPeso[]; // del más nuevo al más viejo
}

/** Datos que se cargan en el formulario del plan. */
export type DatosPlan = Pick<
  Seguimiento,
  "objetivo" | "fecha_inicio" | "fecha_objetivo" | "peso_objetivo"
> & { peso_actual?: number };

export async function listarSeguimiento() {
  const { data } = await api.get("/seguimiento/");
  return (data.results ?? data) as Seguimiento[];
}

export async function crearSeguimiento(payload: DatosPlan) {
  const { data } = await api.post("/seguimiento/", payload);
  return data as Seguimiento;
}

export async function modificarSeguimiento(id: number, payload: Partial<DatosPlan>) {
  const { data } = await api.patch(`/seguimiento/${id}/`, payload);
  return data as Seguimiento;
}

// --- Historial de peso (RF.5, RF.6, RF.7). Lo usan el alumno y el profesor. ---

export async function registrarPeso(seguimientoId: number, peso: number, fecha: string) {
  const { data } = await api.post("/seguimiento/lineas/", {
    seguimiento: seguimientoId,
    peso_actualizacion: peso,
    fecha_actualizacion: fecha,
  });
  return data as RegistroPeso;
}

export async function eliminarRegistroPeso(id: number) {
  await api.delete(`/seguimiento/lineas/${id}/`);
}
