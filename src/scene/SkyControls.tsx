import {AlertTriangle, Upload} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {SkySettings} from '../types/forma';
import {
  clampSkyStrength,
  MAX_SKY_STRENGTH,
  MIN_SKY_STRENGTH,
} from './skyDefaults';

export function SkyCustomSection(props: {
  sky: SkySettings;
  skyBusy: boolean;
  skyError: string | null;
  onPickFile: () => void;
}) {
  const {sky, skyBusy, skyError, onPickFile} = props;
  if (sky.preset !== 'custom' && !skyBusy && !skyError) return null;

  return (
    <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-semibold text-[#F3F4F6] truncate">
            {sky.customFileName || 'Cielo personalizado'}
          </p>
          <p className="text-base text-[#9CA3AF] leading-snug">
            Equirectangular 2:1 recomendada (Fotos o Archivos)
          </p>
        </div>
        <button
          type="button"
          disabled={skyBusy}
          onClick={onPickFile}
          className="min-h-[40px] px-3 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 text-base font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 touch-manipulation"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          {skyBusy ? 'Cargando…' : sky.customAssetId ? 'Cambiar' : 'Elegir'}
        </button>
      </div>

      {sky.customAspectWarning && sky.preset === 'custom' && (
        <p className="text-base text-amber-300 flex items-start gap-1.5 leading-snug">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-1" aria-hidden="true" />
          La imagen no es 2:1; se adaptó automáticamente al domo del cielo.
        </p>
      )}

      {skyError && (
        <p
          role="alert"
          className="text-base text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl px-3 py-2 leading-snug"
        >
          {skyError}
        </p>
      )}
    </div>
  );
}

export function SkyStrengthControl(props: {
  value: number;
  onPreview: (strength: number) => void;
  onCommit: (strength: number) => void;
}) {
  const {value, onPreview, onCommit} = props;
  const latestRef = useRef(value);
  latestRef.current = value;
  const [textVal, setTextVal] = useState(() => String(Number(value.toFixed(2))));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setTextVal(String(Number(value.toFixed(2))));
    }
  }, [value, editing]);

  const commitText = () => {
    setEditing(false);
    const parsed = Number(textVal.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      const next = clampSkyStrength(parsed);
      setTextVal(String(next));
      onCommit(next);
    } else {
      setTextVal(String(Number(value.toFixed(2))));
    }
  };

  return (
    <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="forma-sky-strength-num"
          className="text-base font-medium text-[#D1D5DB]"
        >
          Fuerza
        </label>
        <input
          id="forma-sky-strength-num"
          type="text"
          inputMode="decimal"
          value={textVal}
          onFocus={(e) => {
            setEditing(true);
            e.currentTarget.select();
          }}
          onChange={(e) => {
            setTextVal(e.target.value);
            const parsed = Number(e.target.value.replace(',', '.'));
            if (Number.isFinite(parsed)) {
              onPreview(clampSkyStrength(parsed));
            }
          }}
          onBlur={commitText}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            else if (e.key === 'Escape') {
              setEditing(false);
              setTextVal(String(Number(value.toFixed(2))));
              e.currentTarget.blur();
            }
          }}
          className="w-[74px] min-h-[38px] px-2 rounded-lg bg-[#0F131D] border border-white/15 text-right font-mono-tabular text-base font-semibold text-[#F3F4F6] focus:outline-none focus:border-sky-400"
        />
      </div>
      <input
        type="range"
        aria-label="Fuerza del cielo"
        min={MIN_SKY_STRENGTH}
        max={MAX_SKY_STRENGTH}
        step={0.05}
        value={value}
        onChange={(e) => {
          const next = clampSkyStrength(Number(e.target.value));
          latestRef.current = next;
          onPreview(next);
        }}
        onPointerUp={() => onCommit(latestRef.current)}
        onTouchEnd={() => onCommit(latestRef.current)}
        className="w-full accent-sky-400 cursor-pointer"
      />
    </div>
  );
}
