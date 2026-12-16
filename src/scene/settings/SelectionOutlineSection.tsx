import {RotateCcw, Sparkles} from 'lucide-react';
import {
  DEFAULT_SELECTION_OUTLINE_COLOR,
  DEFAULT_SELECTION_OUTLINE_THICKNESS,
} from '../../storage/editorSettingsStore';
import {EditorSettings, SelectionOutlineThickness} from '../../types/forma';

interface SelectionOutlineSectionProps {
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
}

const OUTLINE_COLOR_PRESETS = [
  {hex: '#FB923C', label: 'Naranja'},
  {hex: '#FACC15', label: 'Amarillo'},
  {hex: '#38BDF8', label: 'Azul cielo'},
  {hex: '#22C55E', label: 'Esmeralda'},
  {hex: '#A855F7', label: 'Violeta'},
  {hex: '#F3F4F6', label: 'Blanco'},
];

const THICKNESS_OPTIONS: Array<{value: SelectionOutlineThickness; label: string}> = [
  {value: 'thin', label: 'Delgada'},
  {value: 'thick', label: 'Gruesa'},
];

export function SelectionOutlineSection({
  settings,
  onChangeSettings,
}: SelectionOutlineSectionProps) {
  const activeOutlineHex = settings.selectionOutlineColor.toUpperCase();
  const isDefaultOutline =
    settings.showSelectionOutline &&
    activeOutlineHex === DEFAULT_SELECTION_OUTLINE_COLOR &&
    settings.selectionOutlineThickness === DEFAULT_SELECTION_OUTLINE_THICKNESS;

  return (
    <section className="space-y-3" aria-labelledby="settings-outline-heading">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <h3
            id="settings-outline-heading"
            className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF] truncate"
          >
            Línea al seleccionar objeto
          </h3>
        </div>
        {!isDefaultOutline && (
          <button
            type="button"
            onClick={() =>
              onChangeSettings({
                ...settings,
                showSelectionOutline: true,
                selectionOutlineColor: DEFAULT_SELECTION_OUTLINE_COLOR,
                selectionOutlineThickness: DEFAULT_SELECTION_OUTLINE_THICKNESS,
              })
            }
            className="min-h-[36px] px-2.5 rounded-xl bg-[#141821] border border-white/12 text-base font-semibold text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer forma-press"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Por defecto</span>
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-4">
        <button
          type="button"
          role="switch"
          aria-checked={settings.showSelectionOutline}
          onClick={() =>
            onChangeSettings({
              ...settings,
              showSelectionOutline: !settings.showSelectionOutline,
            })
          }
          className="w-full min-h-[50px] rounded-xl bg-[#0F131D] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:border-white/25 cursor-pointer forma-press"
        >
          <span className="min-w-0">
            <span className="block text-base font-semibold text-[#F3F4F6]">
              Mostrar contorno de selección
            </span>
            <span className="block text-base text-[#9CA3AF]">
              Activa o apaga la línea al tocar una figura
            </span>
          </span>
          <span
            className={`px-3 py-1 rounded-lg text-base font-semibold shrink-0 ${
              settings.showSelectionOutline
                ? 'bg-amber-500 text-[#0B0D12]'
                : 'bg-[#141821] text-[#9CA3AF] border border-white/10'
            }`}
          >
            {settings.showSelectionOutline ? 'Sí' : 'No'}
          </span>
        </button>

        <div
          className={`space-y-3.5 transition-opacity ${
            settings.showSelectionOutline ? 'opacity-100' : 'opacity-45 pointer-events-none'
          }`}
        >
          <div className="space-y-2">
            <span className="block text-base font-semibold text-[#D1D5DB]">
              Color del contorno
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {OUTLINE_COLOR_PRESETS.map((preset) => {
                const selected = activeOutlineHex === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    aria-label={preset.label}
                    aria-pressed={selected}
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        selectionOutlineColor: preset.hex,
                      })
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
                  value={activeOutlineHex}
                  aria-label="Color personalizado de línea de selección"
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      selectionOutlineColor: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-base font-semibold text-[#D1D5DB]">
              Grosor de la línea
            </span>
            <div className="grid grid-cols-2 gap-2">
              {THICKNESS_OPTIONS.map((opt) => {
                const active = settings.selectionOutlineThickness === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        selectionOutlineThickness: opt.value,
                      })
                    }
                    className={`min-h-[44px] px-3 rounded-xl border text-base font-semibold cursor-pointer forma-press ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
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
      </div>
    </section>
  );
}
