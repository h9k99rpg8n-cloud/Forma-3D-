import {
  ArrowLeft,
  Compass,
  Copy,
  LockOpen,
  Maximize2,
  Move,
  Palette,
  RotateCw,
  Ruler,
  Trash2,
  Type,
} from 'lucide-react';
import {SceneObjectRecord, TransformToolMode} from '../types/forma';
import {PrimitiveIcon} from './PrimitiveIcon';

interface TextDockItemsProps {
  selectedObject: SceneObjectRecord;
  isLocked: boolean;
  activePanel: string | null;
  activeTool: TransformToolMode;
  dockButtonBase: string;
  onDeselect: () => void;
  onUnlockObject: (objectId: string) => void;
  onDuplicateObject: (objectId: string) => void;
  onRequestDeleteObject: (objectId: string) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onOpenTextPanel: (panel: 'text_edit' | 'text_size' | 'text_angle') => void;
  onOpenMaterial: () => void;
  onOpenSceneList: () => void;
}

export function TextDockItems({
  selectedObject,
  isLocked,
  activePanel,
  activeTool,
  dockButtonBase,
  onDeselect,
  onUnlockObject,
  onDuplicateObject,
  onRequestDeleteObject,
  onSelectTransformGroup,
  onOpenTextPanel,
  onOpenMaterial,
  onOpenSceneList,
}: TextDockItemsProps) {
  const lockedCls = isLocked ? 'opacity-35 cursor-not-allowed' : '';
  const hasAngle = Math.abs(selectedObject.textAngleDeg ?? 0) > 0.1;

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

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onSelectTransformGroup('move')}
        aria-label="Mover"
        aria-pressed={activeTool === 'move'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'move' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onSelectTransformGroup('rotate')}
        aria-label="Rotar"
        aria-pressed={activeTool === 'rotate'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'rotate' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onSelectTransformGroup('scale')}
        aria-label="Escalar"
        aria-pressed={activeTool === 'scale'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'scale' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Escalar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onOpenTextPanel('text_edit')}
        aria-label="Editar texto"
        aria-pressed={activePanel === 'text_edit'}
        className={`${dockButtonBase} ${lockedCls} ${
          activePanel === 'text_edit' ? 'bg-white/12 text-sky-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Type className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Texto</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onOpenTextPanel('text_size')}
        aria-label="Tamaño y altura"
        aria-pressed={activePanel === 'text_size'}
        className={`${dockButtonBase} ${lockedCls} ${
          activePanel === 'text_size' ? 'bg-white/12 text-sky-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Ruler className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Tamaño</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onOpenTextPanel('text_angle')}
        aria-label="Ángulo de inclinación"
        aria-pressed={activePanel === 'text_angle'}
        className={`${dockButtonBase} relative ${lockedCls} ${
          activePanel === 'text_angle' ? 'bg-white/12 text-sky-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Compass className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Ángulo</span>
        {hasAngle && (
          <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-sky-400" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={onOpenMaterial}
        aria-label="Material"
        aria-pressed={activePanel === 'material'}
        className={`${dockButtonBase} ${lockedCls} ${
          activePanel === 'material' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Palette className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Material</span>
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
        <PrimitiveIcon kind={selectedObject.kind} className="w-[20px] h-[20px] text-white" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[78px]">
          {selectedObject.name}
        </span>
      </button>
    </div>
  );
}
