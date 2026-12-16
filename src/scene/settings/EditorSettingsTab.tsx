import {Camera, Check, Grid, Layers, Save} from 'lucide-react';
import {EditorSettings, SaveStatus} from '../../types/forma';
import {GraphicsCapabilities} from '../graphicsProbe';
import {SelectionOutlineSection} from './SelectionOutlineSection';

interface EditorSettingsTabProps {
  settings: EditorSettings;
  saveStatus: SaveStatus;
  graphicsInfo: GraphicsCapabilities | null;
  opfsReady: boolean | null;
  onChangeSettings: (next: EditorSettings) => void;
  onSaveNow: () => void;
}

const SENSITIVITY_OPTIONS = [
  {value: '0.6', label: 'Suave (0.6×)'},
  {value: '1', label: 'Normal (1.0×)'},
  {value: '1.5', label: 'Ágil (1.5×)'},
  {value: '2.1', label: 'Rápida (2.1×)'},
];

export function EditorSettingsTab({
  settings,
  saveStatus,
  graphicsInfo,
  opfsReady,
  onChangeSettings,
  onSaveNow,
}: EditorSettingsTabProps) {
  const saveLabel =
    saveStatus === 'saving'
      ? 'Guardando cambios…'
      : saveStatus === 'error'
        ? 'Error al guardar'
        : 'Todo guardado en IndexedDB';

  const gpuLabel = graphicsInfo?.webgpuDetected
    ? 'WebGL2 activo · WebGPU detectado'
    : graphicsInfo?.webgl2Supported === false
      ? 'WebGL activo'
      : 'WebGL2 activo';

  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-labelledby="settings-editor-scene-heading">
        <div className="flex items-center gap-2 px-1">
          <Layers className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <h3
            id="settings-editor-scene-heading"
            className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]"
          >
            Escena y cámara
          </h3>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.showGrid}
          onClick={() => onChangeSettings({...settings, showGrid: !settings.showGrid})}
          className="w-full min-h-[54px] rounded-2xl bg-[#141821] border border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#19202D] cursor-pointer forma-press"
        >
          <span className="flex items-center gap-3 min-w-0">
            <Grid className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-base font-semibold text-[#F3F4F6]">
                Mostrar rejilla
              </span>
              <span className="block text-base text-[#9CA3AF]">
                Guía de cuadrícula en el suelo 3D
              </span>
            </span>
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl text-base font-semibold shrink-0 ${
              settings.showGrid
                ? 'bg-blue-600 text-white'
                : 'bg-[#0F131D] text-[#9CA3AF] border border-white/10'
            }`}
          >
            {settings.showGrid ? 'Sí' : 'No'}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={settings.showCameraPip}
          onClick={() =>
            onChangeSettings({...settings, showCameraPip: !settings.showCameraPip})
          }
          className="w-full min-h-[54px] rounded-2xl bg-[#141821] border border-white/10 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#19202D] cursor-pointer forma-press"
        >
          <span className="flex items-center gap-3 min-w-0">
            <Camera className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-base font-semibold text-[#F3F4F6]">
                Cuadrito de cámara
              </span>
              <span className="block text-base text-[#9CA3AF]">
                Muestra en pequeño lo que ve la cámara
              </span>
            </span>
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl text-base font-semibold shrink-0 ${
              settings.showCameraPip
                ? 'bg-blue-600 text-white'
                : 'bg-[#0F131D] text-[#9CA3AF] border border-white/10'
            }`}
          >
            {settings.showCameraPip ? 'Sí' : 'No'}
          </span>
        </button>

        <label className="block rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-2">
          <span className="block text-base font-semibold text-[#F3F4F6]">
            Sensibilidad de cámara
          </span>
          <select
            value={String(settings.cameraSensitivity)}
            onChange={(e) => {
              const nextSens = Number(e.target.value);
              if (Number.isFinite(nextSens)) {
                onChangeSettings({...settings, cameraSensitivity: nextSens});
              }
            }}
            className="forma-custom-select w-full min-h-[46px] rounded-xl bg-[#0F131D] border border-white/12 px-3 text-base font-medium text-[#F3F4F6] focus:border-blue-500 focus:outline-none cursor-pointer"
          >
            {SENSITIVITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <SelectionOutlineSection
        settings={settings}
        onChangeSettings={onChangeSettings}
      />

      <div className="rounded-2xl bg-[#141821] border border-white/10 p-4 flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-base font-semibold text-[#F3F4F6] flex items-center gap-1.5">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{saveLabel}</span>
          </p>
          <p className="text-base text-[#9CA3AF] truncate">
            {gpuLabel} · {opfsReady ? 'OPFS listo' : 'IndexedDB local'}
          </p>
        </div>
        <button
          type="button"
          onClick={onSaveNow}
          className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-base font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer forma-press"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>Guardar</span>
        </button>
      </div>
    </div>
  );
}
