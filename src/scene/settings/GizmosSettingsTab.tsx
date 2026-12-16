import {Compass, Eye, Move3d, RotateCcw} from 'lucide-react';
import {DEFAULT_GIZMO_SIZE} from '../../storage/editorSettingsStore';
import {EditorSettings} from '../../types/forma';

interface GizmosSettingsTabProps {
  settings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
}

const GIZMO_SIZE_PRESETS = [
  {value: 0.75, label: 'Chico (0.75×)'},
  {value: 0.95, label: 'Normal (0.95×)'},
  {value: 1.35, label: 'Grande (1.35×)'},
];

export function GizmosSettingsTab({
  settings,
  onChangeSettings,
}: GizmosSettingsTabProps) {
  const isDefault =
    settings.showGizmos &&
    settings.showNavGizmo &&
    Math.abs(settings.gizmoSize - DEFAULT_GIZMO_SIZE) < 0.02;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <Move3d className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <h3 className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF] truncate">
            Gizmos en la escena 3D
          </h3>
        </div>
        {!isDefault && (
          <button
            type="button"
            onClick={() =>
              onChangeSettings({
                ...settings,
                showGizmos: true,
                showNavGizmo: true,
                gizmoSize: DEFAULT_GIZMO_SIZE,
              })
            }
            className="min-h-[36px] px-2.5 rounded-xl bg-[#141821] border border-white/12 text-base font-semibold text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer forma-press"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Por defecto</span>
          </button>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={settings.showGizmos}
        onClick={() => onChangeSettings({...settings, showGizmos: !settings.showGizmos})}
        className="w-full min-h-[56px] rounded-2xl bg-[#141821] border border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#19202D] cursor-pointer forma-press"
      >
        <span className="flex items-center gap-3 min-w-0">
          <Eye className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-base font-semibold text-[#F3F4F6]">
              Mostrar gizmos 3D
            </span>
            <span className="block text-base text-[#9CA3AF]">
              Flechas, aros completos de rotar y cubos de escala
            </span>
          </span>
        </span>
        <span
          className={`px-3 py-1.5 rounded-xl text-base font-semibold shrink-0 ${
            settings.showGizmos
              ? 'bg-emerald-600 text-white'
              : 'bg-[#0F131D] text-[#9CA3AF] border border-white/10'
          }`}
        >
          {settings.showGizmos ? 'Sí' : 'No'}
        </span>
      </button>

      <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 text-base">
          <label htmlFor="gizmo-size-slider" className="font-semibold text-[#F3F4F6]">
            Tamaño de los gizmos
          </label>
          <span className="font-mono-tabular font-bold text-emerald-300">
            {settings.gizmoSize.toFixed(2)}×
          </span>
        </div>

        <input
          id="gizmo-size-slider"
          type="range"
          min={0.55}
          max={1.65}
          step={0.05}
          value={settings.gizmoSize}
          onChange={(e) => {
            const next = Math.round(Number(e.target.value) * 100) / 100;
            if (Number.isFinite(next)) {
              onChangeSettings({...settings, gizmoSize: next});
            }
          }}
          className="w-full accent-emerald-400 cursor-pointer"
        />

        <div className="grid grid-cols-3 gap-2">
          {GIZMO_SIZE_PRESETS.map((preset) => {
            const active = Math.abs(settings.gizmoSize - preset.value) < 0.03;
            return (
              <button
                key={preset.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeSettings({...settings, gizmoSize: preset.value})}
                className={`min-h-[42px] px-2 rounded-xl border text-base font-semibold cursor-pointer forma-press ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:border-white/25'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={settings.showNavGizmo}
        onClick={() =>
          onChangeSettings({...settings, showNavGizmo: !settings.showNavGizmo})
        }
        className="w-full min-h-[56px] rounded-2xl bg-[#141821] border border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#19202D] cursor-pointer forma-press"
      >
        <span className="flex items-center gap-3 min-w-0">
          <Compass className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-base font-semibold text-[#F3F4F6]">
              Gizmo de ejes (arriba derecha)
            </span>
            <span className="block text-base text-[#9CA3AF]">
              Esfera X Y Z para alinear la vista rápido
            </span>
          </span>
        </span>
        <span
          className={`px-3 py-1.5 rounded-xl text-base font-semibold shrink-0 ${
            settings.showNavGizmo
              ? 'bg-blue-600 text-white'
              : 'bg-[#0F131D] text-[#9CA3AF] border border-white/10'
          }`}
        >
          {settings.showNavGizmo ? 'Sí' : 'No'}
        </span>
      </button>

      <div className="rounded-2xl bg-[#141821]/75 border border-white/10 p-4 space-y-1">
        <p className="text-base font-semibold text-[#F3F4F6]">Renderizado 3D completo</p>
        <p className="text-base text-[#9CA3AF] leading-snug">
          Los gizmos de Mover, Rotar (aros completos 360°) y Escalar se dibujan siempre completos encima de las figuras sin recortes.
        </p>
      </div>
    </div>
  );
}
