import {ArrowLeft} from 'lucide-react';
import {FormaLogo} from '../components/FormaLogo';
import {useAnimatedPresence} from '../components/useAnimatedPresence';

interface SceneLoadingOverlayProps {
  open: boolean;
  projectName: string;
  optimizedMode?: boolean;
  progress: number;
  statusText: string;
  error: string | null;
  onBack: () => void;
}

export function SceneLoadingOverlay({
  open,
  projectName,
  optimizedMode = false,
  progress,
  statusText,
  error,
  onBack,
}: SceneLoadingOverlayProps) {
  const {mounted, closing} = useAnimatedPresence(open, true, 165);
  if (!mounted) return null;

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      className={`fixed inset-0 z-30 bg-[#0B0D12] flex flex-col items-center justify-center px-6 app-shell ${
        closing ? 'pointer-events-none animate-forma-fade-out' : ''
      }`}
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#141821] border border-white/10 p-6 space-y-5">
        <div className="flex items-center gap-4">
          <FormaLogo size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#9CA3AF]">
              Forma-3D{optimizedMode ? ' · Modo optimizado' : ''}
            </p>
            <h1 className="font-display text-base font-bold text-[#F3F4F6] truncate">
              {projectName}
            </h1>
          </div>
        </div>

        {error ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 space-y-1">
              <p className="text-sm font-semibold text-red-300">
                No se pudo abrir la escena
              </p>
              <p className="text-xs text-[#E5E7EB] leading-relaxed">{error}</p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="w-full min-h-[48px] rounded-2xl bg-blue-600 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-500 active:scale-[0.98] transition-all"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver al gestor</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-[#E5E7EB] truncate">{statusText}</span>
              <span className="font-mono-tabular font-semibold text-[#F3F4F6] shrink-0">
                {clamped}%
              </span>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-[#0B0D12] border border-white/10 overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={clamped}
            >
              <div
                className="h-full bg-blue-500 rounded-full transition-[width] duration-150 ease-out"
                style={{width: `${clamped}%`}}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
