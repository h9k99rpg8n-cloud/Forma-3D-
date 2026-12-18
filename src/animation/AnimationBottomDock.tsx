import {Bone, ChevronLeft, Maximize2, Move, RotateCw} from 'lucide-react';
import {isBoneEligibleKind} from '../bones/boneTypes';
import {isRadiusScalableKind} from '../scene/sceneCameraCatalog';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {SceneGroupRecord, SceneObjectRecord, TransformToolMode} from '../types/forma';

interface AnimationBottomDockProps {
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedLocked: boolean;
  activeTool: TransformToolMode;
  bonesEditorOpen: boolean;
  onDeselect: () => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onToggleBonesEditor: () => void;
}

export function AnimationBottomDock({
  selectedObject,
  selectedGroup,
  selectedLocked,
  activeTool,
  bonesEditorOpen,
  onDeselect,
  onSelectTransformGroup,
  onToggleBonesEditor,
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
  const showBonesButton = boneEligible && (boneCount > 0 || bonesEditorOpen);

  const btnClass = (active: boolean) =>
    `min-w-[68px] sm:min-w-[78px] min-h-[50px] px-2.5 sm:px-3 py-1 rounded-xl border relative flex flex-col items-center justify-center gap-0.5 text-xs sm:text-sm font-semibold leading-tight whitespace-nowrap shrink-0 transition-all active:scale-[0.97] cursor-pointer touch-manipulation disabled:opacity-35 disabled:cursor-not-allowed ${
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
          onClick={onDeselect}
          aria-label="Quitar selección y volver a herramientas"
          title="Quitar selección"
          className="w-10 min-h-[50px] rounded-xl bg-[#171C27] border border-white/10 text-[#E5E7EB] hover:bg-[#1F2736] flex items-center justify-center shrink-0 transition-all active:scale-[0.97] cursor-pointer touch-manipulation"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTransformGroup('move')}
          disabled={!hasEditableTarget}
          className={btnClass(activeTool === 'move')}
        >
          <Move className="w-[19px] h-[19px] shrink-0" aria-hidden="true" />
          <span>Posición</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTransformGroup('rotate')}
          disabled={!hasEditableTarget}
          className={btnClass(activeTool === 'rotate')}
        >
          <RotateCw className="w-[19px] h-[19px] shrink-0" aria-hidden="true" />
          <span>Rotación</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTransformGroup('scale')}
          disabled={!hasEditableTarget}
          className={btnClass(activeTool === 'scale')}
        >
          <Maximize2 className="w-[19px] h-[19px] shrink-0" aria-hidden="true" />
          <span>{isRadiusScale ? 'Radio' : 'Escala'}</span>
        </button>

        {showBonesButton && (
          <button
            type="button"
            onClick={onToggleBonesEditor}
            aria-label="Editor de huesos"
            className={btnClass(bonesEditorOpen)}
          >
            <Bone className={`w-[19px] h-[19px] shrink-0 ${!bonesEditorOpen ? 'text-amber-300' : ''}`} aria-hidden="true" />
            <span>Huesos</span>
            {boneCount > 0 && (
              <span className="absolute top-1 right-1 px-1 min-w-[16px] rounded-full bg-amber-500/25 text-amber-200 text-[9.5px] leading-tight text-center font-mono-tabular">
                {boneCount}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
