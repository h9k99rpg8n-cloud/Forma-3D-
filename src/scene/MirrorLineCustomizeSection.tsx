import {FlipHorizontal2, RotateCcw} from 'lucide-react';
import {
  DEFAULT_MIRROR_LINE_COLOR,
  DEFAULT_MIRROR_LINE_OPACITY,
  DEFAULT_MIRROR_LINE_STYLE,
  DEFAULT_MIRROR_LINE_THICKNESS,
  DEFAULT_MIRROR_SHOW_PLANE_TINT,
} from './mirrorCatalog';
import {EditorSettings, MirrorLineStyle, MirrorLineThickness} from '../types/forma';

interface MirrorLineCustomizeSectionProps {
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
}

const MIRROR_COLOR_PRESETS = [
  {hex: '#38BDF8', label: 'Azul cielo'},
  {hex: '#A855F7', label: 'Violeta'},
  {hex: '#22C55E', label: 'Esmeralda'},
  {hex: '#F3F4F6', label: 'Blanco'},
  {hex: '#F59E0B', label: 'Ámbar'},
  {hex: '#EC4899', label: 'Rosa'},
];

const STYLE_OPTIONS: Array<{value: MirrorLineStyle; label: string}> = [
  {value: 'solid', label: 'Continua'},
  {value: 'dashed', label: 'Discontinua'},
];

const THICKNESS_OPTIONS: Array<{value: MirrorLineThickness; label: string}> = [
  {value: 'thin', label: 'Fino'},
  {value: 'medium', label: 'Medio'},
  {value: 'thick', label: 'Grueso'},
];

export function MirrorLineCustomizeSection({
  settings,
  onChangeSettings,
}: MirrorLineCustomizeSectionProps) {
  const activeHex = settings.mirrorLineColor.toUpperCase();
  const opacityPct = Math.round(settings.mirrorLineOpacity * 100);
  const isDefault =
    activeHex === DEFAULT_MIRROR_LINE_COLOR &&
    Math.abs(settings.mirrorLineOpacity - DEFAULT_MIRROR_LINE_OPACITY) < 0.01 &&
    settings.mirrorLineStyle === DEFAULT_MIRROR_LINE_STYLE &&
    settings.mirrorLineThickness === DEFAULT_MIRROR_LINE_THICKNESS &&
    settings.mirrorShowPlaneTint === DEFAULT_MIRROR_SHOW_PLANE_TINT;

  return (
    <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <FlipHorizontal2 className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#F3F4F6]">
              Línea de espejo
            </h3>
            <p className="text-base text-[#9CA3AF] mt-0.5 leading-snug">
              Personaliza el color, trazo, grosor y visibilidad de la línea guía del espejo.
            </p>
          </div>
        </div>
        {!isDefault && (
          <button
            type="button"
            onClick={() =>
              onChangeSettings({
                ...settings,
                mirrorLineColor: DEFAULT_MIRROR_LINE_COLOR,
                mirrorLineOpacity: DEFAULT_MIRROR_LINE_OPACITY,
                mirrorLineStyle: DEFAULT_MIRROR_LINE_STYLE,
                mirrorLineThickness: DEFAULT_MIRROR_LINE_THICKNESS,
                mirrorShowPlaneTint: DEFAULT_MIRROR_SHOW_PLANE_TINT,
              })
            }
            className="min-h-[38px] px-2.5 rounded-xl bg-[#0F131D] border border-white/12 text-base font-semibold text-[#D1D5DB] hover:text-white flex items-center gap-1.5 shrink-0 cursor-pointer forma-press"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Por defecto</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        <span className="block text-base font-semibold text-[#D1D5DB]">
          Color de la línea
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {MIRROR_COLOR_PRESETS.map((preset) => {
            const selected = activeHex === preset.hex;
            return (
              <button
                key={preset.hex}
                type="button"
                aria-label={preset.label}
                aria-pressed={selected}
                onClick={() => onChangeSettings({...settings, mirrorLineColor: preset.hex})}
                className={`min-h-[40px] px-2.5 rounded-xl border flex items-center gap-2 text-base font-semibold cursor-pointer forma-press ${
                  selected
                    ? 'bg-white/12 border-white text-white'
                    : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:border-white/25'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                  style={{backgroundColor: preset.hex}}
                  aria-hidden="true"
                />
                <span>{preset.label}</span>
              </button>
            );
          })}
          <label className="min-h-[40px] px-2.5 rounded-xl bg-[#0F131D] border border-white/12 flex items-center gap-2 text-base font-semibold text-[#D1D5DB] cursor-pointer">
            <span>Otro</span>
            <input
              type="color"
              value={activeHex}
              aria-label="Color personalizado de la línea de espejo"
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  mirrorLineColor: e.target.value.toUpperCase(),
                })
              }
              className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="block text-base font-semibold text-[#D1D5DB]">Estilo de trazo</span>
          <div className="grid grid-cols-2 gap-2">
            {STYLE_OPTIONS.map((opt) => {
              const active = settings.mirrorLineStyle === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeSettings({...settings, mirrorLineStyle: opt.value})}
                  className={`min-h-[40px] px-3 rounded-xl border text-base font-semibold cursor-pointer forma-press ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-base font-semibold text-[#D1D5DB]">Grosor</span>
          <div className="grid grid-cols-3 gap-1.5">
            {THICKNESS_OPTIONS.map((opt) => {
              const active = settings.mirrorLineThickness === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeSettings({...settings, mirrorLineThickness: opt.value})}
                  className={`min-h-[40px] px-2 rounded-xl border text-base font-semibold cursor-pointer forma-press ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-base">
          <label htmlFor="mirror-line-opacity" className="font-semibold text-[#D1D5DB]">
            Opacidad de la guía
          </label>
          <span className="font-mono-tabular font-semibold text-[#F3F4F6]">{opacityPct}%</span>
        </div>
        <input
          id="mirror-line-opacity"
          type="range"
          min={0.2}
          max={1}
          step={0.05}
          value={settings.mirrorLineOpacity}
          onChange={(e) =>
            onChangeSettings({
              ...settings,
              mirrorLineOpacity: Math.round(Number(e.target.value) * 100) / 100,
            })
          }
          className="w-full accent-sky-400 cursor-pointer"
        />
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={settings.mirrorShowPlaneTint}
        onClick={() =>
          onChangeSettings({...settings, mirrorShowPlaneTint: !settings.mirrorShowPlaneTint})
        }
        className="w-full min-h-[48px] rounded-xl bg-[#0F131D] border border-white/10 px-3.5 py-2 flex items-center justify-between gap-3 text-left hover:border-white/25 cursor-pointer forma-press"
      >
        <span className="text-base font-semibold text-[#D1D5DB]">
          Mostrar plano translúcido del espejo
        </span>
        <span
          className={`px-2.5 py-1 rounded-lg text-base font-semibold shrink-0 ${
            settings.mirrorShowPlaneTint
              ? 'bg-sky-600 text-white'
              : 'bg-[#141821] text-[#9CA3AF] border border-white/10'
          }`}
        >
          {settings.mirrorShowPlaneTint ? 'Sí' : 'No'}
        </span>
      </button>
    </div>
  );
}
