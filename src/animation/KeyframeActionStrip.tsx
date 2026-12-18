import {ClipboardCopy, ClipboardPaste, CopyPlus, Scissors, Trash2, X} from 'lucide-react';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {AnimationClipRecord, AnimationCurveMode, AnimationKeyframe} from '../types/forma';
import {clampCurveTension, DEFAULT_EDITED_CURVE_TENSION, normalizeCurveMode} from './animationCurves';
import {formatSecondsShort} from './animationSerialization';

interface KeyframeActionStripProps {
  selectedKeyframe: AnimationKeyframe | null;
  hasCopiedPose: boolean;
  canEditTrack: boolean;
  activeClip: AnimationClipRecord | null;
  currentTime: number;
  onCopy: (kf: AnimationKeyframe) => void;
  onPaste: () => void;
  onDuplicate: (kf: AnimationKeyframe) => void;
  onDeleteKeyframe: (kf: AnimationKeyframe) => void;
  onSetCurve: (kf: AnimationKeyframe, mode: AnimationCurveMode, tension?: number) => void;
  onTrimClip: (cutTimeSec: number) => void;
  onDeleteClip: (clipId: string) => void;
  onDismissSelection: () => void;
}

function CurveGlyph({mode}: {mode: AnimationCurveMode}) {
  if (mode === 'linear') {
    return (
      <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" className="shrink-0">
        <path d="M2 13L18 3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (mode === 'normal') {
    return (
      <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" className="shrink-0">
        <path d="M2 13C8 13 12 3 18 3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" className="shrink-0">
      <path d="M2 13C5 3 15 13 18 3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const CURVE_CHOICES: Array<{id: AnimationCurveMode; label: string}> = [
  {id: 'linear', label: 'Lineal'},
  {id: 'normal', label: 'Normal'},
  {id: 'edited', label: 'Editada'},
];

export function KeyframeActionStrip({
  selectedKeyframe,
  hasCopiedPose,
  canEditTrack,
  activeClip,
  currentTime,
  onCopy,
  onPaste,
  onDuplicate,
  onDeleteKeyframe,
  onSetCurve,
  onTrimClip,
  onDeleteClip,
  onDismissSelection,
}: KeyframeActionStripProps) {
  if (!selectedKeyframe && !hasCopiedPose && !activeClip) return null;

  const activeCurve = selectedKeyframe ? normalizeCurveMode(selectedKeyframe.curveMode) : 'normal';
  const activeTension = clampCurveTension(
    selectedKeyframe?.curveTension ?? DEFAULT_EDITED_CURVE_TENSION
  );
  const cutTargetTime = Math.max(0.5, selectedKeyframe ? selectedKeyframe.time : currentTime);

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto w-full max-w-full min-w-0 rounded-2xl bg-[#131823]/96 border border-amber-400/35 shadow-2xl px-2.5 py-2 flex flex-col gap-2"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {selectedKeyframe && (
          <span className="px-2 py-1 rounded-xl bg-amber-400/15 border border-amber-400/35 text-base font-mono-tabular font-semibold text-amber-200 whitespace-nowrap shrink-0">
            {formatSecondsShort(selectedKeyframe.time)}
          </span>
        )}

        {selectedKeyframe && (
          <>
            <button
              type="button"
              onClick={() => onCopy(selectedKeyframe)}
              className="min-h-[40px] px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-base font-medium text-[#F3F4F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            >
              <ClipboardCopy className="w-4 h-4 text-sky-300" aria-hidden="true" />
              <span>Copiar</span>
            </button>

            <button
              type="button"
              onClick={() => onDuplicate(selectedKeyframe)}
              className="min-h-[40px] px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-base font-medium text-[#F3F4F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            >
              <CopyPlus className="w-4 h-4 text-cyan-300" aria-hidden="true" />
              <span>Duplicar</span>
            </button>
          </>
        )}

        {hasCopiedPose && canEditTrack && (
          <button
            type="button"
            onClick={onPaste}
            className="min-h-[40px] px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-base font-medium text-sky-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
            <span>Pegar</span>
          </button>
        )}

        {activeClip && (
          <button
            type="button"
            onClick={() => onTrimClip(cutTargetTime)}
            title="Cortar la animación hasta este segundo"
            className="min-h-[40px] px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-base font-medium text-[#F3F4F6] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            <Scissors className="w-4 h-4 text-violet-300" aria-hidden="true" />
            <span>Cortar</span>
          </button>
        )}

        {activeClip && (
          <button
            type="button"
            onClick={() => onDeleteClip(activeClip.id)}
            className="min-h-[40px] px-2.5 rounded-xl bg-rose-500/14 hover:bg-rose-500/24 border border-rose-400/35 text-base font-medium text-rose-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Eliminar clip</span>
          </button>
        )}

        {selectedKeyframe && (
          <button
            type="button"
            onClick={() => onDeleteKeyframe(selectedKeyframe)}
            className="min-h-[40px] px-2.5 rounded-xl bg-rose-600/22 hover:bg-rose-600/32 border border-rose-400/50 text-base font-semibold text-rose-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Borrar</span>
          </button>
        )}

        <button
          type="button"
          onClick={onDismissSelection}
          aria-label="Cerrar opciones de movimiento"
          className="ml-auto min-w-[40px] min-h-[40px] rounded-xl bg-white/6 hover:bg-white/12 text-[#9CA3AF] hover:text-white flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {!selectedKeyframe && (
        <p className="text-sm text-[#9CA3AF]">
          Toca un rombo keyframe o pulsa + para elegir el tipo de movimiento (Lineal, Normal o Editada).
        </p>
      )}

      {selectedKeyframe && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
          <span className="text-base font-medium text-[#9CA3AF] pr-1 shrink-0">Curva:</span>
          {CURVE_CHOICES.map((c) => {
            const active = activeCurve === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  onSetCurve(selectedKeyframe, c.id, c.id === 'edited' ? activeTension : undefined)
                }
                aria-pressed={active}
                className={`min-h-[38px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-base font-medium transition-colors cursor-pointer touch-manipulation ${
                  active
                    ? 'bg-cyan-500/22 border-cyan-400/75 text-cyan-100'
                    : 'bg-white/6 border-white/10 text-[#D1D5DB] hover:bg-white/12'
                }`}
              >
                <CurveGlyph mode={c.id} />
                <span>{c.label}</span>
              </button>
            );
          })}

          {activeCurve === 'edited' && (
            <label className="ml-auto flex items-center gap-2 min-w-[150px] flex-1 sm:flex-initial text-base text-[#D1D5DB]">
              <span className="shrink-0">Forma</span>
              <input
                type="range"
                min={0.15}
                max={0.95}
                step={0.05}
                value={activeTension}
                onChange={(e) => onSetCurve(selectedKeyframe, 'edited', Number(e.target.value))}
                className="flex-1 min-w-[80px] accent-cyan-400 cursor-pointer"
              />
              <span className="w-11 text-right font-mono-tabular text-cyan-200 shrink-0">
                {Math.round(activeTension * 100)}%
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
