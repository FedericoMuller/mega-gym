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
  membresia_vencida: boolean; // calculado en el backend
  esta_vigente: boolean; // activo y con la membresía al día
}

// RF.28: estado real de la membresía. "vencido" = marcado como activo pero con la
// fecha de vencimiento ya pasada (el profesor todavía no lo pasó a inactivo).
export type EstadoMembresia = "activo" | "vencido" | "inactivo" | "no_registrado";

export function estadoMembresia(socio: Pick<Socio, "estado" | "membresia_vencida"> | null): EstadoMembresia {
  if (!socio) return "no_registrado";
  if (socio.estado !== "activo") return "inactivo";
  return socio.membresia_vencida ? "vencido" : "activo";
}

export const ETIQUETA_MEMBRESIA: Record<EstadoMembresia, string> = {
  activo: "Activo",
  vencido: "Vencido",
  inactivo: "Inactivo",
  no_registrado: "No registrado",
};

// RF.28: visualizar el estado de socio (alumno ve el propio).
export async function obtenerMiSocio() {
  const { data } = await api.get("/socios/");
  const lista = (data.results ?? data) as Socio[];
  return lista[0] ?? null;
}

export async function descargarCertificadoSocio() {
  try {
    const { data } = await api.get("/socios/certificado/", { responseType: "blob" });
    return data as Blob;
  } catch (err: any) {
    // Con responseType "blob" el error también llega como Blob: se pasa a JSON para
    // poder leer el "motivo" (inactivo / vencido) que manda el backend.
    const cuerpo = err.response?.data;
    if (cuerpo instanceof Blob) {
      try {
        err.response.data = JSON.parse(await cuerpo.text());
      } catch {
        // no era JSON: se deja el error como vino
      }
    }
    throw err;
  }
}
