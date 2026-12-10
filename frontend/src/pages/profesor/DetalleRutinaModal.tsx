import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Pencil, PlayCircle, Trash2, X } from "lucide-react";
import { crearCronograma, eliminarCronograma, listarCronograma, modificarCronograma } from "@/api/admin";
import { ModalConfirmacion } from "@/components/ui/ModalConfirmacion";
import {
  CATEGORIAS,
  COLOR_CATEGORIA,
  COLOR_SIN_CATEGORIA,
  TIPOS,
  etiqueta,
} from "@/components/ejercicios/catalogo";
import { Miniatura } from "@/components/ejercicios/piezas";
import { ModalVideo } from "@/components/ui/ModalVideo";
import { DIAS, agruparPorDia } from "@/utils/dias";
import { NIVEL_LABEL, formatearFecha, mensajesDeError } from "@/utils/formato";

interface Props {
  rutina: any;
  alumnoNombre: string;
  onCerrar: () => void;
  onEditar: () => void;
}

export function DetalleRutinaModal({ rutina, alumnoNombre, onCerrar, onEditar }: Props) {
  const grupos = agruparPorDia(rutina.items ?? []);
  const [codigoDia, setCodigoDia] = useState<string>(grupos[0]?.codigo ?? "");
  const grupo = grupos.find((g) => g.codigo === codigoDia) ?? grupos[0];
  const [video, setVideo] = useState<{ url: string; titulo: string } | null>(null);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [onCerrar]);

  const seriesDelDia = grupo ? grupo.items.reduce((total: number, i: any) => total + i.series, 0) : 0;
  const totalEjercicios = rutina.items?.length ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ejercicios de la rutina"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-brand-bg"
      >
        <header className="flex items-start gap-3 border-b border-white/10 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-accent/60 text-brand-accent">
            <Dumbbell size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Ejercicios de la rutina</h2>
            <p className="truncate text-sm text-white/50">
              {rutina.nombre || "Rutina"} · {alumnoNombre}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
          >
            <X size={20} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="mb-4 rounded-xl border border-white/10 bg-brand-surface p-3 text-sm">
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-white/70">
              {rutina.tipo_rutina && (
                <span>
                  <span className="text-white/40">Tipo:</span> {rutina.tipo_rutina.nombre}
                </span>
              )}
              <span>
                <span className="text-white/40">Nivel:</span> {NIVEL_LABEL[rutina.nivel] ?? rutina.nivel}
              </span>
              <span>
                <span className="text-white/40">Inicio:</span> {formatearFecha(rutina.fecha_inicio)}
              </span>
              <span>
                <span className="text-white/40">Estado:</span>{" "}
                <span className={rutina.estado === "activa" ? "text-brand-accent" : "text-white/50"}>
                  {rutina.estado === "activa" ? "Activa" : "Inactiva"}
                </span>
              </span>
            </div>
            {rutina.objetivo && <p className="mt-1.5 text-white/50">{rutina.objetivo}</p>}
          </div>

          {!grupo ? (
            <p className="rounded-xl bg-brand-surface p-6 text-center text-sm text-white/50">
              Esta rutina todavía no tiene ejercicios cargados.
            </p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {grupos.map((g) => (
                    <button
                      key={g.codigo}
                      type="button"
                      aria-pressed={g.codigo === grupo.codigo}
                      onClick={() => setCodigoDia(g.codigo)}
                      className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                        g.codigo === grupo.codigo
                          ? "bg-brand-accent font-semibold text-black"
                          : "bg-brand-surface text-white/70 ring-1 ring-white/10 hover:ring-white/30"
                      }`}
                    >
                      {g.largo} <span className="opacity-60">· {g.items.length}</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-white/50">
                  {grupo.items.length} ejercicio{grupo.items.length === 1 ? "" : "s"} ·{" "}
                  <span className="text-sky-300">
                    {seriesDelDia} serie{seriesDelDia === 1 ? "" : "s"} totales
                  </span>
                </p>
              </div>

              <ul className="space-y-3">
                {grupo.items.map((item: any) => {
                  const e = item.ejercicio;
                  const color = COLOR_CATEGORIA[e.categoria] ?? COLOR_SIN_CATEGORIA;
                  const categoria = etiqueta(CATEGORIAS, e.categoria);
                  const tipo = etiqueta(TIPOS, e.tipo);
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-brand-surface p-3"
                    >
                      <Miniatura imagen={e.imagen} className="h-[72px] w-24" />

                      <div className="min-w-[160px] flex-1">
                        <p className="font-semibold">{e.nombre_ejercicio}</p>
                        {(categoria || tipo) && (
                          <p className="text-xs text-white/50">{[categoria, tipo].filter(Boolean).join(" • ")}</p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {categoria && (
                            <span className={`flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium ${color.chip}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${color.punto}`} />
                              {categoria}
                            </span>
                          )}
                          {(e.accesorios ?? []).map((a: any) => (
                            <span
                              key={a.id}
                              className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/70"
                            >
                              {a.descripcion}
                            </span>
                          ))}
                          {(e.maquinas ?? []).map((m: any) => (
                            <span
                              key={`maquina-${m.id}`}
                              className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/70"
                            >
                              {m.nombre_maquina}
                            </span>
                          ))}
                          {e.url_ejercicio && (
                            <button
                              type="button"
                              onClick={() => setVideo({ url: e.url_ejercicio, titulo: e.nombre_ejercicio })}
                              className="ml-1 flex items-center gap-1 text-[11px] text-white/50 hover:text-brand-accent"
                            >
                              Ver técnica <PlayCircle size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <ValorFijo titulo="Series" valor={String(item.series)} />
                        <ValorFijo titulo="Repeticiones" valor={item.repeticiones.replace("-", " - ")} ancho="min-w-[92px]" />
                        {item.peso && <ValorFijo titulo="Peso" valor={item.peso} />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <PanelCronograma rutinaId={rutina.id} />
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3">
          <p className="text-sm text-white/50">
            {grupos.length} día{grupos.length === 1 ? "" : "s"} · {totalEjercicios} ejercicio
            {totalEjercicios === 1 ? "" : "s"} en la rutina
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onEditar}
              className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15"
            >
              <Pencil size={14} /> Editar rutina
            </button>
            <button
              type="button"
              onClick={onCerrar}
              className="rounded-lg bg-brand-accent px-5 py-2 text-sm font-semibold text-black"
            >
              Cerrar
            </button>
          </div>
        </footer>
      </div>

      {video && <ModalVideo url={video.url} titulo={video.titulo} onCerrar={() => setVideo(null)} />}
    </div>
  );
}

interface EntradaCronograma {
  id: number;
  dia: string;
  enfoque: string;
}

/** "lunes", "Miercoles", "mie" -> "Lunes", "Miércoles" (igual que normalizar_dia del backend). */
function diaDeLaSemana(texto: string) {
  const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const buscado = sinTildes(texto);
  return DIAS.find((d) => d.codigo === buscado || sinTildes(d.largo) === buscado)?.largo ?? "";
}

const CAMPO_CRONOGRAMA =
  "rounded-lg bg-brand-bg px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-brand-accent";

/**
 * RF.16: el profesor crea, modifica y quita entradas del cronograma (día, enfoque).
 * Cada día aparece una sola vez por rutina; el backend devuelve las entradas de lunes a domingo.
 */
function PanelCronograma({ rutinaId }: { rutinaId: number }) {
  const queryClient = useQueryClient();
  const { data: cronograma, isLoading } = useQuery<EntradaCronograma[]>({
    queryKey: ["cronograma", rutinaId],
    queryFn: () => listarCronograma(rutinaId),
  });
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ["cronograma", rutinaId] });

  const [dia, setDia] = useState("");
  const [enfoque, setEnfoque] = useState("");
  const [editando, setEditando] = useState<number | null>(null);
  const [aQuitar, setAQuitar] = useState<EntradaCronograma | null>(null);

  // Días que ya tienen entrada (normalizados), para no ofrecerlos de nuevo.
  const diasUsados = (excepto?: number) =>
    new Set((cronograma ?? []).filter((c) => c.id !== excepto).map((c) => diaDeLaSemana(c.dia)));
  const diasLibres = DIAS.filter((d) => !diasUsados().has(d.largo));

  const agregar = useMutation({
    mutationFn: () => crearCronograma({ rutina: rutinaId, dia, enfoque: enfoque.trim() }),
    onSuccess: () => {
      setDia("");
      setEnfoque("");
      refrescar();
    },
  });

  const quitar = useMutation({
    mutationFn: (id: number) => eliminarCronograma(id),
    onSuccess: () => {
      setAQuitar(null);
      refrescar();
    },
  });

  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-brand-surface p-3">
      <h3 className="mb-2 text-sm font-semibold text-white/70">Cronograma</h3>

      {diasLibres.length > 0 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dia && enfoque.trim()) agregar.mutate();
          }}
          className="mb-3 flex flex-wrap gap-2"
        >
          <select
            value={dia}
            onChange={(e) => setDia(e.target.value)}
            required
            aria-label="Día"
            className={`min-w-[120px] flex-1 ${CAMPO_CRONOGRAMA}`}
          >
            <option value="">Día...</option>
            {diasLibres.map((d) => (
              <option key={d.codigo} value={d.largo}>
                {d.largo}
              </option>
            ))}
          </select>
          <input
            value={enfoque}
            onChange={(e) => setEnfoque(e.target.value)}
            placeholder="Enfoque (ej: Espalda)"
            maxLength={100}
            required
            className={`min-w-[120px] flex-1 ${CAMPO_CRONOGRAMA}`}
          />
          <button
            type="submit"
            disabled={agregar.isPending}
            className="rounded-lg bg-brand-accent px-3 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            + Agregar
          </button>
          {agregar.isError && (
            <p className="w-full text-sm text-red-400">
              {mensajesDeError(agregar.error, "No se pudo agregar la entrada.").join(" ")}
            </p>
          )}
        </form>
      ) : (
        <p className="mb-3 text-xs text-white/40">Los siete días ya tienen entrada. Editá una para cambiarla.</p>
      )}

      {isLoading ? (
        <p className="text-sm text-white/50">Cargando...</p>
      ) : !cronograma?.length ? (
        <p className="text-sm text-white/40">Sin entradas de cronograma todavía.</p>
      ) : (
        <ul className="space-y-1.5">
          {cronograma.map((c) =>
            editando === c.id ? (
              <FilaCronogramaEditable
                key={c.id}
                entrada={c}
                diasOcupados={diasUsados(c.id)}
                onGuardado={() => {
                  setEditando(null);
                  refrescar();
                }}
                onCancelar={() => setEditando(null)}
              />
            ) : (
              <li key={c.id} className="flex items-center gap-2 rounded-lg bg-brand-bg px-3 py-2 text-sm">
                <span className="flex-1">
                  <span className="font-medium">{c.dia}</span>
                  <span className="text-white/50"> · {c.enfoque}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditando(c.id)}
                  aria-label={`Editar ${c.dia} - ${c.enfoque}`}
                  className="rounded p-1 text-white/40 hover:bg-white/10 hover:text-white"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setAQuitar(c)}
                  aria-label={`Quitar ${c.dia} - ${c.enfoque}`}
                  className="rounded p-1 text-white/40 hover:bg-red-500/15 hover:text-red-400"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            )
          )}
        </ul>
      )}

      {aQuitar && (
        <ModalConfirmacion
          titulo="Quitar del cronograma"
          mensaje={`Se va a quitar "${aQuitar.dia} · ${aQuitar.enfoque}" del cronograma de la rutina.`}
          textoConfirmar="Quitar"
          cargando={quitar.isPending}
          error={quitar.isError ? "No se pudo quitar la entrada. Intentá de nuevo." : undefined}
          onConfirmar={() => quitar.mutate(aQuitar.id)}
          onCancelar={() => setAQuitar(null)}
        />
      )}
    </div>
  );
}

function FilaCronogramaEditable({
  entrada,
  diasOcupados,
  onGuardado,
  onCancelar,
}: {
  entrada: EntradaCronograma;
  diasOcupados: Set<string>;
  onGuardado: () => void;
  onCancelar: () => void;
}) {
  // Si la entrada se cargó con un día escrito a mano ("lun"), se propone el día equivalente.
  const [dia, setDia] = useState(diaDeLaSemana(entrada.dia));
  const [enfoque, setEnfoque] = useState(entrada.enfoque);
  const guardar = useMutation({
    mutationFn: () => modificarCronograma(entrada.id, { dia, enfoque: enfoque.trim() }),
    onSuccess: onGuardado,
  });

  return (
    <li className="rounded-lg bg-brand-bg p-2 ring-1 ring-brand-accent/40">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (dia && enfoque.trim()) guardar.mutate();
        }}
        className="flex flex-wrap gap-2"
      >
        <select
          value={dia}
          onChange={(e) => setDia(e.target.value)}
          required
          aria-label="Día"
          className={`min-w-[110px] flex-1 ${CAMPO_CRONOGRAMA} bg-brand-surface`}
        >
          <option value="">Día...</option>
          {DIAS.filter((d) => !diasOcupados.has(d.largo)).map((d) => (
            <option key={d.codigo} value={d.largo}>
              {d.largo}
            </option>
          ))}
        </select>
        <input
          value={enfoque}
          onChange={(e) => setEnfoque(e.target.value)}
          maxLength={100}
          required
          autoFocus
          aria-label="Enfoque"
          className={`min-w-[110px] flex-1 ${CAMPO_CRONOGRAMA} bg-brand-surface`}
        />
        <button
          type="submit"
          disabled={guardar.isPending}
          className="rounded-lg bg-brand-accent px-3 py-2 text-sm font-semibold text-black disabled:opacity-50"
        >
          {guardar.isPending ? "Guardando..." : "Guardar"}
        </button>
        <button type="button" onClick={onCancelar} className="rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/5">
          Cancelar
        </button>
        {guardar.isError && (
          <p className="w-full text-sm text-red-400">
            {mensajesDeError(guardar.error, "No se pudo guardar el cambio.").join(" ")}
          </p>
        )}
      </form>
    </li>
  );
}

function ValorFijo({ titulo, valor, ancho = "min-w-[72px]" }: { titulo: string; valor: string; ancho?: string }) {
  return (
    <div>
      <span className="mb-1 block text-xs text-white/50">{titulo}</span>
      <div className={`rounded-lg bg-brand-bg px-4 py-2.5 text-center text-sm font-medium ring-1 ring-white/10 ${ancho}`}>
        {valor}
      </div>
    </div>
  );
}
