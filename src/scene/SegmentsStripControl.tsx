import {CircleDashed, Minus, Plus, RotateCcw, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {
  clampPrimitiveSegments,
  getObjectSegments,
  getPrimitiveSegmentBounds,
  getSegmentsControlLabel,
} from './primitiveSegments';
import {stopSceneEventBleed} from './usePopoverHost';

interface SegmentsStripControlProps {
  selectedObject: SceneObjectRecord;
  onPreviewSegments: (objectId: string, segments: number) => void;
  onCommitSegments: (objectId: string, segments: number) => void;
  onClose: () => void;
}

export function SegmentsStripControl({
  selectedObject,
  onPreviewSegments,
  onCommitSegments,
  onClose,
}: SegmentsStripControlProps) {
  const bounds = getPrimitiveSegmentBounds(selectedObject.kind);
  const currentSegments = getObjectSegments(selectedObject);
  const label = getSegmentsControlLabel(selectedObject.kind);
  const lowerLabel = label.toLowerCase();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(currentSegments));

  useEffect(() => {
    if (!editing) setDraft(String(currentSegments));
  }, [currentSegments, editing, selectedObject.id]);

  const applySteppedValue = (nextRaw: number) => {
    const next = clampPrimitiveSegments(nextRaw, selectedObject.kind);
    setEditing(false);
    setDraft(String(next));
    onCommitSegments(selectedObject.id, next);
  };

  const commitDraft = () => {
    setEditing(false);
    const parsed = Number.parseInt(draft.trim(), 10);
    if (!Number.isFinite(parsed)) {
      setDraft(String(currentSegments));
      onCommitSegments(selectedObject.id, currentSegments);
      return;
    }
    const clamped = clampPrimitiveSegments(parsed, selectedObject.kind);
    setDraft(String(clamped));
    onCommitSegments(selectedObject.id, clamped);
  };

  return (
    <div
      role="region"
      aria-label={`${label} de ${selectedObject.name}`}
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto max-w-[calc(100vw-24px)] rounded-2xl bg-[#141821]/94 border border-white/15 shadow-2xl px-2.5 py-2 backdrop-blur-md animate-forma-fade"
    >
      <div className="flex items-center gap-2 flex-wrap justify-center">
        <span className="inline-flex items-center gap-1.5 text-base font-semibold text-teal-300">
          <CircleDashed className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{label}</span>
          <span className="hidden sm:inline text-base font-normal text-[#9CA3AF]">
            ({bounds.min}–{bounds.max})
          </span>
        </span>

        <div className="inline-flex items-center gap-1 rounded-xl bg-white/5 border border-white/10 p-0.5">
          <button
            type="button"
            disabled={currentSegments <= bounds.min}
            onClick={() => applySteppedValue(currentSegments - 1)}
            aria-label={`Disminuir ${lowerLabel}`}
            className="min-w-[44px] min-h-[44px] rounded-lg hover:bg-white/10 disabled:opacity-35 text-[#E5E7EB] flex items-center justify-center cursor-pointer touch-manipulation"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>

          <input
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            value={editing ? draft : String(currentSegments)}
            aria-label={`Número exacto de ${lowerLabel}`}
            onFocus={(e) => {
              setEditing(true);
              setDraft(String(currentSegments));
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
              setDraft(raw);
              const parsed = Number.parseInt(raw, 10);
              if (Number.isFinite(parsed) && parsed >= bounds.min) {
                onPreviewSegments(
                  selectedObject.id,
                  clampPrimitiveSegments(parsed, selectedObject.kind)
                );
              }
            }}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              else if (e.key === 'Escape') {
                e.stopPropagation();
                setEditing(false);
                setDraft(String(currentSegments));
                onCommitSegments(selectedObject.id, currentSegments);
                e.currentTarget.blur();
              }
            }}
            className="w-12 h-11 bg-transparent text-center text-base font-mono-tabular font-semibold text-[#F3F4F6] focus:outline-none"
          />

          <button
            type="button"
            disabled={currentSegments >= bounds.max}
            onClick={() => applySteppedValue(currentSegments + 1)}
            aria-label={`Aumentar ${lowerLabel}`}
            className="min-w-[44px] min-h-[44px] rounded-lg hover:bg-white/10 disabled:opacity-35 text-[#E5E7EB] flex items-center justify-center cursor-pointer touch-manipulation"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {currentSegments !== bounds.defaultValue && (
          <button
            type="button"
            onClick={() => applySteppedValue(bounds.defaultValue)}
            aria-label={`Restablecer ${lowerLabel} a ${bounds.defaultValue}`}
            title={`Restablecer a ${bounds.defaultValue}`}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 hover:bg-white/12 text-[#D1D5DB] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label={`Cerrar ${lowerLabel}`}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 hover:bg-white/12 text-[#D1D5DB] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
