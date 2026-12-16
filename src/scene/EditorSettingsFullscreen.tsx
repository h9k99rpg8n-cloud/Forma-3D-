import {Accessibility, Camera, Check, Grid, Layers, Save, SlidersHorizontal, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {ScaleAccessibilityControl} from '../settings/ScaleAccessibilityControl';
import {probeOpfsWorkspace} from '../storage/opfsStorage';
import {EditorSettings, SaveStatus} from '../types/forma';
import {CutPlaneCustomizeSection} from './CutPlaneCustomizeSection';
import {GraphicsCapabilities} from './graphicsProbe';
import {MirrorLineCustomizeSection} from './MirrorLineCustomizeSection';
import {stopSceneEventBleed} from './usePopoverHost';

interface EditorSettingsFullscreenProps {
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

export function EditorSettingsFullscreen({
  open,
  settings,
  saveStatus,
  graphicsInfo,
  onChangeSettings,
  onSaveNow,
  onClose,
}: EditorSettingsFullscreenProps) {
  const [opfsReady, setOpfsReady] = useState<boolean | null>(null);
  const {mounted, closing} = useAnimatedPresence(open, true, 155);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    probeOpfsWorkspace()
      .then((status) => {
        if (active) setOpfsReady(status.supported && status.workspaceReady);
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ajustes del editor"
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className={`fixed inset-0 z-50 h-[100dvh] bg-[#0B0D12] text-[#F3F4F6] flex flex-col ${
        closing ? 'pointer-events-none animate-forma-screen-out' : 'animate-forma-screen'
      }`}
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 0px), 6px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      <header className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0F131D]/95 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <SlidersHorizontal className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#F3F4F6] truncate">
            Ajustes del editor
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Salir de ajustes"
          className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-base font-semibold text-white flex items-center gap-1.5 cursor-pointer forma-press shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Salir</span>
        </button>
      </header>

      <div
        className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 sm:px-6 py-5"
        style={{paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))'}}
      >
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Sección Escena */}
          <section className="space-y-3" aria-labelledby="settings-scene-heading">
            <div className="flex items-center gap-2 px-1">
              <Layers className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              <h3
                id="settings-scene-heading"
                className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]"
              >
                Escena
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
                    Guía de suelo en la escena 3D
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
              onClick={() => onChangeSettings({...settings, showCameraPip: !settings.showCameraPip})}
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
          </section>

          {/* Sección Accesibilidad */}
          <section className="space-y-3" aria-labelledby="settings-a11y-heading">
            <div className="flex items-center gap-2 px-1">
              <Accessibility className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              <h3
                id="settings-a11y-heading"
                className="font-display text-base font-bold uppercase tracking-wider text-[#9CA3AF]"
              >
                Accesibilidad
              </h3>
            </div>

            <ScaleAccessibilityControl
              scaleMode={settings.scaleMode}
              onChangeScaleMode={(scaleMode) =>
                onChangeSettings({...settings, scaleMode})
              }
            />

            <CutPlaneCustomizeSection
              settings={settings}
              onChangeSettings={onChangeSettings}
            />

            <MirrorLineCustomizeSection
              settings={settings}
              onChangeSettings={onChangeSettings}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
