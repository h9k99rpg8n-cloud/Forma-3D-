import {Layers, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {SceneObjectCard} from './SceneObjectCard';
import {useSwipeDrawer} from './useSwipeDrawer';

interface SceneListSheetProps {
  open: boolean;
  objects: SceneObjectRecord[];
  selectedObjectId: string | null;
  onClose: () => void;
  onSelectObject: (objectId: string) => void;
  onRenameObject: (objectId: string, nextName: string) => void;
  onToggleVisibility: (objectId: string) => void;
}

export function SceneListSheet({
  open,
  objects,
  selectedObjectId,
  onClose,
  onSelectObject,
  onRenameObject,
  onToggleVisibility,
}: SceneListSheetProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const {
    sheetRef,
    kbMaxHeight,
    stopCanvasBleed,
    handleHeaderPointerDown,
    handleHeaderPointerMove,
    finishHeaderDrag,
  } = useSwipeDrawer(open && !editingId, onClose);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
    }
  }, [open]);

  if (!open) return null;

  const meshCount = objects.filter((item) => !item.kind.startsWith('light_')).length;
  const lightCount = objects.length - meshCount;

  const handleCommitRename = (objectId: string, nextName: string) => {
    onRenameObject(objectId, nextName);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end bg-black/35 touch-none animate-forma-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Lista de Escena"
      onPointerDown={stopCanvasBleed}
      onTouchStart={stopCanvasBleed}
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className="w-full md:w-[348px] max-h-[52dvh] md:max-h-none md:h-full rounded-t-3xl md:rounded-l-3xl md:rounded-tr-none bg-[#141821] border-t md:border-t-0 md:border-l border-white/15 shadow-2xl flex flex-col transition-transform duration-200 touch-pan-y animate-forma-sheet"
        style={{
          maxHeight: kbMaxHeight ? `${kbMaxHeight}px` : undefined,
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}
        onPointerDown={stopCanvasBleed}
        onTouchStart={stopCanvasBleed}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0 touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handleHeaderPointerDown}
          onPointerMove={handleHeaderPointerMove}
          onPointerUp={(e) => finishHeaderDrag(e, false)}
          onPointerCancel={(e) => finishHeaderDrag(e, true)}
        >
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5 md:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Layers className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                  Escena
                </h2>
                <p className="text-sm font-mono-tabular text-[#9CA3AF] truncate">
                  {objects.length} {objects.length === 1 ? 'objeto' : 'objetos'}
                  {objects.length > 0 && ` · ${meshCount} mallas · ${lightCount} luces`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Escena"
              className="min-w-[44px] min-h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 active:scale-[0.95] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scroll-anchored px-3.5 py-3 space-y-2 touch-pan-y">
          {objects.length === 0 ? (
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 px-4 py-7 text-center">
              <p className="text-base font-medium text-[#D1D5DB]">
                Todavía no hay objetos. Toca Agregar objeto o Luz
              </p>
            </div>
          ) : (
            objects.map((item) => (
              <SceneObjectCard
                key={item.id}
                object={item}
                selected={selectedObjectId === item.id}
                editing={editingId === item.id}
                onSelect={onSelectObject}
                onStartEdit={(id) => setEditingId(id)}
                onCommitRename={handleCommitRename}
                onCancelEdit={() => setEditingId(null)}
                onToggleVisibility={onToggleVisibility}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
