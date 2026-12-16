import {Bone, Film, Layers, Maximize2, Move, RotateCw} from 'lucide-react';
import {isBoneEligibleKind} from '../bones/boneTypes';
import {isRadiusScalableKind} from '../scene/sceneCameraCatalog';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {SceneGroupRecord, SceneObjectRecord, TransformToolMode} from '../types/forma';

interface AnimationBottomDockProps {
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedLocked: boolean;
  activeTool: TransformToolMode;
  animationsCount: number;
  clipsModalOpen: boolean;
  bonesEditorOpen: boolean;
  boneSelected: boolean;
  sceneListOpen: boolean;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onToggleBonesEditor: () => void;
  onOpenClipsModal: () => void;
  onOpenSceneList: () => void;
}

export function AnimationBottomDock({
  selectedObject,
  selectedGroup,
  selectedLocked,
  activeTool,
  animationsCount,
  clipsModalOpen,
  bonesEditorOpen,
  boneSelected,
  sceneListOpen,
  onSelectTransformGroup,
  onToggleBonesEditor,
  onOpenClipsModal,
  onOpenSceneList,
}: AnimationBottomDockProps) {
  const hasEditableTarget = Boolean(
    (selectedGroup && selectedGroup.visible !== false) ||
      (selectedObject && selectedObject.visible !== false)
  ) && !selectedLocked;

  const isRadiusScale = Boolean(selectedObject && isRadiusScalableKind(selectedObject.kind));
  const boneEligible = Boolean(
    selectedObject && !selectedGroup && selectedObject.visible !== false && !selectedLocked && isBoneEligibleKind(selectedObject.kind)
  );
  const boneCount = selectedObject?.bones?.length ?? 0;

  const btnClass = (active: boolean) =>
    `min-w-[56px] sm:min-w-[66px] min-h-[48px] px-1.5 sm:px-2 py-1 rounded-xl border relative flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-semibold leading-tight whitespace-nowrap shrink-0 transition-all active:scale-[0.97] cursor-pointer touch-manipulation disabled:opacity-35 disabled:cursor-not-allowed ${
      active
        ? 'bg-blue-600 border-blue-400/70 text-white shadow-md'
        : 'bg-[#171C27] border-white/10 text-[#E5E7EB] hover:bg-[#1F2736]'
    }`;

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto w-full flex justify-center"
    >
      <div className="max-w-full rounded-2xl bg-[#11151E]/95 border border-white/15 shadow-2xl p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => onSelectTransformGroup('move')}
          disabled={!hasEditableTarget}
          className={btnClass(activeTool === 'move')}
        >
          <Move className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>Posición</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTransformGroup('rotate')}
          disabled={!hasEditableTarget}
          className={btnClass(activeTool === 'rotate')}
        >
          <RotateCw className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>Rotación</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTransformGroup('scale')}
          disabled={!hasEditableTarget || boneSelected}
          className={btnClass(activeTool === 'scale' && !boneSelected)}
        >
          <Maximize2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>{isRadiusScale ? 'Radio' : 'Escala'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleBonesEditor}
          disabled={!boneEligible}
          aria-label="Editor de huesos"
          className={btnClass(bonesEditorOpen)}
        >
          <Bone className={`w-[18px] h-[18px] shrink-0 ${boneCount > 0 && !bonesEditorOpen ? 'text-amber-300' : ''}`} aria-hidden="true" />
          <span>Huesos</span>
          {boneCount > 0 && (
            <span className="absolute top-1 right-1 px-1 min-w-[16px] rounded-full bg-amber-500/25 text-amber-200 text-[9.5px] leading-tight text-center font-mono-tabular">
              {boneCount}
            </span>
          )}
        </button>

        <span className="w-px h-7 bg-white/10 shrink-0 mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenClipsModal}
          aria-label="Animación y clips"
          className={btnClass(clipsModalOpen)}
        >
          <Film className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>Animación</span>
          {animationsCount > 0 && (
            <span className="absolute top-1 right-1 px-1 min-w-[16px] rounded-full bg-white/18 text-[9.5px] leading-tight text-center font-mono-tabular">
              {animationsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSceneList}
          className={btnClass(sceneListOpen)}
        >
          <Layers className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>Escena</span>
        </button>
      </div>
    </div>
  );
}
