import {Check, Palette} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {BASE_COLOR_PALETTE, normalizeHexColor} from './transformMath';

interface PropertiesColorSectionProps {
  objectId: string;
  colorHex: string;
  onPreviewColor: (objectId: string, hex: string) => void;
  onCommitColor: (objectId: string, nextHex: string, prevHex: string) => void;
}

export function PropertiesColorSection({
  objectId,
  colorHex,
  onPreviewColor,
  onCommitColor,
}: PropertiesColorSectionProps) {
  const normalized = normalizeHexColor(colorHex);
  const [liveHex, setLiveHex] = useState(normalized);
  const sessionRef = useRef<{
    objectId: string;
    startHex: string;
    latestHex: string;
  } | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const flushPendingPickerCommit = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const session = sessionRef.current;
    sessionRef.current = null;
    if (session && session.latestHex !== session.startHex) {
      onCommitColor(session.objectId, session.latestHex, session.startHex);
    }
  }, [onCommitColor]);

  useEffect(() => {
    setLiveHex(normalized);
  }, [normalized, objectId]);

  useEffect(() => {
    return () => {
      flushPendingPickerCommit();
    };
  }, [objectId, flushPendingPickerCommit]);

  const handlePaletteSelect = (hex: string) => {
    flushPendingPickerCommit();
    const target = normalizeHexColor(hex);
    if (target === normalized) return;
    setLiveHex(target);
    onCommitColor(objectId, target, normalized);
  };

  const handlePickerStart = () => {
    if (!sessionRef.current || sessionRef.current.objectId !== objectId) {
      sessionRef.current = {
        objectId,
        startHex: normalized,
        latestHex: normalized,
      };
    }
  };

  const handlePickerChange = (rawHex: string) => {
    const next = normalizeHexColor(rawHex);
    if (!sessionRef.current || sessionRef.current.objectId !== objectId) {
      sessionRef.current = {
        objectId,
        startHex: normalized,
        latestHex: next,
      };
    } else {
      sessionRef.current.latestHex = next;
    }
    setLiveHex(next);
    onPreviewColor(objectId, next);

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      flushPendingPickerCommit();
    }, 650);
  };

  const matchedName =
    BASE_COLOR_PALETTE.find((item) => item.hex === liveHex)?.name ??
    'Personalizado';

  return (
    <section className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-[#F3F4F6]">Color</h3>
        <div className="flex items-center gap-2 text-base text-[#D1D5DB]">
          <span
            className="w-4 h-4 rounded-md border border-white/25 shrink-0"
            style={{backgroundColor: liveHex}}
            aria-hidden="true"
          />
          <span>{matchedName}</span>
          <span className="font-mono-tabular text-sm text-[#9CA3AF]">{liveHex}</span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2">
        {BASE_COLOR_PALETTE.map((swatch) => {
          const active = liveHex === swatch.hex;
          const darkSwatch = swatch.hex === '#111827' || swatch.hex === '#4B5563';
          return (
            <button
              key={swatch.hex}
              type="button"
              onClick={() => handlePaletteSelect(swatch.hex)}
              aria-label={`Color ${swatch.name}`}
              aria-pressed={active}
              className={`min-h-[44px] rounded-xl border flex items-center justify-center transition-all active:scale-[0.94] cursor-pointer touch-manipulation ${
                active
                  ? 'border-white ring-2 ring-blue-500/80'
                  : 'border-white/20 hover:border-white/45'
              }`}
              style={{backgroundColor: swatch.hex}}
            >
              {active && (
                <Check
                  className={`w-4 h-4 drop-shadow ${darkSwatch ? 'text-white' : 'text-[#0B0D12]'}`}
                  strokeWidth={3}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <label className="relative min-h-[48px] px-3.5 rounded-xl bg-[#0F131D] border border-white/15 flex items-center justify-between gap-3 text-base font-semibold text-[#F3F4F6] hover:bg-[#1E2534] active:scale-[0.98] transition-all cursor-pointer touch-manipulation">
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-6 h-6 rounded-lg border border-white/25 shrink-0"
            style={{backgroundColor: liveHex}}
            aria-hidden="true"
          />
          <span className="truncate">Color personalizado</span>
        </span>
        <Palette className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        <input
          type="color"
          value={liveHex}
          aria-label="Selector de color personalizado"
          onFocus={handlePickerStart}
          onClick={handlePickerStart}
          onInput={(e) =>
            handlePickerChange((e.target as HTMLInputElement).value)
          }
          onChange={(e) => handlePickerChange(e.target.value)}
          onBlur={flushPendingPickerCommit}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </label>
    </section>
  );
}
