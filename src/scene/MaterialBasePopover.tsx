import {Palette, X} from 'lucide-react';
import {useEffect} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {PropertiesColorSection} from './PropertiesColorSection';
import {DEFAULT_OBJECT_COLOR, normalizeHexColor} from './transformMath';
import {stopSceneEventBleed} from './usePopoverHost';

interface MaterialBasePopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onPreviewColor: (objectId: string, hex: string) => void;
  onCommitColor: (objectId: string, nextHex: string, prevHex: string) => void;
}

export function MaterialBasePopover({
  open,
  selectedObject,
  onClose,
  onPreviewColor,
  onCommitColor,
}: MaterialBasePopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !selectedObject || selectedObject.visible === false || isDelkaKind(selectedObject.kind)) {
    return null;
  }

  const isLight = isLightKind(selectedObject.kind);
  const colorHex = normalizeHexColor(
    selectedObject.color ?? DEFAULT_OBJECT_COLOR
  );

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
        aria-label={`Color base de ${selectedObject.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{bottom: 'calc(5.15rem + env(safe-area-inset-bottom, 0px))'}}
        className="fixed left-1/2 -translate-x-1/2 z-40 w-[min(94vw,420px)] animate-forma-sheet"
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-2.5 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  Color · {selectedObject.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  {isLight ? 'Color independiente de temperatura' : 'Color base del objeto'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Color"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <PropertiesColorSection
            objectId={selectedObject.id}
            colorHex={colorHex}
            onPreviewColor={onPreviewColor}
            onCommitColor={onCommitColor}
          />
        </div>
      </div>
    </>
  );
}
