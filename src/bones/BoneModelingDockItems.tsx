import {ArrowLeft, Bone, Maximize2, Move, Plus, RotateCw, Trash2} from 'lucide-react';
import {SceneObjectRecord, TransformToolMode} from '../types/forma';
import {ObjectBoneRecord} from './boneTypes';

export interface BoneDockControls {
  open: boolean;
  eligible: boolean;
  bones: ObjectBoneRecord[];
  selectedBone: ObjectBoneRecord | null;
  onEnter: () => void;
  onExit: () => void;
  onSelectBone: (boneId: string | null) => void;
  onAddBone: (parentBoneId?: string | null) => void;
  onUpdateBoneRadius: (radius: number) => void;
  onDeleteBone: (boneId: string) => void;
}

export function BoneModelingDockItems(props: {
  selectedObject: SceneObjectRecord;
  activeTool: TransformToolMode;
  bones: BoneDockControls;
  dockButtonBase: string;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onOpenSceneList: () => void;
}) {
  const {selectedObject, activeTool, bones, dockButtonBase, onSelectTransformGroup, onOpenSceneList} = props;
  const hasSelectedBone = Boolean(bones.selectedBone);
  const moveActive = activeTool === 'move';
  const rotateActive = activeTool === 'rotate';
  const scaleActive = activeTool === 'scale';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={bones.onExit}
        aria-label="Salir de huesos"
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Volver</span>
      </button>

      <button
        type="button"
        onClick={() => bones.onAddBone(null)}
        aria-label="Crear hueso en el objeto"
        className={`${dockButtonBase} bg-sky-500/20 text-sky-200 hover:bg-sky-500/30 active:scale-[0.95]`}
      >
        <Plus className="w-[20px] h-[20px]" strokeWidth={2} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">+ Hueso</span>
      </button>

      <button
        type="button"
        disabled={!hasSelectedBone}
        onClick={() => onSelectTransformGroup('move')}
        aria-label="Mover hueso"
        aria-pressed={moveActive}
        className={`${dockButtonBase} disabled:opacity-35 disabled:cursor-not-allowed ${
          moveActive ? 'bg-blue-500/25 text-blue-300' : 'text-white hover:bg-white/8'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      <button
        type="button"
        disabled={!hasSelectedBone}
        onClick={() => onSelectTransformGroup('rotate')}
        aria-label="Rotar hueso"
        aria-pressed={rotateActive}
        className={`${dockButtonBase} disabled:opacity-35 disabled:cursor-not-allowed ${
          rotateActive ? 'bg-blue-500/25 text-blue-300' : 'text-white hover:bg-white/8'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
      </button>

      <button
        type="button"
        disabled={!hasSelectedBone}
        onClick={() => onSelectTransformGroup('scale')}
        aria-label="Escalar hueso"
        aria-pressed={scaleActive}
        className={`${dockButtonBase} disabled:opacity-35 disabled:cursor-not-allowed ${
          scaleActive ? 'bg-blue-500/25 text-blue-300' : 'text-white hover:bg-white/8'
        }`}
      >
        <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Escalar</span>
      </button>

      <button
        type="button"
        disabled={!hasSelectedBone}
        onClick={() => bones.selectedBone && bones.onDeleteBone(bones.selectedBone.id)}
        aria-label="Eliminar hueso seleccionado"
        className={`${dockButtonBase} disabled:opacity-35 disabled:cursor-not-allowed text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}
      >
        <Trash2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Eliminar</span>
      </button>

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label={`Huesos de ${selectedObject.name}`}
        className={`${dockButtonBase} max-w-[104px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <Bone className="w-[20px] h-[20px] text-amber-300" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[86px]">
          {bones.bones.length} {bones.bones.length === 1 ? 'hueso' : 'huesos'}
        </span>
      </button>
    </div>
  );
}
