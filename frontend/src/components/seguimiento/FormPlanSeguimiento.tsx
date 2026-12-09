import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import type { DatosPlan, Seguimiento } from "@/api/seguimiento";
import { OBJETIVOS_SEGUIMIENTO, formatearPeso, hoyISO, mensajesDeError } from "@/utils/formato";

interface Props {
  plan: Seguimiento | null; // null = plan nuevo
  /** Crea o modifica el plan. El alumno y el profesor usan endpoints distintos. */
  guardar: (datos: DatosPlan) => Promise<unknown>;
  onGuardado: () => void;
  onCerrar: () => void;
}

/**
 * RF.5, RF.7, CU02: alta y edición del plan de seguimiento (la usan el alumno y el profesor).
 * Al editar, el peso actual no se modifica acá: sale del historial ("Registrar peso").
 */
export function FormPlanSeguimiento({ plan, guardar, onGuardado, onCerrar }: Props) {
  const editando = plan !== null;
  const [form, setForm] = useState({
    objetivo: plan?.objetivo ?? "perdida_peso",
    peso_actual: plan ? String(plan.peso_actual) : "",
    peso_objetivo: plan ? String(plan.peso_objetivo) : "",
    fecha_inicio: plan?.fecha_inicio ?? hoyISO(),
    fecha_objetivo: plan?.fecha_objetivo ?? "",
  });

  const mutacion = useMutation({
    mutationFn: () =>
      guardar({
        objetivo: form.objetivo,
        peso_objetivo: Number(form.peso_objetivo),
        fecha_inicio: form.fecha_inicio,
        fecha_objetivo: form.fecha_objetivo,
        ...(editando ? {} : { peso_actual: Number(form.peso_actual) }),
      }),
    onSuccess: onGuardado,
  });

  const campo =
    "w-full rounded-lg bg-brand-bg px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-brand-accent disabled:text-white/40";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutacion.mutate();
        }}
        className="w-full max-w-sm space-y-3 rounded-xl bg-brand-surface p-5"
      >
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-bold">
            {editando ? "Editar plan de seguimiento" : "Nuevo plan de seguimiento"}
          </h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-white/50 hover:text-white">
            <X size={18} />
          </button>
        </header>

        <label className="block text-sm">
          <span className="mb-1 block text-white/50">Objetivo</span>
          <select
            value={form.objetivo}
            onChange={(e) => setForm({ ...form, objetivo: e.target.value })}
            className={campo}
          >
            {OBJETIVOS_SEGUIMIENTO.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="mb-1 block text-white/50">Peso actual (kg)</span>
            {editando ? (
              <input value={formatearPeso(plan.peso_actual)} disabled className={campo} />
            ) : (
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={form.peso_actual}
                onChange={(e) => setForm({ ...form, peso_actual: e.target.value })}
                className={campo}
              />
            )}
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-white/50">Peso objetivo (kg)</span>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={form.peso_objetivo}
              onChange={(e) => setForm({ ...form, peso_objetivo: e.target.value })}
              className={campo}
            />
          </label>
        </div>
        {editando && (
          <p className="-mt-1 text-xs text-white/40">
            El peso actual se actualiza con “Registrar peso” en el historial.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="mb-1 block text-white/50">Fecha de inicio</span>
            <input
              type="date"
              required
              value={form.fecha_inicio}
              onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })}
              className={campo}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-white/50">Fecha objetivo</span>
            <input
              type="date"
              required
              min={form.fecha_inicio}
              value={form.fecha_objetivo}
              onChange={(e) => setForm({ ...form, fecha_objetivo: e.target.value })}
              className={campo}
            />
          </label>
        </div>

        {mutacion.isError && (
          <ul className="space-y-1 text-sm text-red-400">
            {mensajesDeError(mutacion.error, "No se pudo guardar el plan. Revisá los datos e intentá de nuevo.").map(
              (m) => (
                <li key={m}>{m}</li>
              )
            )}
          </ul>
        )}

        <div className="flex gap-3 pt-1">
          <button
            type="submit"
            disabled={mutacion.isPending}
            className="flex-1 rounded-lg bg-brand-accent py-2.5 text-sm font-semibold text-black disabled:opacity-50"
          >
            {mutacion.isPending ? "Guardando..." : editando ? "Guardar cambios" : "Guardar plan"}
          </button>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-lg px-4 py-2.5 text-sm text-white/60 hover:bg-white/5"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
