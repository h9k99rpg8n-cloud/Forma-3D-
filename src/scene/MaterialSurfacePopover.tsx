import {RotateCcw, Sparkle, X} from 'lucide-react';
import {CSSProperties, useEffect} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {LightSliderInputRow} from './LightSliderInputRow';
import {
  getDefaultClearcoat,
  getDefaultMetalness,
  getDefaultRoughness,
} from './primitiveMaterialHelpers';
import {MaterialSurfacePatch} from './sceneObjectUpdates';
import {
  BASE_COLOR_PALETTE,
  clampNumber,
  DEFAULT_OBJECT_COLOR,
  normalizeHexColor,
} from './transformMath';
import {stopSceneEventBleed} from './usePopoverHost';

interface MaterialSurfacePopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onPreviewSurfaceProps: (objectId: string, patch: MaterialSurfacePatch) => void;
  onCommitSurfaceProps: (objectId: string, patch: MaterialSurfacePatch) => void;
}

export function MaterialSurfacePopover({
  open,
  selectedObject,
  onClose,
  onPreviewSurfaceProps,
  onCommitSurfaceProps,
}: MaterialSurfacePopoverProps) {
  const isOpen = Boolean(
    open &&
      selectedObject &&
      selectedObject.visible !== false &&
      !isLightKind(selectedObject.kind) &&
      !isDelkaKind(selectedObject.kind)
  );
  const {mounted, closing, latestData: activeObj} = useAnimatedPresence(isOpen, selectedObject, 150);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !activeObj) return null;

  const id = activeObj.id;
  const defaultRough = getDefaultRoughness(
    activeObj.kind as PrimitiveKind,
    activeObj.materialPreset
  );
  const defaultMetal = getDefaultMetalness(
    activeObj.kind as PrimitiveKind,
    activeObj.materialPreset
  );
  const defaultCoat = getDefaultClearcoat(activeObj.materialPreset);
  const roughness = clampNumber(activeObj.roughness ?? defaultRough, 0, 1, 2);
  const metalness = clampNumber(activeObj.metalness ?? defaultMetal, 0, 1, 2);
  const clearcoat = clampNumber(activeObj.clearcoat ?? defaultCoat, 0, 1, 2);
  const opacity = clampNumber(activeObj.opacity ?? 1, 0.05, 1, 2);
  const transparency = clampNumber(1 - opacity, 0, 0.95, 2);
  const emissiveIntensity = clampNumber(activeObj.emissiveIntensity ?? 0, 0, 3, 2);
  const selfGlowOn = emissiveIntensity > 0.001;
  const glowColor = normalizeHexColor(
    activeObj.emissiveColor ?? activeObj.color ?? DEFAULT_OBJECT_COLOR
  );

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
        aria-label={`Brillo y acabado de ${activeObj.name}`}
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
              <Sparkle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  Brillo y acabado · {activeObj.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  Metalidad, rugosidad, barniz y emisión
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar brillo y acabado"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer forma-press"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-[#F3F4F6]">Brillo propio</p>
                <p className="text-base text-[#9CA3AF]">
                  El material emite luz propia sin depender de lámparas
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={selfGlowOn}
                onClick={() =>
                  onCommitSurfaceProps(id, {
                    emissiveIntensity: selfGlowOn ? 0 : 1.15,
                  })
                }
                className={`min-h-[40px] px-3.5 rounded-xl text-base font-bold cursor-pointer forma-press shrink-0 ${
                  selfGlowOn
                    ? 'bg-amber-400 text-[#0B0D12]'
                    : 'bg-[#0F131D] text-[#9CA3AF] border border-white/15'
                }`}
              >
                {selfGlowOn ? 'Activo' : 'Apagado'}
              </button>
            </div>

            <LightSliderInputRow
              label="Intensidad de brillo"
              value={emissiveIntensity}
              min={0}
              max={3}
              step={0.05}
              onPreview={(v) => onPreviewSurfaceProps(id, {emissiveIntensity: v})}
              onCommit={(v) => onCommitSurfaceProps(id, {emissiveIntensity: v})}
            />

            {selfGlowOn && (
              <div className="space-y-1.5 pt-1 border-t border-white/8">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-medium text-[#D1D5DB]">Color de brillo</span>
                  {activeObj.emissiveColor && (
                    <button
                      type="button"
                      onClick={() => onCommitSurfaceProps(id, {emissiveColor: undefined})}
                      className="text-base font-medium text-blue-300 hover:text-blue-200 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Usar color base</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {BASE_COLOR_PALETTE.slice(0, 10).map((swatch) => {
                    const active = glowColor === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        aria-label={`Brillo ${swatch.name}`}
                        onClick={() => onCommitSurfaceProps(id, {emissiveColor: swatch.hex})}
                        className={`w-7 h-7 rounded-lg border shrink-0 cursor-pointer forma-press ${
                          active ? 'border-white ring-2 ring-amber-400/70' : 'border-white/20'
                        }`}
                        style={{backgroundColor: swatch.hex}}
                      />
                    );
                  })}
                  <input
                    type="color"
                    value={glowColor}
                    aria-label="Color personalizado de brillo"
                    onChange={(e) =>
                      onPreviewSurfaceProps(id, {emissiveColor: e.target.value.toUpperCase()})
                    }
                    onBlur={(e) =>
                      onCommitSurfaceProps(id, {emissiveColor: e.target.value.toUpperCase()})
                    }
                    className="w-8 h-7 rounded-lg bg-[#0F131D] border border-white/20 cursor-pointer shrink-0"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
            <LightSliderInputRow
              label="Rugosidad"
              value={roughness}
              min={0}
              max={1}
              step={0.02}
              accentClass="accent-blue-400"
              onPreview={(v) => onPreviewSurfaceProps(id, {roughness: v})}
              onCommit={(v) => onCommitSurfaceProps(id, {roughness: v})}
            />

            <LightSliderInputRow
              label="Metalidad"
              value={metalness}
              min={0}
              max={1}
              step={0.02}
              accentClass="accent-amber-400"
              onPreview={(v) => onPreviewSurfaceProps(id, {metalness: v})}
              onCommit={(v) => onCommitSurfaceProps(id, {metalness: v})}
            />

            <LightSliderInputRow
              label="Barniz (laca)"
              value={clearcoat}
              min={0}
              max={1}
              step={0.02}
              accentClass="accent-indigo-400"
              onPreview={(v) => onPreviewSurfaceProps(id, {clearcoat: v})}
              onCommit={(v) => onCommitSurfaceProps(id, {clearcoat: v})}
            />

            <LightSliderInputRow
              label="Transparencia"
              value={transparency}
              min={0}
              max={0.95}
              step={0.02}
              accentClass="accent-sky-400"
              onPreview={(t) =>
                onPreviewSurfaceProps(id, {opacity: clampNumber(1 - t, 0.05, 1, 2)})
              }
              onCommit={(t) =>
                onCommitSurfaceProps(id, {opacity: clampNumber(1 - t, 0.05, 1, 2)})
              }
            />
          </div>
        </div>
      </div>
    </>
  );
}
