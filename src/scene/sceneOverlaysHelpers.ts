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
    session.ready && anim.editorMode === 'modeling' &&
    Boolean(state.selectedObject && state.selectedObject.visible !== false && isSegmentablePrimitiveKind(state.selectedObject.kind)) &&
    !state.selectedLocked && !state.multiSelectMode && !state.separateSelectSession &&
    ui.segmentsStripOpen && ui.activePanel === null && ui.subMode === 'object' &&
    !ui.materialDockOpen && !ui.boneDockOpen &&
    !state.extrudeSession && !state.mergeSession && !state.bevelSession && !state.cutSession && !state.mirrorSession
  );
}

export function buildMirrorDockControls(
  state: ReturnType<typeof useSceneObjectsState>,
  ui: ReturnType<typeof useSceneEditorUi>
): MirrorDockControls {
  return {
    session: state.mirrorSession,
    activeAxes: state.selectedObject?.mirrorEnabled ? normalizeMirrorAxes(state.selectedObject.mirrorAxes) ?? [] : [],
    clipping: Boolean(state.selectedObject?.mirrorClipping),
    onStart: () => { ui.resetTool(); state.startMirrorPlacement(); },
    onEnterFreePlane: () => { ui.resetTool(); state.enterFreeMirrorPlane(); },
    onToggleAxis: (axis) => { ui.resetTool(); state.toggleMirrorAxis(axis); },
    onSetTool: state.setMirrorLineTool,
    onToggleClipping: () => state.toggleMirrorClipping(state.mirrorSession?.objectId),
    onBisect: () => state.bisectMirrorSeam(state.mirrorSession?.objectId),
    onAccept: () => { ui.resetTool(); state.acceptMirrorPlacement(); },
    onCancel: () => { ui.resetTool(); state.cancelMirrorPlacement(); },
    onDisable: (id) => { ui.resetTool(); state.disableMirror(id); },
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
    onAddBone: (parentId) => state.selectedObject && bones.addBoneToObject(state.selectedObject.id, parentId ?? null),
    onUpdateBoneRadius: (r) => state.selectedObject && bones.selectedBone && bones.updateBoneProps(state.selectedObject.id, bones.selectedBone.id, {radius: r}),
    onDeleteBone: (boneId) => state.selectedObject && bones.deleteBoneFromObject(state.selectedObject.id, boneId),
  };
}

export function buildSubToolControls(state: ReturnType<typeof useSceneObjectsState>) {
  return {
    sliderSession: state.subToolSlider,
    pickSession: state.subToolPick,
    onStartInset: () => state.startSubInset(state.subTarget),
    onStartBridgeFace: () => state.startSubBridgeFace(state.subTarget),
    onFillHoles: () => state.executeSubFillHoles(),
    onStartConnectVertex: () => state.startSubConnectVertex(state.subTarget),
    onStartSlideVertex: () => state.startSubSlideVertex(state.subTarget),
    onStartLoopCut: () => state.startSubLoopCut(state.subTarget),
    onStartSlideEdge: () => state.startSubSlideEdge(state.subTarget),
    onStartBridgeEdge: () => state.startSubBridgeEdge(state.subTarget),
    onStartCreaseEdge: () => state.startSubCreaseEdge(state.subTarget),
    onBridgeOppositeFace: state.bridgeOppositeSubFace,
    onCycleSlideDirection: state.cycleSubSlideDirection,
    onChangeSlider: state.updateSubToolSlider,
    onCommitSlider: state.commitSubToolSlider,
    onCancel: state.cancelSubTool,
  };
}

export function buildCutControls(
  state: ReturnType<typeof useSceneObjectsState>,
  ui: ReturnType<typeof useSceneEditorUi>
) {
  return {
    session: state.cutSession,
    onStart: () => { ui.resetTool(); state.startCutMode(); },
    onSetTool: state.setCutPlaneTool,
    onSetMode: (mode: 'plane' | 'knife') => { ui.resetTool(); state.setCutModeKind(mode); },
    onToggleCutThrough: state.toggleCutThrough,
    onUndoKnifePoint: state.undoKnifePoint,
    onApply: () => { ui.resetTool(); state.applyCutPlane(); },
    onApplyByAxis: (axis: 'x' | 'y' | 'z') => { ui.resetTool(); state.applyCutByAxis(axis); },
    onCancel: () => { ui.resetTool(); state.cancelCutMode(); },
  };
}

export function buildImportOverlayProps(state: ReturnType<typeof useSceneObjectsState>) {
  return {
    busy: state.importBusy,
    statusText: state.importStatus,
    error: state.importError,
    lastStats: state.lastImportStats,
    onImportFile: async (file: File, mtlFile?: File) => { await state.importModelFromFile(file, mtlFile); },
    onImportUrl: async (url: string) => { await state.importModelFromUrl(url); },
    onClearError: state.clearImportError,
  };
}


