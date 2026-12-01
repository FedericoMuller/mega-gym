import { X } from "lucide-react";
import { urlEmbebible } from "@/utils/video";

interface Props {
  url: string;
  titulo?: string;
  onCerrar: () => void;
}

// RNF.2: muestra el video del ejercicio embebido, sin salir del sistema.
export function ModalVideo({ url, titulo = "Cómo realizar el ejercicio", onCerrar }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
    >
      <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-brand-bg">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <h2 className="truncate text-sm font-semibold">{titulo}</h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="shrink-0 rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>
        <div className="aspect-video w-full bg-black">
          <iframe
            src={urlEmbebible(url)}
            title={titulo}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        </div>
      </div>
    </div>
  );
}
