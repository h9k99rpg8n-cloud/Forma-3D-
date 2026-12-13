import {Check, Grid, Save, SlidersHorizontal, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {ScaleAccessibilityControl} from '../settings/ScaleAccessibilityControl';
import {probeOpfsWorkspace} from '../storage/opfsStorage';
import {EditorSettings, SaveStatus} from '../types/forma';
import {GraphicsCapabilities} from './graphicsProbe';
import {stopSceneEventBleed} from './usePopoverHost';

interface EditorSettingsPopoverProps {
  open: boolean;
  settings: EditorSettings;
  saveStatus: SaveStatus;
  graphicsInfo: GraphicsCapabilities | null;
  onChangeSettings: (next: EditorSettings) => void;
  onSaveNow: () => void;
  onClose: () => void;
}

const SENSITIVITY_OPTIONS = [
  {value: '0.6', label: 'Suave (0.6×)'},
  {value: '1', label: 'Normal (1.0×)'},
  {value: '1.5', label: 'Ágil (1.5×)'},
  {value: '2.1', label: 'Rápida (2.1×)'},
];

export function EditorSettingsPopover({
  open,
  settings,
  saveStatus,
  graphicsInfo,
  onChangeSettings,
  onSaveNow,
  onClose,
}: EditorSettingsPopoverProps) {
  const [opfsReady, setOpfsReady] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    probeOpfsWorkspace().then((status) =>
      setOpfsReady(status.supported && status.workspaceReady)
    );
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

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
    <>
      <div
        className="fixed inset-0 z-30 bg-transparent touch-none"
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
        aria-label="Ajustes del editor"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{bottom: 'calc(5.15rem + env(safe-area-inset-bottom, 0px))'}}
        className="fixed left-1/2 -translate-x-1/2 z-40 w-[min(94vw,410px)] animate-forma-sheet"
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal
                className="w-5 h-5 text-blue-400 shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                Ajustes del editor
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ajustes del editor"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer touch-manipulation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.showGrid}
            onClick={() =>
              onChangeSettings({...settings, showGrid: !settings.showGrid})
            }
            className="w-full min-h-[48px] rounded-xl bg-[#181E2B] border border-white/10 px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-[#1E2535] cursor-pointer touch-manipulation"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Grid className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              <span className="text-base font-medium text-[#F3F4F6]">
                Rejilla de escena
              </span>
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg text-base font-semibold ${
                settings.showGrid
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#0F131D] text-[#9CA3AF] border border-white/10'
              }`}
            >
              {settings.showGrid ? 'Visible' : 'Oculta'}
            </span>
          </button>

          <label className="block rounded-xl bg-[#181E2B] border border-white/10 p-3 space-y-2">
            <span className="block text-base font-semibold text-[#D1D5DB]">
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
              className="forma-custom-select w-full min-h-[44px] rounded-xl bg-[#0F131D] border border-white/12 px-3 text-base font-medium text-[#F3F4F6] focus:border-blue-500 focus:outline-none cursor-pointer"
            >
              {SENSITIVITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <ScaleAccessibilityControl
            compact
            scaleMode={settings.scaleMode}
            onChangeScaleMode={(scaleMode) =>
              onChangeSettings({...settings, scaleMode})
            }
          />

          <div className="rounded-xl bg-[#181E2B] border border-white/10 p-3 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-base font-semibold text-[#F3F4F6] flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{saveLabel}</span>
              </p>
              <p className="text-base text-[#9CA3AF] truncate leading-snug">
                {gpuLabel} · {opfsReady ? 'OPFS listo' : 'IndexedDB local'}
              </p>
            </div>
            <button
              type="button"
              onClick={onSaveNow}
              className="min-h-[42px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-base font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Guardar</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
