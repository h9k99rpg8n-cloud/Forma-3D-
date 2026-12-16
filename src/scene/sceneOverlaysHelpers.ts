import {useSceneAnimationState} from '../animation/useSceneAnimationState';
import {BoneDockControls} from '../bones/BoneModelingDockItems';
import {useObjectBonesState} from '../bones/useObjectBonesState';
import {normalizeMirrorAxes} from './mirrorCatalog';
import {MirrorDockControls} from './MirrorDockItems';
import {isSegmentablePrimitiveKind} from './primitiveSegments';
import {useSceneEditorUi} from './useSceneEditorUi';
import {useSceneObjectsState} from './useSceneObjectsState';
import {useSceneViewportSession} from './useSceneViewportSession';

export function canShowTopSegmentsMenu(params: {
  session: ReturnType<typeof useSceneViewportSession>;
  anim: ReturnType<typeof useSceneAnimationState>;
  state: ReturnType<typeof useSceneObjectsState>;
  ui: ReturnType<typeof useSceneEditorUi>;
}): boolean {
  const {session, anim, state, ui} = params;
  return (
    session.ready &&
    anim.editorMode === 'modeling' &&
    Boolean(
      state.selectedObject &&
        state.selectedObject.visible !== false &&
        isSegmentablePrimitiveKind(state.selectedObject.kind)
    ) &&
    !state.selectedLocked &&
    !state.multiSelectMode &&
    !state.separateSelectSession &&
    ui.segmentsStripOpen &&
    ui.activePanel === null &&
    ui.subMode === 'object' &&
    !ui.materialDockOpen &&
    !ui.boneDockOpen &&
    !state.extrudeSession &&
    !state.mergeSession &&
    !state.bevelSession &&
    !state.cutSession &&
    !state.mirrorSession
  );
}

export function buildMirrorDockControls(
  state: ReturnType<typeof useSceneObjectsState>,
  ui: ReturnType<typeof useSceneEditorUi>
): MirrorDockControls {
  return {
    session: state.mirrorSession,
    activeAxes: state.selectedObject?.mirrorEnabled
      ? normalizeMirrorAxes(state.selectedObject.mirrorAxes) ?? []
      : [],
    onStart: () => {
      ui.resetTool();
      state.startMirrorPlacement();
    },
    onEnterFreePlane: () => {
      ui.resetTool();
      state.enterFreeMirrorPlane();
    },
    onToggleAxis: (axis) => {
      ui.resetTool();
      state.toggleMirrorAxis(axis);
    },
    onSetTool: state.setMirrorLineTool,
    onAccept: () => {
      ui.resetTool();
      state.acceptMirrorPlacement();
    },
    onCancel: () => {
      ui.resetTool();
      state.cancelMirrorPlacement();
    },
    onDisable: (id) => {
      ui.resetTool();
      state.disableMirror(id);
    },
  };
}

export function buildBoneDockControls(
  state: ReturnType<typeof useSceneObjectsState>,
  ui: ReturnType<typeof useSceneEditorUi>,
  bones: ReturnType<typeof useObjectBonesState>
): BoneDockControls {
  return {
    open: ui.boneDockOpen,
    eligible: bones.canEditSelectedBones,
    bones: bones.selectedObjectBones,
    selectedBone: bones.selectedBone,
    onEnter: ui.handleEnterBoneMode,
    onExit: ui.handleExitBoneMode,
    onSelectBone: bones.setSelectedBoneId,
    onAddBone: (parentId) =>
      state.selectedObject && bones.addBoneToObject(state.selectedObject.id, parentId ?? null),
    onUpdateBoneRadius: (r) =>
      state.selectedObject &&
      bones.selectedBone &&
      bones.updateBoneProps(state.selectedObject.id, bones.selectedBone.id, {radius: r}),
    onDeleteBone: (boneId) =>
      state.selectedObject && bones.deleteBoneFromObject(state.selectedObject.id, boneId),
  };
}
