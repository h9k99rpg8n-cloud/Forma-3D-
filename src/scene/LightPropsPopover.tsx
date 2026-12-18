import {Sun, Sunrise, X} from 'lucide-react';
import {CSSProperties, useEffect} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {getDefaultLightFields, getLightDefinition, isLightKind} from './lightCatalog';
import {LightSliderInputRow} from './LightSliderInputRow';
import {LightPropsPatch} from './sceneObjectUpdates';
import {SunAngleWheel} from './SunAngleWheel';
import {SunElevationControl} from './SunElevationControl';
import {
  clampNumber,
  DEFAULT_LIGHT_RADIUS,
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
  const isOpen = Boolean(
    mode && selectedObject && selectedObject.visible !== false && isLightKind(selectedObject.kind)
  );
  const payload = isOpen && mode && selectedObject ? {mode, obj: selectedObject} : null;
  const {mounted, closing, latestData} = useAnimatedPresence(isOpen, payload, 150);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !latestData) {
    return null;
  }

  const activeMode = latestData.mode;
  const activeObj = latestData.obj;
  if (!isLightKind(activeObj.kind)) return null;
  const kind: LightKind = activeObj.kind;
  const def = getLightDefinition(kind);
  const defaults = getDefaultLightFields(kind);
  const id = activeObj.id;

  const intensity = clampNumber(activeObj.intensity ?? def.defaultIntensity, 0, def.maxIntensity, 2);
  const castShadow = activeObj.castShadow !== false;
  const lightRadius = clampNumber(activeObj.lightRadius ?? activeObj.scale?.[0] ?? DEFAULT_LIGHT_RADIUS, MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2);
  const sunAngle = activeObj.sunAngle ?? defaults.sunAngle ?? 5;
  const shadowRadius = clampNumber(
    activeObj.shadowRadius ?? defaults.shadowRadius ?? DEFAULT_SHADOW_RADIUS,
    MIN_SHADOW_RADIUS,
    MAX_SHADOW_RADIUS,
    1
  );
  const sunElevationDeg = activeObj.sunElevationDeg ?? DEFAULT_SUN_ELEVATION;
  const distance = activeObj.distance ?? defaults.distance ?? 12;
  const decay = activeObj.decay ?? defaults.decay ?? 2;
  const spotAngle = clampNumber(activeObj.spotAngle ?? defaults.spotAngle ?? 35, MIN_SPOT_ANGLE, MAX_SPOT_ANGLE, 1);
  const penumbra = activeObj.penumbra ?? defaults.penumbra ?? 0.35;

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
        aria-label={`${activeMode === 'light_intensity' ? 'Intensidad' : 'Sombras'} de ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={
          {
            '--popover-max': '460px',
            '--popover-max-landscape': '580px',
          } as CSSProperties
        }
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3 landscape:p-2.5 space-y-2.5 landscape:space-y-2 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {activeMode === 'light_intensity' ? (
                <Sun className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              ) : (
                <Sunrise className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  {activeMode === 'light_intensity' ? 'Intensidad y óptica' : 'Sombras'} · {activeObj.name}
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

          {activeMode === 'light_intensity' ? (
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 grid grid-cols-1 landscape:grid-cols-2 gap-3">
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
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 landscape:grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-[#F3F4F6]">Proyectar sombras</p>
                    <p className="text-base text-[#9CA3AF] leading-snug">
                      {castShadow ? 'Activa sobre figuras' : 'Apagada (ahorra GPU)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCommitLightProps(id, {castShadow: !castShadow})}
                    aria-pressed={castShadow}
                    className={`min-h-[44px] px-3.5 rounded-xl text-base font-bold transition-colors cursor-pointer shrink-0 touch-manipulation ${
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
              </div>

              {kind === 'light_directional' && (
                <div className="grid grid-cols-1 landscape:grid-cols-2 gap-2.5">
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
                </div>
              )}

              {kind === 'light_point' && (
                <p className="text-base text-[#9CA3AF] px-1 leading-snug">
                  Las luces puntuales usan mapas cúbicos de 256 px optimizados para fluido en iPhone.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
