import {PointerEvent, useEffect, useRef, useState} from 'react';
import {
  clampNumber,
  formatAxisDisplay,
  MAX_SUN_ELEVATION,
  MIN_SUN_ELEVATION,
  parseAxisNumber,
} from './transformMath';

const PRESETS = [
  {deg: 10, label: 'Atardecer'},
  {deg: 45, label: 'Tarde'},
  {deg: 90, label: 'Mediodía'},
];

export function SunElevationControl(props: {
  value: number;
  onPreview: (deg: number) => void;
  onCommit: (deg: number) => void;
}) {
  const {value, onPreview, onCommit} = props;
  const arcRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const latestRef = useRef(value);
  latestRef.current = value;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const editingRef = useRef(false);
  const startValRef = useRef(value);

  useEffect(() => {
    if (!editingRef.current) setDraft(formatAxisDisplay(value, 0));
  }, [value]);

  const clamped = clampNumber(value, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1);
  const rad = (clamped * Math.PI) / 180;
  const cx = 80;
  const cy = 74;
  const r = 56;
  const sunX = cx - Math.cos(rad) * r;
  const sunY = cy - Math.sin(rad) * r;

  const computeFromPointer = (clientX: number, clientY: number): number => {
    const el = arcRef.current;
    if (!el) return latestRef.current;
    const rect = el.getBoundingClientRect();
    const ox = rect.left + rect.width * 0.5;
    const oy = rect.top + rect.height * (cy / 86);
    const dx = ox - clientX;
    const dy = Math.max(0, oy - clientY);
    const deg = (Math.atan2(dy, Math.max(0.001, dx)) * 180) / Math.PI;
    return clampNumber(deg, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1);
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
    <div className="rounded-xl bg-[#0F131D] border border-amber-400/30 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-amber-300">Elevación del sol</p>
          <p className="text-base text-[#9CA3AF] leading-snug">
            De atardecer bajo a mediodía vertical
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#181E2B] border border-white/15 px-2.5 py-1 focus-within:border-amber-400/80 shrink-0">
          <input
            type="text"
            inputMode="decimal"
            value={editing ? draft : formatAxisDisplay(clamped, 0)}
            aria-label="Elevación del sol en grados"
            onFocus={() => {
              editingRef.current = true;
              startValRef.current = clamped;
              setEditing(true);
              setDraft(formatAxisDisplay(clamped, 0));
            }}
            onChange={(e) => {
              setDraft(e.target.value);
              const parsed = parseAxisNumber(e.target.value);
              if (parsed !== null) onPreview(clampNumber(parsed, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1));
            }}
            onBlur={() => {
              editingRef.current = false;
              setEditing(false);
              const parsed = parseAxisNumber(draft);
              if (parsed === null) onPreview(startValRef.current);
              else onCommit(clampNumber(parsed, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1));
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            className="w-[48px] bg-transparent text-right font-mono-tabular text-base font-semibold text-[#F3F4F6] focus:outline-none"
          />
          <span className="text-base font-semibold text-[#9CA3AF]">°</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div
          ref={arcRef}
          role="slider"
          aria-label="Arco de elevación del sol"
          aria-valuemin={MIN_SUN_ELEVATION}
          aria-valuemax={MAX_SUN_ELEVATION}
          aria-valuenow={clamped}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointer}
          onPointerCancel={finishPointer}
          className="w-[160px] h-[86px] shrink-0 touch-none cursor-grab active:cursor-grabbing select-none"
        >
          <svg viewBox="0 0 160 86" className="w-full h-full">
            <line x1="16" y1={cy} x2="144" y2={cy} stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx} ${cy - r}`}
              fill="none"
              stroke="rgba(250, 204, 21, 0.35)"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line x1={cx} y1={cy} x2={sunX} y2={sunY} stroke="rgba(250,204,21,0.5)" strokeWidth="2" strokeDasharray="3 3" />
            <circle cx={sunX} cy={sunY} r="9" fill="#FACC15" stroke="#0F131D" strokeWidth="2.5" />
          </svg>
        </div>

        <div className="flex-1 flex flex-col gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.deg}
              type="button"
              onClick={() => onCommit(preset.deg)}
              className={`min-h-[38px] px-2.5 rounded-xl border text-base font-semibold text-left cursor-pointer ${
                Math.abs(clamped - preset.deg) < 2
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-[#181E2B] border-white/10 text-[#D1D5DB] hover:bg-[#1E2534]'
              }`}
            >
              {preset.deg}° {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
