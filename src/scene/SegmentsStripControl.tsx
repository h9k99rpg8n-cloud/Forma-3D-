import {CircleDashed, RotateCcw, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {
  clampPrimitiveSegments,
  getDefaultPrimitiveSegments,
  getObjectSegments,
  getSegmentsControlLabel,
  MAX_PRIMITIVE_SEGMENTS,
  MIN_PRIMITIVE_SEGMENTS,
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
  const currentSegments = getObjectSegments(selectedObject);
  const defaultSegments = getDefaultPrimitiveSegments(selectedObject.kind);
  const label = getSegmentsControlLabel(selectedObject.kind);
  const lowerLabel = label.toLowerCase();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(currentSegments));
  const latestSliderRef = useRef(currentSegments);

  useEffect(() => {
    latestSliderRef.current = currentSegments;
    if (!editing) setDraft(String(currentSegments));
  }, [currentSegments, editing, selectedObject.id]);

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

  const commitSlider = (rawValue: string) => {
    const parsed = Number(rawValue);
    const val = Number.isFinite(parsed)
      ? clampPrimitiveSegments(parsed, selectedObject.kind)
      : latestSliderRef.current;
    onCommitSegments(selectedObject.id, val);
  };

  return (
    <div
      role="region"
      aria-label={`${label} de ${selectedObject.name}`}
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto max-w-full rounded-full sm:rounded-2xl bg-[#141821]/92 border border-white/15 shadow-2xl px-2.5 py-1.5 backdrop-blur-md animate-forma-fade overflow-x-auto no-scrollbar"
    >
      <div className="flex items-center gap-2 min-w-max">
        <span className="inline-flex items-center gap-1.5 pl-1 text-base font-semibold text-teal-300">
          <CircleDashed className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>

        <input
          type="range"
          min={MIN_PRIMITIVE_SEGMENTS}
          max={MAX_PRIMITIVE_SEGMENTS}
          step={1}
          value={currentSegments}
          aria-label={`Cantidad de ${lowerLabel}`}
          onChange={(e) => {
            const next = Number(e.target.value);
            latestSliderRef.current = next;
            onPreviewSegments(selectedObject.id, next);
          }}
          onPointerUp={(e) => commitSlider((e.target as HTMLInputElement).value)}
          onPointerCancel={(e) => commitSlider((e.target as HTMLInputElement).value)}
          onTouchEnd={(e) => commitSlider((e.target as HTMLInputElement).value)}
          className="w-28 sm:w-36 accent-teal-400 cursor-pointer touch-pan-x"
        />

        <label className="flex items-center rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 focus-within:border-teal-400/70">
          <input
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            value={editing ? draft : String(currentSegments)}
            aria-label={`Número de ${lowerLabel}`}
            onFocus={() => {
              setEditing(true);
              setDraft(String(currentSegments));
            }}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
              setDraft(raw);
              const parsed = Number.parseInt(raw, 10);
              if (Number.isFinite(parsed) && parsed >= MIN_PRIMITIVE_SEGMENTS) {
                onPreviewSegments(selectedObject.id, parsed);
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
            className="w-[38px] bg-transparent text-center text-base font-mono-tabular font-semibold text-[#F3F4F6] focus:outline-none"
          />
        </label>

        {currentSegments !== defaultSegments && (
          <button
            type="button"
            onClick={() => onCommitSegments(selectedObject.id, defaultSegments)}
            aria-label={`Restablecer ${lowerLabel} a ${defaultSegments}`}
            title={`Restablecer a ${defaultSegments}`}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/12 text-[#D1D5DB] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label={`Cerrar ${lowerLabel}`}
          className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/12 text-[#D1D5DB] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
