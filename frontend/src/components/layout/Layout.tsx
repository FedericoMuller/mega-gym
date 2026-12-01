import { NavLink, Outlet } from "react-router-dom";
import {
  ClipboardList,
  CreditCard,
  Dumbbell,
  LogOut,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface ItemNav {
  to: string;
  label: string;
  icono: LucideIcon;
}

interface SeccionNav {
  titulo: string | null;
  items: ItemNav[];
}

const seccionesAlumno: SeccionNav[] = [
  {
    titulo: null,
    items: [
      { to: "/rutinas", label: "Rutinas", icono: ClipboardList },
      { to: "/seguimiento", label: "Seguimiento", icono: TrendingUp },
      { to: "/perfil", label: "Perfil", icono: User },
    ],
  },
];

// Ítems de gestión que ve cualquier profesor; "Profesores" se suma aparte, solo para el super admin.
const itemsGestion: ItemNav[] = [
  { to: "/admin/alumnos", label: "Alumnos", icono: Users },
  { to: "/admin/socios", label: "Socios", icono: CreditCard },
];
const itemProfesores: ItemNav = { to: "/admin/profesores", label: "Profesores", icono: ShieldCheck };

const itemsEntrenamiento: ItemNav[] = [
  { to: "/admin/rutinas", label: "Rutinas", icono: ClipboardList },
  { to: "/admin/ejercicios", label: "Ejercicios", icono: Dumbbell },
  { to: "/admin/maquinas", label: "Máquinas", icono: Settings },
];

function rolLabel(usuario: { rol: string; is_superuser: boolean }) {
  if (usuario.is_superuser) return "Administrador";
  return usuario.rol === "profesor" ? "Profesor" : "Alumno";
}

function inicialesUsuario(usuario: { first_name: string; apellido: string }) {
  return `${usuario.first_name?.[0] ?? ""}${usuario.apellido?.[0] ?? ""}`.toUpperCase() || "?";
}

export function Layout() {
  const { usuario, salir } = useAuth();

  const secciones: SeccionNav[] =
    usuario?.rol === "profesor"
      ? [
          { titulo: "Gestión", items: usuario.is_superuser ? [...itemsGestion, itemProfesores] : itemsGestion },
          { titulo: "Entrenamiento", items: itemsEntrenamiento },
          { titulo: null, items: [{ to: "/perfil", label: "Perfil", icono: User }] },
        ]
      : seccionesAlumno;
  const items = secciones.flatMap((s) => s.items);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Sidebar en desktop (md+), oculto en mobile */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:border-r md:border-white/10 md:bg-brand-surface md:p-4">
        <div className="mb-8 flex items-center justify-center gap-3 py-2">
          <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-lg" />
          <span className="whitespace-nowrap text-[27px] font-bold leading-none">Mega Gym</span>
        </div>
        <nav className="flex flex-col gap-4 overflow-y-auto">
          {secciones.map((seccion, i) => (
            <div key={seccion.titulo ?? i} className="flex flex-col gap-[5px]">
              {seccion.titulo && (
                <span className="px-[15px] text-xs font-semibold tracking-wide text-white/40">
                  {seccion.titulo.toUpperCase()}
                </span>
              )}
              {seccion.items.map((item) => {
                const Icono = item.icono;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-[15px] rounded-lg border px-[15px] py-[10px] text-[17.5px] transition-colors ${
                        isActive
                          ? "border-brand-accent/60 bg-brand-accent/10 font-medium text-brand-accent"
                          : "border-transparent text-white/70 hover:bg-white/5"
                      }`
                    }
                  >
                    <Icono size={22} />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {usuario && (
          <div className="mt-auto flex items-center gap-2.5 border-t border-white/10 pt-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-accent/20 text-xs font-semibold text-brand-accent">
              {inicialesUsuario(usuario)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {usuario.first_name} {usuario.apellido}
              </p>
              <p className="truncate text-xs text-white/50">{rolLabel(usuario)}</p>
            </div>
            <button
              onClick={salir}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="shrink-0 rounded-lg p-2 text-white/50 hover:bg-white/5 hover:text-white"
            >
              <LogOut size={18} />
            </button>
          </div>
        )}
      </aside>

      {/* Header mobile */}
      <header className="flex items-center justify-between border-b border-white/10 bg-brand-surface px-4 py-3 md:hidden">
        <span className="font-semibold">
          Hola, <span className="text-brand-accent">{usuario?.first_name || usuario?.username}</span>
        </span>
        <button onClick={salir} aria-label="Cerrar sesión" className="text-white/60">
          <LogOut size={20} />
        </button>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 overflow-y-auto p-4 pb-20 md:pb-4">
        <Outlet />
      </main>

      {/* Bottom nav en mobile, oculto en desktop */}
      <nav className="fixed bottom-0 left-0 right-0 flex justify-around border-t border-white/10 bg-brand-surface py-2 md:hidden">
        {items.map((item) => {
          const Icono = item.icono;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 text-xs ${
                  isActive ? "text-brand-accent" : "text-white/50"
                }`
              }
            >
              <Icono size={20} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}