import {ClipboardCopy, ClipboardPaste, Pause, Play, Redo2, Undo2} from 'lucide-react';

interface TimelineTransportBarProps {
  canUndo: boolean;
  canRedo: boolean;
  isPlaying: boolean;
  canKeyframe: boolean;
  hasSelectedKeyframe: boolean;
  hasCopiedPose: boolean;
  curveMenuOpen: boolean;
  hasActiveClip: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePlayback: () => void;
  onCopySelected: () => void;
  onPasteAtCurrent: () => void;
  onToggleCurveMenu: () => void;
  onAddKeyframe: () => void;
}

export function TimelineTransportBar({
  canUndo,
  canRedo,
  isPlaying,
  canKeyframe,
  hasSelectedKeyframe,
  hasCopiedPose,
  curveMenuOpen,
  hasActiveClip,
  onUndo,
  onRedo,
  onTogglePlayback,
  onCopySelected,
  onPasteAtCurrent,
  onToggleCurveMenu,
  onAddKeyframe,
}: TimelineTransportBarProps) {
  const canOpenCurveOrOptions = hasSelectedKeyframe || hasActiveClip || hasCopiedPose;

  return (
    <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 border-b border-white/10 bg-[#151A25] min-w-0">
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Deshacer"
          title="Deshacer"
          className="w-10 h-9 rounded-xl bg-white/6 border border-white/10 text-[#E5E7EB] flex items-center justify-center hover:bg-white/12 disabled:opacity-35 cursor-pointer touch-manipulation"
        >
          <Undo2 className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Rehacer"
          title="Rehacer"
          className="w-10 h-9 rounded-xl bg-white/6 border border-white/10 text-[#E5E7EB] flex items-center justify-center hover:bg-white/12 disabled:opacity-35 cursor-pointer touch-manipulation"
        >
          <Redo2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onTogglePlayback}
        aria-label={isPlaying ? 'Pausar animación' : 'Reproducir animación'}
        className={`min-h-[38px] px-4 rounded-xl border flex items-center justify-center gap-1.5 font-semibold text-base transition-all active:scale-[0.97] cursor-pointer touch-manipulation shrink-0 ${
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

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onCopySelected}
          disabled={!hasSelectedKeyframe}
          aria-label="Copiar keyframe"
          title="Copiar pose del keyframe"
          className="w-9 h-9 rounded-xl bg-white/6 border border-white/12 text-sky-300 flex items-center justify-center hover:bg-white/14 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer touch-manipulation"
        >
          <ClipboardCopy className="w-4 h-4" aria-hidden="true" />
        </button>

        {hasCopiedPose && canKeyframe && (
          <button
            type="button"
            onClick={onPasteAtCurrent}
            aria-label="Pegar keyframe"
            title="Pegar pose copiada aquí"
            className="w-9 h-9 rounded-xl bg-sky-500/22 border border-sky-400/55 text-sky-100 flex items-center justify-center hover:bg-sky-500/32 cursor-pointer touch-manipulation"
          >
            <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleCurveMenu}
          disabled={!canOpenCurveOrOptions}
          aria-label="Tipo de movimiento"
          aria-pressed={curveMenuOpen}
          title="Tipo de movimiento y opciones"
          className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer touch-manipulation disabled:opacity-30 disabled:cursor-not-allowed ${
            curveMenuOpen
              ? 'bg-amber-500/25 border-amber-400/75 text-amber-200'
              : 'bg-white/6 border-white/12 text-[#E5E7EB] hover:bg-white/14'
          }`}
        >
          <svg width="18" height="16" viewBox="0 0 20 16" aria-hidden="true">
            <path d="M2 13C8 13 12 3 18 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            <circle cx="3" cy="13" r="1.8" fill="currentColor" />
            <circle cx="17" cy="3" r="1.8" fill="currentColor" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onAddKeyframe}
          disabled={!canKeyframe}
          aria-label="Agregar o actualizar keyframe"
          title={canKeyframe ? 'Agregar keyframe en este segundo' : 'Selecciona un objeto'}
          className={`h-9 px-3 rounded-xl border flex items-center gap-1 text-base font-semibold transition-all active:scale-[0.96] cursor-pointer touch-manipulation disabled:opacity-35 disabled:cursor-not-allowed ${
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
