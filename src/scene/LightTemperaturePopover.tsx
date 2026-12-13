import {Thermometer, X} from 'lucide-react';
import {useEffect} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {getLightDefinition, isLightKind} from './lightCatalog';
import {LightTemperatureSection} from './LightTemperatureSection';
import {stopSceneEventBleed} from './usePopoverHost';

interface LightTemperaturePopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onPreviewColorTemp: (objectId: string, kelvin: number | undefined) => void;
  onCommitColorTemp: (objectId: string, kelvin: number | undefined) => void;
}

export function LightTemperaturePopover({
  open,
  selectedObject,
  onClose,
  onPreviewColorTemp,
  onCommitColorTemp,
}: LightTemperaturePopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (
    !open ||
    !selectedObject ||
    selectedObject.visible === false ||
    !isLightKind(selectedObject.kind)
  ) {
    return null;
  }

  const def = getLightDefinition(selectedObject.kind);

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
        aria-label={`Temperatura de ${selectedObject.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{bottom: 'calc(5.15rem + env(safe-area-inset-bottom, 0px))'}}
        className="fixed left-1/2 -translate-x-1/2 z-40 w-[min(94vw,420px)] animate-forma-sheet"
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Thermometer className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  Temperatura · {selectedObject.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  {def.label} · cálida o fría (K)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar temperatura"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <LightTemperatureSection
            objectId={selectedObject.id}
            colorTemperatureK={selectedObject.colorTemperatureK}
            onPreviewTemp={onPreviewColorTemp}
            onCommitTemp={onCommitColorTemp}
          />
        </div>
      </div>
    </>
  );
}
