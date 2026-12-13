import {Flame, RotateCcw, Snowflake} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {
  clampColorTempK,
  COLOR_TEMP_PRESETS,
  DEFAULT_COLOR_TEMP_K,
  describeColorTempK,
  kelvinToHex,
  MAX_COLOR_TEMP_K,
  MIN_COLOR_TEMP_K,
} from './colorTemperature';
import {parseAxisNumber} from './transformMath';

interface LightTemperatureSectionProps {
  objectId: string;
  colorTemperatureK: number | undefined;
  onPreviewTemp: (objectId: string, kelvin: number | undefined) => void;
  onCommitTemp: (objectId: string, kelvin: number | undefined) => void;
}

export function LightTemperatureSection({
  objectId,
  colorTemperatureK,
  onPreviewTemp,
  onCommitTemp,
}: LightTemperatureSectionProps) {
  const activeKelvin = clampColorTempK(colorTemperatureK ?? DEFAULT_COLOR_TEMP_K);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(activeKelvin));
  const editingRef = useRef(false);
  const draftRef = useRef(String(activeKelvin));
  const startRef = useRef<number | undefined>(colorTemperatureK);
  const latestSliderRef = useRef(activeKelvin);
  latestSliderRef.current = activeKelvin;

  useEffect(() => {
    if (!editingRef.current) {
      setDraft(String(activeKelvin));
    }
  }, [activeKelvin, objectId]);

  const handleFocus = () => {
    const initial = String(activeKelvin);
    startRef.current = colorTemperatureK;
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
    const clamped = clampColorTempK(parsed);
    latestSliderRef.current = clamped;
    onPreviewTemp(objectId, clamped);
  };

  const handleBlur = () => {
    if (!editingRef.current) return;
    const parsed = parseAxisNumber(draftRef.current);
    editingRef.current = false;
    setEditing(false);
    if (parsed === null) {
      onPreviewTemp(objectId, startRef.current);
      return;
    }
    onCommitTemp(objectId, clampColorTempK(parsed));
  };

  const commitSlider = () => {
    onCommitTemp(objectId, clampColorTempK(latestSliderRef.current));
  };

  const previewHex = kelvinToHex(activeKelvin);
  const desc = describeColorTempK(activeKelvin);
  const hasTempActive = typeof colorTemperatureK === 'number';

  return (
    <section className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-[#F3F4F6] leading-tight">
            Kelvin
          </h3>
          <p className={`text-base font-medium truncate leading-snug ${desc.toneClass}`}>
            {hasTempActive ? desc.label : 'Neutra (usa color base)'}
          </p>
        </div>

        <label className="flex items-center gap-1.5 rounded-xl bg-[#0F131D] border border-white/15 px-2.5 py-1.5 focus-within:border-amber-400/80 shrink-0">
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
            style={{backgroundColor: previewHex}}
            aria-hidden="true"
          />
          <input
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            value={editing ? draft : String(activeKelvin)}
            aria-label="Temperatura de color en Kelvin"
            onFocus={handleFocus}
            onChange={(e) => handleTextChange(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              else if (e.key === 'Escape') {
                e.stopPropagation();
                editingRef.current = false;
                setEditing(false);
                onPreviewTemp(objectId, startRef.current);
                e.currentTarget.blur();
              }
            }}
            className="w-[64px] bg-transparent text-right font-mono-tabular text-base font-semibold text-[#F3F4F6] focus:outline-none"
          />
          <span className="text-base font-semibold text-[#9CA3AF]">K</span>
        </label>
      </div>

      <div className="flex items-center gap-2">
        <Flame className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
        <div className="flex-1 flex flex-col gap-1.5">
          <div
            className="h-2 rounded-full opacity-90"
            style={{
              background:
                'linear-gradient(90deg, #FF7A26 0%, #FFB56B 28%, #FFF7EC 58%, #CFE2FF 100%)',
            }}
            aria-hidden="true"
          />
          <input
            type="range"
            min={MIN_COLOR_TEMP_K}
            max={MAX_COLOR_TEMP_K}
            step={50}
            value={activeKelvin}
            aria-label="Deslizador de temperatura cálida o fría"
            onChange={(e) => {
              const next = clampColorTempK(Number(e.target.value));
              latestSliderRef.current = next;
              onPreviewTemp(objectId, next);
            }}
            onPointerUp={commitSlider}
            onPointerCancel={commitSlider}
            onTouchEnd={commitSlider}
            onKeyUp={commitSlider}
            className="w-full accent-amber-300 cursor-pointer"
          />
        </div>
        <Snowflake className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {COLOR_TEMP_PRESETS.map((preset) => {
          const active =
            hasTempActive && Math.abs(colorTemperatureK - preset.kelvin) <= 120;
          return (
            <button
              key={preset.kelvin}
              type="button"
              onClick={() => onCommitTemp(objectId, preset.kelvin)}
              className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-base font-semibold flex flex-col items-center justify-center leading-tight transition-colors cursor-pointer touch-manipulation ${
                active
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-[#0F131D] border-white/12 text-[#D1D5DB] hover:bg-[#1E2534]'
              }`}
            >
              <span className="truncate">{preset.label}</span>
              <span className="text-xs font-mono-tabular text-[#9CA3AF]">
                {preset.kelvin}K
              </span>
            </button>
          );
        })}
      </div>

      {hasTempActive && (
        <button
          type="button"
          onClick={() => onCommitTemp(objectId, undefined)}
          className="w-full min-h-[44px] rounded-xl bg-[#0F131D] border border-white/12 px-3 text-base font-medium text-[#D1D5DB] hover:bg-[#1E2534] flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
        >
          <RotateCcw className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
          <span>Quitar tinte Kelvin (solo color)</span>
        </button>
      )}
    </section>
  );
}
