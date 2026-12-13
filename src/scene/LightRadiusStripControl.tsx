import {CircleDot} from 'lucide-react';
import {PointerEvent, useRef} from 'react';
import {clampNumber, formatAxisDisplay, MAX_LIGHT_RADIUS, MIN_LIGHT_RADIUS} from './transformMath';

interface LightRadiusStripControlProps {
  objectId: string;
  radiusValue: number;
  isEditing: boolean;
  draftText: string;
  onFocus: () => void;
  onChangeText: (raw: string) => void;
  onBlur: () => void;
  onCancelEdit: () => void;
  onPreviewRadius: (val: number) => void;
  onCommitRadius: (objectId: string, values: [number, number, number]) => void;
}

export function LightRadiusStripControl({
  objectId,
  radiusValue,
  isEditing,
  draftText,
  onFocus,
  onChangeText,
  onBlur,
  onCancelEdit,
  onPreviewRadius,
  onCommitRadius,
}: LightRadiusStripControlProps) {
  const clamped = clampNumber(radiusValue, MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startRadius: number;
    latestRadius: number;
  } | null>(null);

  const handleIconPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startRadius: clamped,
      latestRadius: clamped,
    };
  };

  const handleIconPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.startX;
    const next = clampNumber(
      drag.startRadius + dx * 0.025,
      MIN_LIGHT_RADIUS,
      MAX_LIGHT_RADIUS,
      2
    );
    drag.latestRadius = next;
    onPreviewRadius(next);
  };

  const finishIconDrag = (e: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (cancelled) {
      onPreviewRadius(drag.startRadius);
    } else {
      onCommitRadius(objectId, [drag.latestRadius, drag.latestRadius, drag.latestRadius]);
    }
  };

  const commitSliderVal = (raw: string) => {
    const v = clampNumber(Number(raw), MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2);
    onCommitRadius(objectId, [v, v, v]);
  };

  return (
    <div className="flex items-center gap-1.5 px-1">
      <button
        type="button"
        aria-label="Arrastra el icono para ajustar el radio"
        title="Arrastra izquierda/derecha para ajustar el radio"
        onPointerDown={handleIconPointerDown}
        onPointerMove={handleIconPointerMove}
        onPointerUp={(e) => finishIconDrag(e, false)}
        onPointerCancel={(e) => finishIconDrag(e, true)}
        className="w-7 h-7 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 touch-none cursor-ew-resize active:scale-[0.94] select-none"
      >
        <CircleDot className="w-4 h-4" aria-hidden="true" />
      </button>

      <input
        type="range"
        min={MIN_LIGHT_RADIUS}
        max={MAX_LIGHT_RADIUS}
        step={0.05}
        value={clamped}
        aria-label="Radio de luz"
        onChange={(e) => onPreviewRadius(Number(e.target.value))}
        onPointerUp={(e) => commitSliderVal((e.target as HTMLInputElement).value)}
        onPointerCancel={(e) => commitSliderVal((e.target as HTMLInputElement).value)}
        onTouchEnd={(e) => commitSliderVal((e.target as HTMLInputElement).value)}
        className="w-20 sm:w-28 accent-amber-400 cursor-pointer"
      />

      <label className="flex items-center gap-1 rounded-full bg-white/5 border border-white/8 px-2.5 py-0.5 focus-within:border-amber-400/70">
        <span className="text-sm font-bold text-amber-300">R</span>
        <input
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          value={isEditing ? draftText : formatAxisDisplay(radiusValue, 2)}
          aria-label="Radio"
          onFocus={onFocus}
          onChange={(e) => onChangeText(e.target.value)}
          onBlur={onBlur}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            else if (e.key === 'Escape') {
              e.stopPropagation();
              onCancelEdit();
              e.currentTarget.blur();
            }
          }}
          className="w-[56px] bg-transparent text-center text-base font-mono-tabular font-medium text-[#F3F4F6] focus:outline-none"
        />
      </label>
    </div>
  );
}
