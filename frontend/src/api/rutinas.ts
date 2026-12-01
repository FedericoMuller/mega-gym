import { api } from "./client";

export interface Ejercicio {
  id: number;
  nombre_ejercicio: string;
  url_ejercicio: string | null;
  imagen: string | null;
  categoria: string;
  tipo: string;
  accesorios: { id: number; descripcion: string }[];
  maquinas: { id: number; nombre_maquina: string }[];
}

// Un ejercicio de la rutina para un día de la semana, con sus series y repeticiones.
export interface RutinaItem {
  id: number;
  dia: string;
  orden: number;
  series: number;
  repeticiones: string;
  peso: string;
  ejercicio: Ejercicio;
  completados: string[]; // fechas (ISO) en las que el alumno lo marcó como realizado
}

export interface EntradaCronograma {
  id: number;
  dia: string;
  enfoque: string;
}

export interface Rutina {
  id: number;
  usuario: number;
  nombre: string;
  fecha_inicio: string;
  objetivo: string;
  nivel: string;
  estado: string;
  items: RutinaItem[];
  tipo_rutina: { id: number; nombre: string } | null;
  cronograma: EntradaCronograma[];
}

// RF.13: visualizar rutina (filtrado por usuario en el backend según el rol)
export async function listarRutinas() {
  const { data } = await api.get("/rutinas/");
  return (data.results ?? data) as Rutina[];
}

export async function obtenerRutina(id: number) {
  const { data } = await api.get(`/rutinas/${id}/`);
  return data as Rutina;
}

// RF.13: el alumno marca/desmarca un ejercicio como realizado en una fecha puntual.
export async function alternarCompletado(itemId: number, fecha: string) {
  const { data } = await api.post(`/rutinas/items/${itemId}/toggle/`, { fecha });
  return data as { completado: boolean };
}
