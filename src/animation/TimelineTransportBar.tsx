import {Pause, Play, Redo2, Trash2, Undo2} from 'lucide-react';

interface TimelineTransportBarProps {
  canUndo: boolean;
  canRedo: boolean;
  isPlaying: boolean;
  canKeyframe: boolean;
  hasSelectedKeyframe: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePlayback: () => void;
  onAddKeyframe: () => void;
  onDeleteSelectedKeyframe: () => void;
}

export function TimelineTransportBar({
  canUndo,
  canRedo,
  isPlaying,
  canKeyframe,
  hasSelectedKeyframe,
  onUndo,
  onRedo,
  onTogglePlayback,
  onAddKeyframe,
  onDeleteSelectedKeyframe,
}: TimelineTransportBarProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-white/10 bg-[#151A25]">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Deshacer"
          title="Deshacer"
          className="w-10 h-9 rounded-xl bg-white/5 border border-white/10 text-[#E5E7EB] flex items-center justify-center hover:bg-white/10 disabled:opacity-35 cursor-pointer touch-manipulation"
        >
          <Undo2 className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Rehacer"
          title="Rehacer"
          className="w-10 h-9 rounded-xl bg-white/5 border border-white/10 text-[#E5E7EB] flex items-center justify-center hover:bg-white/10 disabled:opacity-35 cursor-pointer touch-manipulation"
        >
          <Redo2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onTogglePlayback}
        aria-label={isPlaying ? 'Pausar animación' : 'Reproducir animación'}
        className={`min-h-[38px] px-5 rounded-xl border flex items-center justify-center gap-1.5 font-semibold text-sm transition-all active:scale-[0.97] cursor-pointer touch-manipulation ${
          isPlaying
            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
            : 'bg-white/10 border-white/18 text-white hover:bg-white/18'
        }`}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
        ) : (
          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{isPlaying ? 'Pausa' : 'Reproducir'}</span>
      </button>

      <div className="flex items-center gap-1.5">
        {hasSelectedKeyframe && (
          <button
            type="button"
            onClick={onDeleteSelectedKeyframe}
            aria-label="Eliminar keyframe seleccionado"
            title="Eliminar keyframe"
            className="h-9 px-2.5 rounded-xl bg-rose-500/18 border border-rose-400/50 text-rose-200 flex items-center gap-1 text-xs font-semibold hover:bg-rose-500/28 cursor-pointer touch-manipulation"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Borrar</span>
          </button>
        )}

        <button
          type="button"
          onClick={onAddKeyframe}
          disabled={!canKeyframe}
          aria-label="Agregar o actualizar keyframe"
          title={canKeyframe ? 'Agregar keyframe en este segundo' : 'Selecciona un objeto'}
          className={`h-9 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.96] cursor-pointer touch-manipulation disabled:opacity-35 disabled:cursor-not-allowed ${
            hasSelectedKeyframe
              ? 'bg-cyan-500/25 border-cyan-300/80 text-cyan-200'
              : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300 hover:bg-cyan-500/25'
          }`}
        >
          <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
            <path
              d="M9 2L15 9L9 16L3 9Z"
              fill={hasSelectedKeyframe ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
          <span>+</span>
        </button>
      </div>
    </div>
  );
}
