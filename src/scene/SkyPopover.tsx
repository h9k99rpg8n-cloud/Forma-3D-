import {
  CircleSlash,
  CloudSun,
  ImagePlus,
  MoonStar,
  Sun,
  Sunrise,
  X,
} from 'lucide-react';
import {CSSProperties, useEffect, useRef} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {SkyPresetKind, SkySettings} from '../types/forma';
import {SkyCustomSection, SkyStrengthControl} from './SkyControls';
import {SkyRotationDial} from './SkyRotationDial';
import {stopSceneEventBleed} from './usePopoverHost';

interface SkyPopoverProps {
  open: boolean;
  sky: SkySettings;
  skyBusy: boolean;
  skyError: string | null;
  onClose: () => void;
  onSelectPreset: (preset: SkyPresetKind) => void;
  onPreviewSky: (patch: Partial<SkySettings>) => void;
  onCommitSky: (patch: Partial<SkySettings>, explicitLabel?: string) => void;
  onImportCustomSky: (file: File) => void;
  onClearError: () => void;
}

const PRESET_OPTIONS: Array<{
  id: SkyPresetKind;
  label: string;
  Icon: typeof Sun;
  swatchClass: string;
}> = [
  {
    id: 'day',
    label: 'Día',
    Icon: Sun,
    swatchClass: 'from-sky-400 via-sky-200 to-slate-500',
  },
  {
    id: 'warm',
    label: 'Cálido',
    Icon: Sunrise,
    swatchClass: 'from-indigo-900 via-amber-400 to-stone-700',
  },
  {
    id: 'night',
    label: 'Noche',
    Icon: MoonStar,
    swatchClass: 'from-slate-950 via-blue-950 to-slate-900',
  },
  {
    id: 'custom',
    label: 'Personalizado',
    Icon: ImagePlus,
    swatchClass: 'from-violet-500/40 via-sky-500/40 to-emerald-500/40',
  },
  {
    id: 'none',
    label: 'Ninguno',
    Icon: CircleSlash,
    swatchClass: 'from-[#1D2026] to-[#1D2026]',
  },
];

export function SkyPopover({
  open,
  sky,
  skyBusy,
  skyError,
  onClose,
  onSelectPreset,
  onPreviewSky,
  onCommitSky,
  onImportCustomSky,
  onClearError,
}: SkyPopoverProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {mounted, closing} = useAnimatedPresence(open, true, 150);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  const openFilePicker = () => {
    onClearError();
    fileInputRef.current?.click();
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-transparent touch-none ${closing ? 'pointer-events-none' : ''}`}
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label="Cielo de la escena"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{'--popover-max': '430px'} as CSSProperties}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CloudSun className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate">
                  Cielo y entorno
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  Fondo equirectangular e iluminación
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Cielo"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer touch-manipulation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void onImportCustomSky(file);
            }}
          />

          <div className="grid grid-cols-5 gap-1.5">
            {PRESET_OPTIONS.map((opt) => {
              const active = sky.preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={skyBusy}
                  onClick={() => {
                    if (opt.id === 'custom' && !sky.customAssetId) {
                      openFilePicker();
                      return;
                    }
                    onSelectPreset(opt.id);
                  }}
                  aria-pressed={active}
                  className={`min-h-[68px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation ${
                    active
                      ? 'bg-sky-500/18 border-sky-400 text-sky-200'
                      : 'bg-[#181E2B] border-white/10 text-[#D1D5DB] hover:bg-white/8'
                  }`}
                >
                  <span
                    className={`w-6 h-4 rounded-md bg-gradient-to-b ${opt.swatchClass} border border-white/20 flex items-center justify-center`}
                    aria-hidden="true"
                  >
                    <opt.Icon className="w-3 h-3 text-white drop-shadow" />
                  </span>
                  <span className="text-base font-medium leading-tight text-center truncate max-w-full">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          <SkyCustomSection
            sky={sky}
            skyBusy={skyBusy}
            skyError={skyError}
            onPickFile={openFilePicker}
          />

          {sky.preset !== 'none' && (
            <div className="space-y-2.5">
              <SkyStrengthControl
                value={sky.strength}
                onPreview={(strength) => onPreviewSky({strength})}
                onCommit={(strength) => onCommitSky({strength}, 'Fuerza del cielo')}
              />

              <SkyRotationDial
                value={sky.rotationDeg}
                onPreview={(deg) => onPreviewSky({rotationDeg: deg})}
                onCommit={(deg) => onCommitSky({rotationDeg: deg}, 'Rotación del cielo')}
              />

              <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-[#F3F4F6]">
                    Iluminar con el cielo
                  </p>
                  <p className="text-base text-[#9CA3AF] leading-snug">
                    {sky.illuminate
                      ? 'El cielo alumbra objetos y reflejos'
                      : 'Solo visible de fondo; sin luz ambiental'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCommitSky(
                      {illuminate: !sky.illuminate},
                      !sky.illuminate ? 'Iluminar con cielo' : 'Solo fondo de cielo'
                    )
                  }
                  aria-pressed={sky.illuminate}
                  className={`min-h-[42px] px-3.5 rounded-xl text-base font-bold transition-colors shrink-0 cursor-pointer touch-manipulation ${
                    sky.illuminate
                      ? 'bg-sky-400 text-[#0B0D12]'
                      : 'bg-[#0F131D] border border-white/15 text-[#9CA3AF]'
                  }`}
                >
                  {sky.illuminate ? 'Activado' : 'Apagado'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
