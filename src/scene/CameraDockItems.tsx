import {
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  LockOpen,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {SceneObjectRecord, TransformToolMode} from '../types/forma';
import {normalizeDelkaFilterId} from './delkaCatalog';
import {PrimitiveIcon} from './PrimitiveIcon';
import {TransformToolButtons} from './TransformToolButtons';

interface CameraDockItemsProps {
  selectedObject: SceneObjectRecord;
  isLocked: boolean;
  activePanel: string | null;
  activeTool: TransformToolMode;
  cameraPreviewActive: boolean;
  dockButtonBase: string;
  onDeselect: () => void;
  onUnlockObject: (objectId: string) => void;
  onDuplicateObject: (objectId: string) => void;
  onRequestDeleteObject: (objectId: string) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onOpenFilters: () => void;
  onTogglePreview: () => void;
  onOpenSceneList: () => void;
}

export function CameraDockItems({
  selectedObject,
  isLocked,
  activePanel,
  activeTool,
  cameraPreviewActive,
  dockButtonBase,
  onDeselect,
  onUnlockObject,
  onDuplicateObject,
  onRequestDeleteObject,
  onSelectTransformGroup,
  onOpenFilters,
  onTogglePreview,
  onOpenSceneList,
}: CameraDockItemsProps) {
  const activeFilter = normalizeDelkaFilterId(selectedObject.cameraFilter);
  const filtersOpen = activePanel === 'delka_filters';
  const lockedCls = isLocked ? 'opacity-35 cursor-not-allowed' : '';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onDeselect}
        aria-label="Volver y quitar selección"
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Volver</span>
      </button>

      {isLocked && (
        <button
          type="button"
          onClick={() => onUnlockObject(selectedObject.id)}
          aria-label={`Desbloquear ${selectedObject.name}`}
          className={`${dockButtonBase} bg-amber-500/15 text-amber-300 hover:bg-amber-500/25`}
        >
          <LockOpen className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Desbloquear</span>
        </button>
      )}

      <TransformToolButtons
        activeTool={activeTool}
        disabled={isLocked}
        dockButtonBase={dockButtonBase}
        isLight
        lightSupportsRadius
        radiusAriaLabel="Radio de cámara"
        onSelectTransformGroup={onSelectTransformGroup}
      />

      <button
        type="button"
        onClick={onTogglePreview}
        aria-label="Vista previa de cámara"
        aria-pressed={cameraPreviewActive}
        className={`${dockButtonBase} ${
          cameraPreviewActive
            ? 'bg-sky-500/22 text-sky-200'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        {cameraPreviewActive ? (
          <EyeOff className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        ) : (
          <Eye className="w-[20px] h-[20px] text-sky-300" strokeWidth={1.85} aria-hidden="true" />
        )}
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Vista previa</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={onOpenFilters}
        aria-label="Filtros de cámara"
        aria-pressed={filtersOpen}
        className={`${dockButtonBase} relative ${lockedCls} ${
          filtersOpen
            ? 'bg-white/12 text-violet-300'
            : activeFilter !== 'none'
              ? 'bg-violet-500/15 text-violet-200 hover:bg-violet-500/22'
              : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Sparkles className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Filtros</span>
        {activeFilter !== 'none' && (
          <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-violet-400" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() => onDuplicateObject(selectedObject.id)}
        aria-label={`Duplicar ${selectedObject.name}`}
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <Copy className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Duplicar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onRequestDeleteObject(selectedObject.id)}
        aria-label={`Eliminar ${selectedObject.name}`}
        className={`${dockButtonBase} ${lockedCls} text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}
      >
        <Trash2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Eliminar</span>
      </button>

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label={`Objeto seleccionado: ${selectedObject.name}`}
        className={`${dockButtonBase} max-w-[96px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <PrimitiveIcon kind={selectedObject.kind} className="w-[20px] h-[20px] text-sky-300" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[78px]">
          {selectedObject.name}
        </span>
      </button>
    </div>
  );
}
