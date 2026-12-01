import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ChevronRight, Pencil, TrendingUp, X } from "lucide-react";
import {
  crearSeguimientoParaAlumno,
  listarAlumnos,
  listarProfesores,
  listarRutinasDeAlumno,
  listarSeguimientoDeAlumno,
  listarTodasLasRutinas,
  modificarSeguimientoDeAlumno,
  modificarUsuario,
} from "@/api/admin";
import { listarComentarios } from "@/api/comentarios";
import { DIAS } from "@/utils/dias";
import { NIVEL_LABEL, OBJETIVOS_SEGUIMIENTO, formatearFecha } from "@/utils/formato";
import { DetalleRutinaModal } from "./DetalleRutinaModal";
import { FormRutina } from "./FormRutina";

const ETIQUETA_TAB: Record<string, string> = {
  rutinas: "Rutina",
  datos: "Datos",
  historial: "Historial",
  comentarios: "Comentarios",
};

/** Tira de 7 días (L M M J V S D) resaltando los que tienen ejercicios cargados. */
function TiraDias({ items }: { items: any[] }) {
  const diasConEjercicios = new Set((items ?? []).map((i) => i.dia));
  return (
    <div className="flex gap-1">
      {DIAS.map((d) => (
        <span
          key={d.codigo}
          className={`flex h-6 w-6 items-center justify-center rounded text-[11px] font-medium ${
            diasConEjercicios.has(d.codigo) ? "bg-brand-accent/20 text-brand-accent" : "bg-white/5 text-white/30"
          }`}
        >
          {d.corto.charAt(0)}
        </span>
      ))}
    </div>
  );
}

const COLORES_AVATAR = [
  "bg-pink-500/20 text-pink-400",
  "bg-purple-500/20 text-purple-400",
  "bg-brand-accent/20 text-brand-accent",
  "bg-blue-500/20 text-blue-400",
  "bg-orange-500/20 text-orange-400",
  "bg-cyan-500/20 text-cyan-400",
];

function colorAvatar(id: number) {
  return COLORES_AVATAR[id % COLORES_AVATAR.length];
}

function iniciales(nombre: string, apellido: string) {
  return `${nombre?.[0] ?? ""}${apellido?.[0] ?? ""}`.toUpperCase() || "?";
}

export function RutinasAdminPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [busquedaInput, setBusquedaInput] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [alumnoId, setAlumnoId] = useState<number | null>(null);
  const [tab, setTab] = useState<"rutinas" | "datos" | "historial" | "comentarios">("rutinas");
  // null = cerrado; { rutina: null } = nueva rutina; { rutina } = edición
  const [formRutina, setFormRutina] = useState<{ rutina: any | null } | null>(null);
  const [rutinaDetalleId, setRutinaDetalleId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setBusqueda(busquedaInput), 350);
    return () => clearTimeout(t);
  }, [busquedaInput]);

  const { data: paginaAlumnos, isLoading: cargandoAlumnos } = useQuery({
    queryKey: ["rutinas-admin-alumnos"],
    queryFn: () => listarAlumnos({ page_size: 500 }),
  });
  const todosLosAlumnos = paginaAlumnos?.results ?? [];

  const { data: todasLasRutinas } = useQuery({
    queryKey: ["rutinas-admin-todas"],
    queryFn: listarTodasLasRutinas,
  });

  // Rutina más reciente de cada alumno (para mostrarla en el listado sin pedir una por una).
  const rutinaPorAlumno = useMemo(() => {
    const mapa = new Map<number, any>();
    for (const r of todasLasRutinas ?? []) {
      if (!mapa.has(r.usuario)) mapa.set(r.usuario, r);
    }
    return mapa;
  }, [todasLasRutinas]);

  const alumnos = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return todosLosAlumnos;
    return todosLosAlumnos.filter((a: any) => {
      const nombreRutina = rutinaPorAlumno.get(a.id)?.nombre ?? "";
      return (
        `${a.first_name} ${a.apellido}`.toLowerCase().includes(termino) ||
        a.dni?.includes(termino) ||
        nombreRutina.toLowerCase().includes(termino)
      );
    });
  }, [todosLosAlumnos, busqueda, rutinaPorAlumno]);

  // Deep-link desde "Alumnos": /admin/rutinas?alumno=<id>&nueva=1
  // Depende de searchParams (no de []): si "Rutinas" ya estaba montado en esta
  // sesión, React Router no remonta el componente al volver a navegar acá, así
  // que un efecto con deps vacías nunca se volvía a disparar.
  useEffect(() => {
    const alumnoParam = searchParams.get("alumno");
    if (alumnoParam) {
      setAlumnoId(Number(alumnoParam));
      if (searchParams.get("nueva") === "1") {
        setFormRutina({ rutina: null });
      }
    }
  }, [searchParams]);

  // Selecciona el primer alumno de la lista automáticamente, pero no si hay un
  // ?alumno= en la URL: si la lista ya estaba en caché de una visita anterior
  // (alumnos.length > 0 ya en el primer render), este efecto corría en el mismo
  // commit que el de arriba y, viendo el mismo alumnoId viejo, pisaba su
  // selección con el primero de la lista.
  useEffect(() => {
    if (!alumnoId && alumnos.length > 0 && !searchParams.get("alumno")) {
      setAlumnoId(alumnos[0].id);
    }
  }, [alumnos, alumnoId, searchParams]);

  const alumno = todosLosAlumnos.find((a: any) => a.id === alumnoId) ?? null;

  const { data: rutinas } = useQuery({
    queryKey: ["rutinas-de-alumno", alumnoId],
    queryFn: () => listarRutinasDeAlumno(alumnoId as number),
    enabled: !!alumnoId,
  });
  const rutinaActual = rutinas?.[0] ?? null;
  const rutinaDetalle = rutinas?.find((r: any) => r.id === rutinaDetalleId) ?? null;

  function seleccionarAlumno(id: number) {
    setAlumnoId(id);
    setTab("rutinas");
    setRutinaDetalleId(null);
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Rutinas</h1>
          <p className="text-sm text-white/50">Consultá y asigná las rutinas de cada alumno.</p>
        </div>
        <button
          onClick={() => setFormRutina({ rutina: null })}
          disabled={!alumnoId}
          className="rounded-lg bg-brand-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
        >
          + Nueva rutina
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_380px]">
        {/* Columna izquierda: buscador + tabla de alumnos */}
        <div>
          <div className="mb-3">
            <input
              type="text"
              value={busquedaInput}
              onChange={(e) => setBusquedaInput(e.target.value)}
              placeholder="Buscar alumno o rutina..."
              className="w-full rounded-lg bg-brand-surface px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-brand-accent"
            />
          </div>

          <div className="overflow-hidden rounded-xl bg-brand-surface">
            {cargandoAlumnos ? (
              <p className="p-4 text-white/60">Cargando...</p>
            ) : alumnos.length === 0 ? (
              <p className="p-4 text-white/60">No hay alumnos que coincidan con la búsqueda.</p>
            ) : (
              <table className="w-full table-fixed text-left text-sm">
                <colgroup>
                  <col className="w-[40%]" />
                  <col className="w-[36%]" />
                  <col className="w-[24%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-white/10 text-white/50">
                    <th className="px-4 py-3 font-medium">Alumno</th>
                    <th className="px-4 py-3 text-center font-medium">Rutina actual</th>
                    <th className="px-4 py-3 text-center font-medium">Profesor</th>
                  </tr>
                </thead>
                <tbody>
                  {alumnos.map((a: any) => {
                    const rutinaDeLista = rutinaPorAlumno.get(a.id);
                    return (
                    <tr
                      key={a.id}
                      onClick={() => seleccionarAlumno(a.id)}
                      className={`cursor-pointer border-b border-white/5 border-l-2 ${
                        a.id === alumnoId
                          ? "border-l-brand-accent bg-brand-accent/10"
                          : "border-l-transparent hover:bg-white/5"
                      }`}
                    >
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${colorAvatar(a.id)}`}
                          >
                            {iniciales(a.first_name, a.apellido)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {a.first_name} {a.apellido}
                            </p>
                            <p className="truncate text-xs text-white/40">DNI {a.dni}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle text-center">
                        {rutinaDeLista ? (
                          <div className="flex flex-col items-center">
                            <p className="mb-1 truncate font-medium">{rutinaDeLista.nombre || "Rutina"}</p>
                            <TiraDias items={rutinaDeLista.items ?? []} />
                          </div>
                        ) : (
                          <Pill texto="Sin rutina" tono="gris" />
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle text-center text-white/70">
                        {a.profesor_asignado_nombre ?? "—"}
                      </td>
                    </tr>
                  );})}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Columna derecha: detalle del alumno seleccionado */}
        <div className="rounded-xl bg-brand-surface p-4">
          {!alumno ? (
            <p className="text-white/50">Seleccioná un alumno para ver su información.</p>
          ) : (
            <>
              <div className="mb-4 flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-semibold ${colorAvatar(alumno.id)}`}
                >
                  {iniciales(alumno.first_name, alumno.apellido)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">
                      {alumno.first_name} {alumno.apellido}
                    </p>
                    <Pill
                      texto={alumno.estado === "activo" ? "Activo" : "Inactivo"}
                      tono={alumno.estado === "activo" ? "accent" : "gris"}
                    />
                  </div>
                  <p className="text-xs text-white/50">DNI {alumno.dni}</p>
                </div>
              </div>

              <div className="mb-4 flex gap-1 border-b border-white/10 text-sm">
                {(["rutinas", "datos", "historial", "comentarios"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setTab(t);
                      setRutinaDetalleId(null);
                    }}
                    className={`px-3 py-2 ${
                      tab === t
                        ? "border-b-2 border-brand-accent text-brand-accent"
                        : "text-white/50 hover:text-white"
                    }`}
                  >
                    {ETIQUETA_TAB[t]}
                  </button>
                ))}
              </div>

              {tab === "rutinas" && (
                <PanelRutinaActual
                  rutina={rutinaActual}
                  onVerCompleta={() => setRutinaDetalleId(rutinaActual.id)}
                  onEditar={() => setFormRutina({ rutina: rutinaActual })}
                />
              )}

              {tab === "datos" && <PanelDatos alumno={alumno} onGuardado={() =>
                queryClient.invalidateQueries({ queryKey: ["rutinas-admin-alumnos"] })
              } />}

              {tab === "historial" && <PanelHistorial alumnoId={alumno.id} />}

              {tab === "comentarios" && <PanelComentarios alumnoId={alumno.id} />}
            </>
          )}
        </div>
      </div>

      {rutinaDetalle && alumno && (
        <DetalleRutinaModal
          rutina={rutinaDetalle}
          alumnoNombre={`${alumno.first_name} ${alumno.apellido}`}
          onCerrar={() => setRutinaDetalleId(null)}
          onEditar={() => {
            setRutinaDetalleId(null);
            setFormRutina({ rutina: rutinaDetalle });
          }}
        />
      )}

      {formRutina && alumno && (
        <FormRutina
          usuarioId={alumno.id}
          alumnoNombre={`${alumno.first_name} ${alumno.apellido}`}
          rutina={formRutina.rutina}
          onCerrar={() => setFormRutina(null)}
          onGuardada={() => {
            setFormRutina(null);
            setRutinaDetalleId(null);
            queryClient.invalidateQueries({ queryKey: ["rutinas-de-alumno", alumno.id] });
          }}
        />
      )}
    </div>
  );
}

function PanelRutinaActual({
  rutina,
  onVerCompleta,
  onEditar,
}: {
  rutina: any;
  onVerCompleta: () => void;
  onEditar: () => void;
}) {
  if (!rutina) {
    return (
      <p className="text-white/50">
        Este alumno todavía no tiene una rutina asignada. Usá "+ Nueva rutina" para crearla.
      </p>
    );
  }

  const nivelYTipo = [NIVEL_LABEL[rutina.nivel] ?? rutina.nivel, rutina.tipo_rutina?.nombre]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold text-white/70">Rutina actual</h2>
      <div className="rounded-lg bg-brand-bg p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-accent/50 text-brand-accent">
              <TrendingUp size={16} />
            </span>
            <p className="truncate font-semibold">{rutina.nombre || "Rutina"}</p>
          </div>
          <Pill texto={rutina.estado === "activa" ? "Activa" : "Inactiva"} tono={rutina.estado === "activa" ? "accent" : "gris"} />
        </div>
        <p className="mb-4 text-xs text-white/40">Desde {formatearFecha(rutina.fecha_inicio)}</p>

        <p className="mb-1.5 text-xs text-white/50">Días de entrenamiento</p>
        <div className="mb-4">
          <TiraDias items={rutina.items ?? []} />
        </div>

        <div className="mb-4 flex items-center justify-between text-sm">
          <span className="text-white/50">Nivel / tipo de rutina</span>
          <span className="font-medium">{nivelYTipo || "-"}</span>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onVerCompleta}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-accent py-2.5 text-sm font-semibold text-black hover:brightness-110"
          >
            Ver rutina completa <ChevronRight size={16} />
          </button>
          <button
            onClick={onEditar}
            aria-label="Editar rutina"
            title="Editar rutina"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 hover:bg-white/15"
          >
            <Pencil size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

function PanelDatos({ alumno, onGuardado }: { alumno: any; onGuardado: () => void }) {
  const [editando, setEditando] = useState(false);
  const { data: profesores } = useQuery({
    queryKey: ["admin-profesores-dropdown"],
    queryFn: listarProfesores,
  });
  const [form, setForm] = useState({
    first_name: alumno.first_name ?? "",
    apellido: alumno.apellido ?? "",
    dni: alumno.dni ?? "",
    fecha_nacimiento: alumno.fecha_nacimiento ?? "",
    email: alumno.email ?? "",
    estado: alumno.estado ?? "activo",
    profesor_asignado: alumno.profesor_asignado ? String(alumno.profesor_asignado) : "",
  });

  const guardar = useMutation({
    mutationFn: () =>
      modificarUsuario(alumno.id, { ...form, profesor_asignado: form.profesor_asignado || null }),
    onSuccess: () => {
      onGuardado();
      setEditando(false);
    },
  });

  if (!editando) {
    return (
      <div className="space-y-2 text-sm">
        <FilaDato label="Nombre" valor={`${alumno.first_name} ${alumno.apellido}`} />
        <FilaDato label="DNI" valor={alumno.dni} />
        <FilaDato label="Fecha de nacimiento" valor={formatearFecha(alumno.fecha_nacimiento)} />
        <FilaDato label="Email" valor={alumno.email || "-"} />
        <FilaDato label="Estado" valor={alumno.estado === "activo" ? "Activo" : "Inactivo"} />
        <FilaDato label="Profesor asignado" valor={alumno.profesor_asignado_nombre || "Sin asignar"} />
        <button
          onClick={() => setEditando(true)}
          className="mt-2 w-full rounded-lg bg-brand-accent py-2.5 text-sm font-semibold text-black"
        >
          Editar datos
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        guardar.mutate();
      }}
      className="space-y-2"
    >
      <CampoEdicion label="Nombre" value={form.first_name} onChange={(v) => setForm({ ...form, first_name: v })} />
      <CampoEdicion label="Apellido" value={form.apellido} onChange={(v) => setForm({ ...form, apellido: v })} />
      <CampoEdicion label="DNI" value={form.dni} onChange={(v) => setForm({ ...form, dni: v })} />
      <CampoEdicion
        label="Fecha de nacimiento"
        type="date"
        value={form.fecha_nacimiento}
        onChange={(v) => setForm({ ...form, fecha_nacimiento: v })}
      />
      <CampoEdicion label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
      <label className="block text-sm">
        <span className="mb-1 block text-white/50">Estado</span>
        <select
          value={form.estado}
          onChange={(e) => setForm({ ...form, estado: e.target.value })}
          className="w-full rounded-lg bg-brand-bg px-3 py-2 outline-none ring-1 ring-white/10 focus:ring-brand-accent"
        >
          <option value="activo">Activo</option>
          <option value="inactivo">Inactivo</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-white/50">Profesor asignado</span>
        <select
          value={form.profesor_asignado}
          onChange={(e) => setForm({ ...form, profesor_asignado: e.target.value })}
          className="w-full rounded-lg bg-brand-bg px-3 py-2 outline-none ring-1 ring-white/10 focus:ring-brand-accent"
        >
          <option value="">Sin asignar</option>
          {(profesores ?? []).map((p: any) => (
            <option key={p.id} value={p.id}>
              {p.first_name} {p.apellido}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          disabled={guardar.isPending}
          className="flex-1 rounded-lg bg-brand-accent py-2.5 text-sm font-semibold text-black disabled:opacity-50"
        >
          Guardar
        </button>
        <button
          type="button"
          onClick={() => setEditando(false)}
          className="rounded-lg px-3 py-2.5 text-sm text-white/60 hover:bg-white/5"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

function PanelHistorial({ alumnoId }: { alumnoId: number }) {
  const { data: planes, isLoading } = useQuery({
    queryKey: ["seguimiento-de-alumno", alumnoId],
    queryFn: () => listarSeguimientoDeAlumno(alumnoId),
  });
  // null = cerrado; { plan: null } = alta; { plan } = edición
  const [formulario, setFormulario] = useState<{ plan: any | null } | null>(null);

  return (
    <div>
      <button
        type="button"
        onClick={() => setFormulario({ plan: null })}
        className="mb-3 w-full rounded-lg bg-brand-accent py-2 text-sm font-semibold text-black"
      >
        + Nuevo plan de seguimiento
      </button>

      {isLoading ? (
        <p className="text-white/50">Cargando...</p>
      ) : !planes?.length ? (
        <p className="text-white/50">Sin planes de seguimiento cargados.</p>
      ) : (
        <div className="space-y-4 text-sm">
          {planes.map((plan: any) => (
            <div key={plan.id} className="rounded-lg bg-brand-bg p-3">
              <div className="mb-1 flex items-start justify-between gap-2">
                <p className="font-medium">
                  {OBJETIVOS_SEGUIMIENTO.find((o) => o.value === plan.objetivo)?.label ?? plan.objetivo}
                </p>
                <button
                  type="button"
                  onClick={() => setFormulario({ plan })}
                  aria-label="Editar plan de seguimiento"
                  className="shrink-0 rounded p-1 text-white/50 hover:bg-white/10 hover:text-white"
                >
                  <Pencil size={14} />
                </button>
              </div>
              <p className="mb-2 text-xs text-white/50">
                Peso actual {plan.peso_actual}kg → objetivo {plan.peso_objetivo}kg
              </p>
              {plan.lineas?.length ? (
                <ul className="space-y-1 border-t border-white/10 pt-2">
                  {plan.lineas.map((l: any) => (
                    <li key={l.id} className="flex justify-between text-white/60">
                      <span>{formatearFecha(l.fecha_actualizacion)}</span>
                      <span>{l.peso_actualizacion}kg</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-white/40">Sin actualizaciones registradas.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {formulario && (
        <FormSeguimiento alumnoId={alumnoId} plan={formulario.plan} onCerrar={() => setFormulario(null)} />
      )}
    </div>
  );
}

function FormSeguimiento({
  alumnoId,
  plan,
  onCerrar,
}: {
  alumnoId: number;
  plan: any | null;
  onCerrar: () => void;
}) {
  const queryClient = useQueryClient();
  const editando = plan !== null;
  const [form, setForm] = useState({
    objetivo: plan?.objetivo ?? "perdida_peso",
    peso_actual: plan?.peso_actual ? String(plan.peso_actual) : "",
    peso_objetivo: plan?.peso_objetivo ? String(plan.peso_objetivo) : "",
    fecha_inicio: plan?.fecha_inicio ?? new Date().toISOString().slice(0, 10),
    fecha_objetivo: plan?.fecha_objetivo ?? "",
  });

  const guardar = useMutation({
    mutationFn: () => {
      const payload = {
        objetivo: form.objetivo,
        peso_actual: Number(form.peso_actual),
        peso_objetivo: Number(form.peso_objetivo),
        fecha_inicio: form.fecha_inicio,
        fecha_objetivo: form.fecha_objetivo,
      };
      return editando
        ? modificarSeguimientoDeAlumno(plan.id, payload)
        : crearSeguimientoParaAlumno(alumnoId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seguimiento-de-alumno", alumnoId] });
      onCerrar();
    },
  });

  const campo = "w-full rounded-lg bg-brand-bg px-3 py-2 text-sm outline-none ring-1 ring-white/10 focus:ring-brand-accent";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate();
        }}
        className="w-full max-w-sm space-y-3 rounded-xl bg-brand-surface p-5"
      >
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{editando ? "Editar plan de seguimiento" : "Nuevo plan de seguimiento"}</h2>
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
            <input
              type="number"
              step="0.1"
              required
              value={form.peso_actual}
              onChange={(e) => setForm({ ...form, peso_actual: e.target.value })}
              className={campo}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-white/50">Peso objetivo (kg)</span>
            <input
              type="number"
              step="0.1"
              required
              value={form.peso_objetivo}
              onChange={(e) => setForm({ ...form, peso_objetivo: e.target.value })}
              className={campo}
            />
          </label>
        </div>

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
              value={form.fecha_objetivo}
              onChange={(e) => setForm({ ...form, fecha_objetivo: e.target.value })}
              className={campo}
            />
          </label>
        </div>

        {guardar.isError && (
          <p className="text-sm text-red-400">No se pudo guardar el plan. Revisá los datos e intentá de nuevo.</p>
        )}

        <div className="flex gap-3 pt-1">
          <button
            type="submit"
            disabled={guardar.isPending}
            className="flex-1 rounded-lg bg-brand-accent py-2.5 text-sm font-semibold text-black disabled:opacity-50"
          >
            {guardar.isPending ? "Guardando..." : editando ? "Guardar cambios" : "Guardar plan"}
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

function PanelComentarios({ alumnoId }: { alumnoId: number }) {
  const { data: comentarios, isLoading } = useQuery({
    queryKey: ["comentarios-de-alumno", alumnoId],
    queryFn: () => listarComentarios(alumnoId),
  });

  if (isLoading) return <p className="text-white/50">Cargando...</p>;
  if (!comentarios?.length) return <p className="text-white/50">Este alumno todavía no dejó comentarios.</p>;

  return (
    <ul className="space-y-2 text-sm">
      {comentarios.map((c) => (
        <li key={c.id} className="rounded-lg bg-brand-bg p-3">
          <p className="mb-1 text-xs text-white/50">{formatearFecha(c.fecha)}</p>
          <p className="text-white/80">{c.comentario}</p>
        </li>
      ))}
    </ul>
  );
}

function FilaDato({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="flex justify-between border-b border-white/5 pb-1.5">
      <span className="text-white/50">{label}</span>
      <span>{valor}</span>
    </div>
  );
}

function CampoEdicion({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-white/50">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg bg-brand-bg px-3 py-2 outline-none ring-1 ring-white/10 focus:ring-brand-accent"
      />
    </label>
  );
}

function Pill({ texto, tono }: { texto: string; tono: "accent" | "gris" }) {
  const clases = tono === "accent" ? "bg-brand-accent/20 text-brand-accent" : "bg-white/10 text-white/50";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${clases}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {texto}
    </span>
  );
}
