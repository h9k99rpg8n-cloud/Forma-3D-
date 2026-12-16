import {Thermometer, X} from 'lucide-react';
import {useEffect} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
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
  const isOpen = Boolean(
    open && selectedObject && selectedObject.visible !== false && isLightKind(selectedObject.kind)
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

  if (!mounted || !activeObj || !isLightKind(activeObj.kind)) {
    return null;
  }

  const def = getLightDefinition(activeObj.kind);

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
        aria-label={`Temperatura de ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Thermometer className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  Temperatura · {activeObj.name}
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
            objectId={activeObj.id}
            colorTemperatureK={activeObj.colorTemperatureK}
            onPreviewTemp={onPreviewColorTemp}
            onCommitTemp={onCommitColorTemp}
          />
        </div>
      </div>
    </>
  );
}
