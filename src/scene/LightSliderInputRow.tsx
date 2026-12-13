import {useEffect, useRef, useState} from 'react';
import {clampNumber, formatAxisDisplay, parseAxisNumber} from './transformMath';

interface LightSliderInputRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  unit?: string;
  accentClass?: string;
  onPreview: (value: number) => void;
  onCommit: (value: number) => void;
}

export function LightSliderInputRow({
  label,
  value,
  min,
  max,
  step,
  decimals = 2,
  unit = '',
  accentClass = 'accent-amber-400',
  onPreview,
  onCommit,
}: LightSliderInputRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const editingRef = useRef(false);
  const draftRef = useRef('');
  const startValueRef = useRef(value);
  const latestRangeRef = useRef(value);
  latestRangeRef.current = value;

  useEffect(() => {
    if (!editingRef.current) {
      setDraft(formatAxisDisplay(value, decimals));
    }
  }, [value, decimals]);

  const handleFocus = () => {
    const initial = formatAxisDisplay(value, decimals);
    startValueRef.current = value;
    editingRef.current = true;
    draftRef.current = initial;
    setEditing(true);
    setDraft(initial);
  };

  const handleTextChange = (raw: string) => {
    draftRef.current = raw;
    setDraft(raw);
    const parsed = parseAxisNumber(raw);
    if (parsed === null) return;
    const clamped = clampNumber(parsed, min, max, decimals);
    latestRangeRef.current = clamped;
    onPreview(clamped);
  };

  const handleBlur = () => {
    if (!editingRef.current) return;
    const parsed = parseAxisNumber(draftRef.current);
    editingRef.current = false;
    setEditing(false);
    if (parsed === null) {
      onPreview(startValueRef.current);
      return;
    }
    const clamped = clampNumber(parsed, min, max, decimals);
    onCommit(clamped);
  };

  const commitRange = () => {
    onCommit(clampNumber(latestRangeRef.current, min, max, decimals));
  };

  const sliderVal = clampNumber(value, min, max, decimals);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-base">
        <label htmlFor={`light-num-${label}`} className="font-medium text-[#D1D5DB] truncate">
          {label}
        </label>
        <div className="flex items-center gap-1 rounded-xl bg-[#0F131D] border border-white/15 px-2.5 py-1 focus-within:border-amber-400/80 shrink-0">
          <input
            id={`light-num-${label}`}
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            value={editing ? draft : formatAxisDisplay(value, decimals)}
            aria-label={`${label} (valor numérico)`}
            onFocus={handleFocus}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              else if (e.key === 'Escape') {
                e.stopPropagation();
                editingRef.current = false;
                setEditing(false);
                onPreview(startValueRef.current);
                e.currentTarget.blur();
              }
            }}
            className="w-[68px] bg-transparent text-right font-mono-tabular text-base font-semibold text-[#F3F4F6] focus:outline-none"
          />
          {unit && (
            <span className="text-base font-medium text-[#9CA3AF] select-none">
              {unit.trim()}
            </span>
          )}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={sliderVal}
        aria-label={label}
        onChange={(e) => {
          const next = clampNumber(Number(e.target.value), min, max, decimals);
          latestRangeRef.current = next;
          onPreview(next);
        }}
        onPointerUp={commitRange}
        onPointerCancel={commitRange}
        onTouchEnd={commitRange}
        onKeyUp={commitRange}
        className={`w-full ${accentClass} cursor-pointer`}
      />
    </div>
  );
}
