import {Palette, RotateCcw} from 'lucide-react';
import {
  DEFAULT_CUT_PLANE_COLOR,
  DEFAULT_CUT_PLANE_OPACITY,
} from '../storage/editorSettingsStore';
import {EditorSettings} from '../types/forma';

interface CutPlaneCustomizeSectionProps {
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
}

const CUT_PLANE_PRESETS = [
  {hex: '#EF4444', label: 'Rojo intenso'},
  {hex: '#DC2626', label: 'Carmesí'},
  {hex: '#F97316', label: 'Naranja'},
  {hex: '#EAB308', label: 'Ámbar'},
  {hex: '#38BDF8', label: 'Azul cielo'},
  {hex: '#22C55E', label: 'Verde'},
  {hex: '#F3F4F6', label: 'Blanco'},
];

export function CutPlaneCustomizeSection({
  settings,
  onChangeSettings,
}: CutPlaneCustomizeSectionProps) {
  const activeHex = settings.cutPlaneColor.toUpperCase();
  const opacityPct = Math.round(settings.cutPlaneOpacity * 100);
  const isDefault =
    activeHex === DEFAULT_CUT_PLANE_COLOR &&
    Math.abs(settings.cutPlaneOpacity - DEFAULT_CUT_PLANE_OPACITY) < 0.01;

  return (
    <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Palette className="w-5 h-5 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#F3F4F6]">
              Personalización
            </h3>
            <p className="text-base text-[#9CA3AF] mt-0.5 leading-snug">
              Adapta el color y la visibilidad del plano de corte a tu preferencia visual.
            </p>
          </div>
        </div>
        {!isDefault && (
          <button
            type="button"
            onClick={() =>
              onChangeSettings({
                ...settings,
                cutPlaneColor: DEFAULT_CUT_PLANE_COLOR,
                cutPlaneOpacity: DEFAULT_CUT_PLANE_OPACITY,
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
          Color del plano de corte
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {CUT_PLANE_PRESETS.map((preset) => {
            const selected = activeHex === preset.hex;
            return (
              <button
                key={preset.hex}
                type="button"
                aria-label={preset.label}
                aria-pressed={selected}
                onClick={() =>
                  onChangeSettings({...settings, cutPlaneColor: preset.hex})
                }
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
              aria-label="Color personalizado del plano de corte"
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  cutPlaneColor: e.target.value.toUpperCase(),
                })
              }
              className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
            />
          </label>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-base">
          <label htmlFor="cut-plane-opacity" className="font-semibold text-[#D1D5DB]">
            Opacidad del plano de corte
          </label>
          <span className="font-mono-tabular font-semibold text-[#F3F4F6]">
            {opacityPct}%
          </span>
        </div>
        <input
          id="cut-plane-opacity"
          type="range"
          min={0.15}
          max={0.75}
          step={0.02}
          value={settings.cutPlaneOpacity}
          onChange={(e) =>
            onChangeSettings({
              ...settings,
              cutPlaneOpacity: Math.round(Number(e.target.value) * 100) / 100,
            })
          }
          className="w-full accent-red-500 cursor-pointer"
        />
      </div>
    </div>
  );
}
