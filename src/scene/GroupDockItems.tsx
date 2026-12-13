import {
  ArrowLeft,
  Boxes,
  Copy,
  FolderOpen,
  LockOpen,
  Maximize2,
  Move,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {SceneGroupRecord, TransformToolMode} from '../types/forma';

interface GroupDockItemsProps {
  selectedGroup: SceneGroupRecord;
  childCount: number;
  isLocked: boolean;
  activeTool: TransformToolMode;
  dockButtonBase: string;
  onDeselect: () => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onOpenGroup: (groupId: string) => void;
  onDuplicateGroup: (groupId: string) => void;
  onRequestDeleteGroup: (groupId: string) => void;
  onUnlockGroup: (groupId: string) => void;
  onOpenSceneList: () => void;
}

export function GroupDockItems({
  selectedGroup,
  childCount,
  isLocked,
  activeTool,
  dockButtonBase,
  onDeselect,
  onSelectTransformGroup,
  onOpenGroup,
  onDuplicateGroup,
  onRequestDeleteGroup,
  onUnlockGroup,
  onOpenSceneList,
}: GroupDockItemsProps) {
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
          onClick={() => onUnlockGroup(selectedGroup.id)}
          aria-label="Desbloquear grupo"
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
        aria-label="Mover grupo"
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
        aria-label="Rotar grupo"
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
        aria-label="Escalar grupo"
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
        onClick={() => onOpenGroup(selectedGroup.id)}
        aria-label={`Abrir grupo ${selectedGroup.name} para editar piezas`}
        className={`${dockButtonBase} text-sky-300 hover:bg-sky-500/15 active:scale-[0.95]`}
      >
        <FolderOpen className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Abrir grupo</span>
      </button>

      <button
        type="button"
        onClick={() => onDuplicateGroup(selectedGroup.id)}
        aria-label={`Duplicar grupo ${selectedGroup.name}`}
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <Copy className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Duplicar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onRequestDeleteGroup(selectedGroup.id)}
        aria-label={`Eliminar grupo ${selectedGroup.name}`}
        className={`${dockButtonBase} ${lockedCls} text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}
      >
        <Trash2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Eliminar</span>
      </button>

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label={`Grupo seleccionado: ${selectedGroup.name}`}
        className={`${dockButtonBase} max-w-[104px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <Boxes className="w-[20px] h-[20px] text-sky-300" aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[84px]">
          {selectedGroup.name} ({childCount})
        </span>
      </button>
    </div>
  );
}
