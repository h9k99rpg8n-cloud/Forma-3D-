import {RotateCw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';

interface RadialAngleDialProps {
  value: number;
  title?: string;
  hint?: string;
  ariaLabel: string;
  inputAriaLabel: string;
  accentHex?: string;
  onPreview: (deg: number) => void;
  onCommit: (deg: number) => void;
}

export function normalizeDialDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  return Math.round(wrapped * 10) / 10;
}

export function RadialAngleDial({
  value,
  title = 'Rotación',
  hint = 'Gira el aro o escribe grados (0°–360°).',
  ariaLabel,
  inputAriaLabel,
  accentHex = '#38BDF8',
  onPreview,
  onCommit,
}: RadialAngleDialProps) {
  const dialRef = useRef<SVGSVGElement | null>(null);
  const latestRef = useRef(value);
  latestRef.current = value;
  const [textVal, setTextVal] = useState(() => String(Math.round(value)));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setTextVal(String(Math.round(value)));
    }
  }, [value, editing]);

  const computeDegFromPointer = (clientX: number, clientY: number): number => {
    const svg = dialRef.current;
    if (!svg) return latestRef.current;
    const rect = svg.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const rad = Math.atan2(dx, -dy);
    return normalizeDialDeg((rad * 180) / Math.PI);
  };

  const rad = (value * Math.PI) / 180;
  const knobX = 32 + Math.sin(rad) * 21;
  const knobY = 32 - Math.cos(rad) * 21;

  const commitText = () => {
    setEditing(false);
    const parsed = Number(textVal.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      const next = normalizeDialDeg(parsed);
      setTextVal(String(Math.round(next)));
      onCommit(next);
    } else {
      setTextVal(String(Math.round(value)));
    }
  };

  return (
    <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 flex items-center gap-3">
      <svg
        ref={dialRef}
        viewBox="0 0 64 64"
        role="slider"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(value)}
        tabIndex={0}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          const next = computeDegFromPointer(e.clientX, e.clientY);
          latestRef.current = next;
          onPreview(next);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const next = computeDegFromPointer(e.clientX, e.clientY);
          latestRef.current = next;
          onPreview(next);
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
            onCommit(latestRef.current);
          }
        }}
        onPointerCancel={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
            onCommit(latestRef.current);
          }
        }}
        className="w-16 h-16 shrink-0 touch-none cursor-grab active:cursor-grabbing select-none"
      >
        <circle cx="32" cy="32" r="25" fill="#0F131D" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
        <line x1="32" y1="32" x2={knobX} y2={knobY} stroke={accentHex} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="32" cy="32" r="3" fill="#94A3B8" />
        <circle cx={knobX} cy={knobY} r="5" fill={accentHex} stroke="#0B0D12" strokeWidth="1.5" />
      </svg>

      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-medium text-[#D1D5DB] flex items-center gap-1.5">
            <RotateCw className="w-4 h-4 shrink-0" style={{color: accentHex}} aria-hidden="true" />
            {title}
          </span>
          <div className="flex items-center gap-1">
            <input
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              aria-label={inputAriaLabel}
              value={textVal}
              onFocus={(e) => {
                setEditing(true);
                e.currentTarget.select();
              }}
              onChange={(e) => {
                setTextVal(e.target.value);
                const parsed = Number(e.target.value.replace(',', '.'));
                if (Number.isFinite(parsed)) onPreview(normalizeDialDeg(parsed));
              }}
              onBlur={commitText}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                else if (e.key === 'Escape') {
                  setEditing(false);
                  setTextVal(String(Math.round(value)));
                  e.currentTarget.blur();
                }
              }}
              className="w-[74px] min-h-[38px] px-2 rounded-lg bg-[#0F131D] border border-white/15 text-right font-mono-tabular text-base font-semibold text-[#F3F4F6] focus:outline-none focus:border-sky-400"
            />
            <span className="text-base text-[#9CA3AF] font-semibold">°</span>
          </div>
        </div>
        <p className="text-sm text-[#9CA3AF] leading-snug">{hint}</p>
      </div>
    </div>
  );
}
