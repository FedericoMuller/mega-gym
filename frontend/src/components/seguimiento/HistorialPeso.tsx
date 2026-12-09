import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import {
  eliminarRegistroPeso,
  registrarPeso,
  type RegistroPeso,
  type Seguimiento,
} from "@/api/seguimiento";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import { formatearFecha, formatearPeso, hoyISO, mensajesDeError } from "@/utils/formato";

interface Props {
  plan: Seguimiento;
  /** Se llama después de registrar o borrar un peso, para refrescar el plan. */
  onCambio: () => void;
}

/**
 * RF.5, RF.6, RF.7: progreso del plan e historial de pesos. Lo usan el alumno
 * ("Mi seguimiento") y el profesor (pestaña "Historial" del alumno).
 */
export function HistorialPeso({ plan, onCambio }: Props) {
  const [registrando, setRegistrando] = useState(false);
  const [aBorrar, setABorrar] = useState<RegistroPeso | null>(null);

  const borrar = useMutation({
    mutationFn: (id: number) => eliminarRegistroPeso(id),
    onSuccess: () => {
      setABorrar(null);
      onCambio();
    },
  });

  return (
    <div className="space-y-4">
      <ProgresoPlan plan={plan} />

      {registrando ? (
        <FormRegistrarPeso
          plan={plan}
          onCerrar={() => setRegistrando(false)}
          onRegistrado={() => {
            setRegistrando(false);
            onCambio();
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setRegistrando(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-accent py-2 text-sm font-semibold text-black"
        >
          <Plus size={16} /> Registrar peso
        </button>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-white/70">Historial de pesos</h3>
        {plan.lineas.length === 0 ? (
          <p className="text-sm text-white/40">Sin pesos registrados.</p>
        ) : (
          <ul className="divide-y divide-white/5 rounded-lg bg-brand-bg text-sm">
            {plan.lineas.map((registro, i) => {
              const anterior = plan.lineas[i + 1]; // la lista viene del más nuevo al más viejo
              const diferencia = anterior ? registro.peso_actualizacion - anterior.peso_actualizacion : null;
              return (
                <li key={registro.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="flex-1 text-white/60">{formatearFecha(registro.fecha_actualizacion)}</span>
                  {diferencia !== null && diferencia !== 0 && (
                    <span className="text-xs text-white/40">
                      {diferencia > 0 ? "+" : "−"}
                      {formatearPeso(Math.abs(diferencia))}
                    </span>
                  )}
                  <span className="w-16 text-right font-medium">{formatearPeso(registro.peso_actualizacion)} kg</span>
                  <button
                    type="button"
                    onClick={() => setABorrar(registro)}
                    aria-label="Eliminar registro"
                    className="rounded p-1 text-white/30 hover:bg-white/10 hover:text-red-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {aBorrar && (
        <ModalConfirmacion
          titulo="Eliminar registro"
          mensaje={`Se va a eliminar el registro de ${formatearPeso(aBorrar.peso_actualizacion)} kg del ${formatearFecha(
            aBorrar.fecha_actualizacion
          )}. El peso actual se recalcula con el último registro que quede.`}
          cargando={borrar.isPending}
          error={borrar.isError ? "No se pudo eliminar el registro. Intentá de nuevo." : undefined}
          onConfirmar={() => borrar.mutate(aBorrar.id)}
          onCancelar={() => setABorrar(null)}
        />
      )}
    </div>
  );
}

/** Peso inicial / actual / objetivo, barra de avance y días restantes. */
function ProgresoPlan({ plan }: { plan: Seguimiento }) {
  const { peso_inicial: inicial, peso_actual: actual, peso_objetivo: objetivo } = plan;
  const total = objetivo - inicial; // negativo = bajar de peso, positivo = subir
  const avance = total === 0 ? 0 : (actual - inicial) * Math.sign(total); // kg hacia el objetivo
  const alcanzado = total === 0 ? actual === objetivo : avance >= Math.abs(total);
  const porcentaje = total === 0 ? (alcanzado ? 100 : 0) : Math.min(100, Math.max(0, (avance / Math.abs(total)) * 100));

  let detalle: string;
  if (alcanzado) detalle = "Objetivo alcanzado";
  else if (total === 0) detalle = `A ${formatearPeso(Math.abs(objetivo - actual))} kg del peso a mantener`;
  else if (avance < 0) detalle = `${formatearPeso(-avance)} kg en contra del objetivo`;
  else
    detalle = `${formatearPeso(avance)} de ${formatearPeso(Math.abs(total))} kg ${
      total < 0 ? "bajados" : "subidos"
    } · faltan ${formatearPeso(Math.abs(objetivo - actual))} kg`;

  return (
    <div className="rounded-lg bg-brand-bg p-3">
      <div className="mb-3 grid grid-cols-3 text-center">
        <Dato etiqueta="Inicial" valor={inicial} />
        <Dato etiqueta="Actual" valor={actual} destacado />
        <Dato etiqueta="Objetivo" valor={objetivo} />
      </div>
      <div className="mb-1.5 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-brand-accent transition-all" style={{ width: `${porcentaje}%` }} />
      </div>
      <div className="flex justify-between text-xs">
        <span className={alcanzado ? "font-semibold text-brand-accent" : "text-white/60"}>{detalle}</span>
        <span className="text-white/60">{Math.round(porcentaje)}%</span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-white/40">
        <CalendarDays size={13} /> {textoDiasRestantes(plan.fecha_objetivo)}
      </p>
    </div>
  );
}

function Dato({ etiqueta, valor, destacado = false }: { etiqueta: string; valor: number; destacado?: boolean }) {
  return (
    <div>
      <p className="text-xs text-white/40">{etiqueta}</p>
      <p className={destacado ? "text-lg font-bold text-brand-accent" : "text-lg font-semibold"}>
        {formatearPeso(valor)} <span className="text-xs font-normal text-white/40">kg</span>
      </p>
    </div>
  );
}

function textoDiasRestantes(fechaObjetivo: string) {
  const dias = Math.round((Date.parse(fechaObjetivo) - Date.parse(hoyISO())) / 86_400_000);
  if (dias > 1) return `Faltan ${dias} días para la fecha objetivo (${formatearFecha(fechaObjetivo)})`;
  if (dias === 1) return `Falta 1 día para la fecha objetivo (${formatearFecha(fechaObjetivo)})`;
  if (dias === 0) return "La fecha objetivo es hoy";
  return `La fecha objetivo fue el ${formatearFecha(fechaObjetivo)}`;
}

function FormRegistrarPeso({
  plan,
  onCerrar,
  onRegistrado,
}: {
  plan: Seguimiento;
  onCerrar: () => void;
  onRegistrado: () => void;
}) {
  const [peso, setPeso] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const registrar = useMutation({
    mutationFn: () => registrarPeso(plan.id, Number(peso), fecha),
    onSuccess: onRegistrado,
  });
  const campo = "w-full rounded-lg bg-brand-surface px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-brand-accent";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        registrar.mutate();
      }}
      className="space-y-3 rounded-lg bg-brand-bg p-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="mb-1 block text-white/50">Peso (kg)</span>
          <input
            type="number"
            step="0.1"
            min="0.1"
            required
            autoFocus
            value={peso}
            onChange={(e) => setPeso(e.target.value)}
            className={campo}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-white/50">Fecha</span>
          <input
            type="date"
            required
            min={plan.fecha_inicio}
            max={hoyISO()}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={campo}
          />
        </label>
      </div>
      {registrar.isError && (
        <ul className="space-y-1 text-sm text-red-400">
          {mensajesDeError(registrar.error, "No se pudo registrar el peso. Intentá de nuevo.").map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={registrar.isPending}
          className="flex-1 rounded-lg bg-brand-accent py-2 text-sm font-semibold text-black disabled:opacity-50"
        >
          {registrar.isPending ? "Guardando..." : "Guardar peso"}
        </button>
        <button type="button" onClick={onCerrar} className="rounded-lg px-4 py-2 text-sm text-white/60 hover:bg-white/5">
          Cancelar
        </button>
      </div>
    </form>
  );
}
