import {PointerEvent, useRef} from 'react';
import {clampNumber, MAX_SUN_ANGLE, MIN_SUN_ANGLE} from './transformMath';

interface SunAngleWheelProps {
  value: number;
  onPreview: (angle: number) => void;
  onCommit: (angle: number) => void;
}

const PRESETS = [1, 5, 18, 35];

export function SunAngleWheel({value, onPreview, onCommit}: SunAngleWheelProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const latestRef = useRef(value);
  latestRef.current = value;

  const angleRatio = (clampNumber(value, MIN_SUN_ANGLE, MAX_SUN_ANGLE, 1) - MIN_SUN_ANGLE) / (MAX_SUN_ANGLE - MIN_SUN_ANGLE);
  const theta = -Math.PI / 2 + angleRatio * Math.PI * 1.75;
  const knobX = 48 + Math.cos(theta) * 34;
  const knobY = 48 + Math.sin(theta) * 34;

  const computeFromPointer = (clientX: number, clientY: number): number => {
    const el = wheelRef.current;
    if (!el) return latestRef.current;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let rad = Math.atan2(clientY - cy, clientX - cx) + Math.PI / 2;
    if (rad < 0) rad += Math.PI * 2;
    const norm = Math.min(1, Math.max(0, rad / (Math.PI * 1.75)));
    return clampNumber(
      MIN_SUN_ANGLE + norm * (MAX_SUN_ANGLE - MIN_SUN_ANGLE),
      MIN_SUN_ANGLE,
      MAX_SUN_ANGLE,
      1
    );
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    const next = computeFromPointer(e.clientX, e.clientY);
    latestRef.current = next;
    onPreview(next);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    const next = computeFromPointer(e.clientX, e.clientY);
    latestRef.current = next;
    onPreview(next);
  };

  const finishPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    onCommit(latestRef.current);
  };

  return (
    <div className="rounded-xl bg-[#0F131D] border border-amber-400/30 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-amber-300">Ángulo del sol</p>
          <p className="text-[11px] text-[#9CA3AF]">
            Arrastra la ruedita amarilla (suaviza sombra)
          </p>
        </div>
        <span className="font-mono-tabular text-sm font-bold text-amber-300">
          {value.toFixed(1)}°
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div
          ref={wheelRef}
          role="slider"
          aria-label="Ruedita de ángulo del sol"
          aria-valuemin={MIN_SUN_ANGLE}
          aria-valuemax={MAX_SUN_ANGLE}
          aria-valuenow={value}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointer}
          onPointerCancel={finishPointer}
          className="relative w-24 h-24 shrink-0 touch-none cursor-grab active:cursor-grabbing select-none"
        >
          <svg viewBox="0 0 96 96" className="w-full h-full">
            <circle
              cx="48"
              cy="48"
              r="34"
              fill="none"
              stroke="rgba(250, 204, 21, 0.22)"
              strokeWidth="8"
            />
            <circle
              cx="48"
              cy="48"
              r={10 + angleRatio * 14}
              fill="rgba(250, 204, 21, 0.16)"
              stroke="#FACC15"
              strokeWidth="1.5"
            />
            <circle cx={knobX} cy={knobY} r="7.5" fill="#FACC15" stroke="#0F131D" strokeWidth="2" />
          </svg>
        </div>

        <div className="flex-1 grid grid-cols-2 gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onCommit(preset)}
              className={`min-h-[38px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                Math.abs(value - preset) < 0.3
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-[#181E2B] border-white/10 text-[#D1D5DB] hover:bg-[#1E2534]'
              }`}
            >
              {preset}°
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
