import {Sun, Sunrise, X} from 'lucide-react';
import {useEffect} from 'react';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {getDefaultLightFields, getLightDefinition, isLightKind} from './lightCatalog';
import {LightSliderInputRow} from './LightSliderInputRow';
import {LightPropsPatch} from './sceneObjectUpdates';
import {SunAngleWheel} from './SunAngleWheel';
import {SunElevationControl} from './SunElevationControl';
import {
  clampNumber,
  DEFAULT_SHADOW_RADIUS,
  DEFAULT_SUN_ELEVATION,
  MAX_LIGHT_RADIUS,
  MAX_SHADOW_RADIUS,
  MAX_SPOT_ANGLE,
  MIN_LIGHT_RADIUS,
  MIN_SHADOW_RADIUS,
  MIN_SPOT_ANGLE,
} from './transformMath';
import {stopSceneEventBleed} from './usePopoverHost';

interface LightPropsPopoverProps {
  mode: 'light_intensity' | 'light_shadows' | null;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onPreviewLightProps: (objectId: string, patch: LightPropsPatch) => void;
  onCommitLightProps: (objectId: string, patch: LightPropsPatch) => void;
}



export function LightPropsPopover({
  mode,
  selectedObject,
  onClose,
  onPreviewLightProps,
  onCommitLightProps,
}: LightPropsPopoverProps) {
  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClose]);

  if (!mode || !selectedObject || selectedObject.visible === false || !isLightKind(selectedObject.kind)) {
    return null;
  }

  const kind: LightKind = selectedObject.kind;
  const def = getLightDefinition(kind);
  const defaults = getDefaultLightFields(kind);
  const id = selectedObject.id;

  const intensity = clampNumber(selectedObject.intensity ?? def.defaultIntensity, 0, def.maxIntensity, 2);
  const castShadow = selectedObject.castShadow !== false;
  const lightRadius = clampNumber(selectedObject.lightRadius ?? selectedObject.scale?.[0] ?? 0.35, MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2);
  const sunAngle = selectedObject.sunAngle ?? defaults.sunAngle ?? 5;
  const shadowRadius = clampNumber(
    selectedObject.shadowRadius ?? defaults.shadowRadius ?? DEFAULT_SHADOW_RADIUS,
    MIN_SHADOW_RADIUS,
    MAX_SHADOW_RADIUS,
    1
  );
  const sunElevationDeg = selectedObject.sunElevationDeg ?? DEFAULT_SUN_ELEVATION;
  const distance = selectedObject.distance ?? defaults.distance ?? 12;
  const decay = selectedObject.decay ?? defaults.decay ?? 2;
  const spotAngle = clampNumber(selectedObject.spotAngle ?? defaults.spotAngle ?? 35, MIN_SPOT_ANGLE, MAX_SPOT_ANGLE, 1);
  const penumbra = selectedObject.penumbra ?? defaults.penumbra ?? 0.35;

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
        aria-label={`${mode === 'light_intensity' ? 'Intensidad' : 'Sombras'} de ${selectedObject.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        className="fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box animate-forma-sheet"
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {mode === 'light_intensity' ? (
                <Sun className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              ) : (
                <Sunrise className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  {mode === 'light_intensity' ? 'Intensidad y óptica' : 'Sombras'} · {selectedObject.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">{def.label}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ajustes de luz"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {mode === 'light_intensity' ? (
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
              <LightSliderInputRow
                label="Intensidad"
                value={intensity}
                min={0}
                max={def.maxIntensity}
                step={0.1}
                onPreview={(v) => onPreviewLightProps(id, {intensity: v})}
                onCommit={(v) => onCommitLightProps(id, {intensity: v})}
              />

              {def.supportsRadiusScale && (
                <LightSliderInputRow
                  label="Radio"
                  value={lightRadius}
                  min={MIN_LIGHT_RADIUS}
                  max={MAX_LIGHT_RADIUS}
                  step={0.05}
                  unit="m"
                  onPreview={(v) => onPreviewLightProps(id, {lightRadius: v})}
                  onCommit={(v) => onCommitLightProps(id, {lightRadius: v})}
                />
              )}

              {kind === 'light_spot' && (
                <>
                  <LightSliderInputRow
                    label="Ángulo del cono"
                    value={spotAngle}
                    min={MIN_SPOT_ANGLE}
                    max={MAX_SPOT_ANGLE}
                    step={0.5}
                    decimals={1}
                    unit="°"
                    onPreview={(v) => onPreviewLightProps(id, {spotAngle: v})}
                    onCommit={(v) => onCommitLightProps(id, {spotAngle: v})}
                  />
                  <LightSliderInputRow
                    label="Penumbra (suavizado borde)"
                    value={penumbra}
                    min={0}
                    max={1}
                    step={0.02}
                    onPreview={(v) => onPreviewLightProps(id, {penumbra: v})}
                    onCommit={(v) => onCommitLightProps(id, {penumbra: v})}
                  />
                </>
              )}

              {kind !== 'light_directional' && (
                <>
                  <LightSliderInputRow
                    label="Distancia (0 = infinita)"
                    value={distance}
                    min={0}
                    max={60}
                    step={0.5}
                    decimals={1}
                    unit="m"
                    onPreview={(v) => onPreviewLightProps(id, {distance: v})}
                    onCommit={(v) => onCommitLightProps(id, {distance: v})}
                  />
                  <LightSliderInputRow
                    label="Caída (decay)"
                    value={decay}
                    min={0}
                    max={3}
                    step={0.1}
                    onPreview={(v) => onPreviewLightProps(id, {decay: v})}
                    onCommit={(v) => onCommitLightProps(id, {decay: v})}
                  />
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-[#F3F4F6]">Proyectar sombras</p>
                  <p className="text-base text-[#9CA3AF] leading-snug">
                    {castShadow ? 'Activa sobre figuras y suelo' : 'Desactivada para ahorrar GPU'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCommitLightProps(id, {castShadow: !castShadow})}
                  aria-pressed={castShadow}
                  className={`min-h-[44px] px-3.5 rounded-xl text-base font-bold transition-colors cursor-pointer shrink-0 ${
                    castShadow
                      ? 'bg-amber-400 text-[#0B0D12]'
                      : 'bg-[#0F131D] border border-white/15 text-[#9CA3AF]'
                  }`}
                >
                  {castShadow ? 'Activadas' : 'Apagadas'}
                </button>
              </div>

              <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3">
                <LightSliderInputRow
                  label="Sombra suave (suavizado)"
                  value={shadowRadius}
                  min={MIN_SHADOW_RADIUS}
                  max={MAX_SHADOW_RADIUS}
                  step={0.5}
                  decimals={1}
                  onPreview={(v) => onPreviewLightProps(id, {shadowRadius: v})}
                  onCommit={(v) => onCommitLightProps(id, {shadowRadius: v})}
                />
              </div>

              {kind === 'light_directional' && (
                <>
                  <SunElevationControl
                    value={sunElevationDeg}
                    onPreview={(v) => onPreviewLightProps(id, {sunElevationDeg: v})}
                    onCommit={(v) => onCommitLightProps(id, {sunElevationDeg: v})}
                  />
                  <SunAngleWheel
                    value={sunAngle}
                    onPreview={(v) => onPreviewLightProps(id, {sunAngle: v})}
                    onCommit={(v) => onCommitLightProps(id, {sunAngle: v})}
                  />
                </>
              )}

              {kind === 'light_point' && (
                <p className="text-base text-[#9CA3AF] px-1 leading-snug">
                  Las luces puntuales usan mapas cúbicos optimizados para iPhone (512 px si activas 2 o más sombras puntuales).
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
