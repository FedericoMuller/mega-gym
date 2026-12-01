import { api } from "./client";

export interface Socio {
  id: number;
  usuario: number;
  nombre: string;
  apellido: string;
  dni: string;
  fecha_inicio: string;
  fecha_vencimiento: string;
  estado: string;
  descuento: number | null;
}

// RF.28: visualizar el estado de socio (alumno ve el propio).
export async function obtenerMiSocio() {
  const { data } = await api.get("/socios/");
  const lista = (data.results ?? data) as Socio[];
  return lista[0] ?? null;
}

export async function descargarCertificadoSocio() {
  const { data } = await api.get("/socios/certificado/", { responseType: "blob" });
  return data as Blob;
}
