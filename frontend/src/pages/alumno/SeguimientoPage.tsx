import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Target } from "lucide-react";
import {
  crearSeguimiento,
  listarSeguimiento,
  modificarSeguimiento,
  type Seguimiento,
} from "@/api/seguimiento";
import { crearComentario, listarComentarios, modificarComentario, type Comentario } from "@/api/comentarios";
import { FormPlanSeguimiento } from "@/components/seguimiento/FormPlanSeguimiento";
import { HistorialPeso } from "@/components/seguimiento/HistorialPeso";
import { OBJETIVOS_SEGUIMIENTO, formatearFecha } from "@/utils/formato";

/**
 * RF.5, RF.6: "Mi seguimiento" del alumno. Muestra el plan vigente (el más reciente),
 * su progreso y el historial de pesos; el plan se crea o edita en un formulario
 * precargado con los datos guardados.
 */
export function SeguimientoPage() {
  const queryClient = useQueryClient();
  const { data: planes, isLoading } = useQuery({
    queryKey: ["seguimiento"],
    queryFn: listarSeguimiento,
  });
  // null = cerrado; { plan: null } = alta; { plan } = edición
  const [formulario, setFormulario] = useState<{ plan: Seguimiento | null } | null>(null);
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["seguimiento"] });

  const plan = planes?.[0]; // el backend los ordena del más reciente al más viejo

  if (isLoading) return <p className="text-white/60">Cargando...</p>;

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Mi seguimiento</h1>

      {plan ? (
        <section className="rounded-xl bg-brand-surface p-4">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-accent/15 text-brand-accent">
                <Target size={20} />
              </div>
              <div>
                <p className="font-semibold">
                  {OBJETIVOS_SEGUIMIENTO.find((o) => o.value === plan.objetivo)?.label ?? plan.objetivo}
                </p>
                <p className="text-xs text-white/50">
                  Del {formatearFecha(plan.fecha_inicio)} al {formatearFecha(plan.fecha_objetivo)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFormulario({ plan })}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-white/70 ring-1 ring-white/15 hover:bg-white/5"
            >
              <Pencil size={14} /> Editar plan
            </button>
          </div>
          <HistorialPeso plan={plan} onCambio={refrescar} />
        </section>
      ) : (
        <section className="rounded-xl bg-brand-surface p-5 text-center">
          <p className="mb-4 text-white/70">No hay plan de seguimiento asociado a este usuario.</p>
          <button
            type="button"
            onClick={() => setFormulario({ plan: null })}
            className="rounded-lg bg-brand-accent px-5 py-2.5 font-semibold text-black"
          >
            Nuevo plan de seguimiento
          </button>
        </section>
      )}

      {formulario && (
        <FormPlanSeguimiento
          plan={formulario.plan}
          guardar={(datos) =>
            formulario.plan ? modificarSeguimiento(formulario.plan.id, datos) : crearSeguimiento(datos)
          }
          onGuardado={() => {
            refrescar();
            setFormulario(null);
          }}
          onCerrar={() => setFormulario(null)}
        />
      )}

      <PanelComentarios />
    </div>
  );
}

function PanelComentarios() {
  const queryClient = useQueryClient();
  const { data: comentarios, isLoading } = useQuery({
    queryKey: ["mis-comentarios"],
    queryFn: () => listarComentarios(),
  });
  const [texto, setTexto] = useState("");

  const guardar = useMutation({
    mutationFn: () => crearComentario(texto.trim()),
    onSuccess: () => {
      setTexto("");
      queryClient.invalidateQueries({ queryKey: ["mis-comentarios"] });
    },
  });

  return (
    <div className="mt-8">
      <h2 className="mb-3 text-lg font-bold">Comentarios</h2>
      <p className="mb-3 text-sm text-white/50">
        Dejale una nota a tu profesor sobre cómo vas con tu entrenamiento.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim()) guardar.mutate();
        }}
        className="mb-4 flex gap-2"
      >
        <input
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribí un comentario..."
          required
          className="flex-1 rounded-lg bg-brand-surface px-4 py-2.5 text-sm placeholder-white/40 outline-none ring-1 ring-white/10 focus:ring-brand-accent"
        />
        <button
          type="submit"
          disabled={guardar.isPending}
          className="rounded-lg bg-brand-accent px-4 py-2.5 text-sm font-semibold text-black disabled:opacity-50"
        >
          Enviar
        </button>
      </form>

      {isLoading ? (
        <p className="text-sm text-white/50">Cargando...</p>
      ) : !comentarios?.length ? (
        <p className="text-sm text-white/40">Todavía no dejaste ningún comentario.</p>
      ) : (
        <ul className="space-y-2">
          {comentarios.map((c) => (
            <ItemComentario key={c.id} comentario={c} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemComentario({ comentario }: { comentario: Comentario }) {
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(comentario.comentario);

  const guardar = useMutation({
    mutationFn: () => modificarComentario(comentario.id, texto.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mis-comentarios"] });
      setEditando(false);
    },
  });

  if (editando) {
    return (
      <li className="rounded-lg bg-brand-surface p-3 text-sm">
        <p className="mb-1 text-white/50">{formatearFecha(comentario.fecha)}</p>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={2}
          autoFocus
          className="mb-2 w-full resize-none rounded-lg bg-brand-bg px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-brand-accent"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => texto.trim() && guardar.mutate()}
            disabled={guardar.isPending}
            className="rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"
          >
            {guardar.isPending ? "Guardando..." : "Guardar"}
          </button>
          <button
            type="button"
            onClick={() => {
              setTexto(comentario.comentario);
              setEditando(false);
            }}
            className="rounded-lg px-3 py-1.5 text-xs text-white/60 hover:bg-white/5"
          >
            Cancelar
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="group flex items-start justify-between gap-2 rounded-lg bg-brand-surface p-3 text-sm">
      <div className="min-w-0">
        <p className="mb-1 text-white/50">{formatearFecha(comentario.fecha)}</p>
        <p>{comentario.comentario}</p>
      </div>
      <button
        type="button"
        onClick={() => setEditando(true)}
        aria-label="Editar comentario"
        className="shrink-0 rounded p-1 text-white/40 opacity-0 transition-opacity hover:bg-white/10 hover:text-white group-hover:opacity-100"
      >
        <Pencil size={14} />
      </button>
    </li>
  );
}
