import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useAnimationTransformBridge} from '../animation/useAnimationTransformBridge';
import {useSceneAnimationState} from '../animation/useSceneAnimationState';
import {useObjectBonesState} from '../bones/useObjectBonesState';
import {useEditorSettings} from '../storage/useEditorSettings';
import {
  AnimationClipRecord, ProjectRecord, SaveStatus, SceneFolderRecord,
  SceneGroupRecord, SceneObjectRecord, SkySettings, TransformToolMode,
} from '../types/forma';
import {AxisDirection} from './cameraController';
import {CameraPipFrame} from './CameraPipFrame';
import {isDelkaKind} from './delkaCatalog';
import {isObjectEffectivelyVisible} from './hierarchyMath';
import {HistoryNoticeToast, useHistoryKeyboardShortcuts} from './HistoryControls';
import {isLightKind} from './lightCatalog';
import {ModelExportFormat} from './modelExporter';
import {isCameraKind} from './sceneCameraCatalog';
import {buildDeleteConfirmTarget, DeleteConfirmTarget} from './SceneDeleteConfirmModal';
import {SceneEngineController} from './SceneEngine';
import {SceneEditorOverlaysLayer} from './SceneEditorOverlaysLayer';
import {SceneTopBar} from './SceneHudBars';
import {SelectionModeRail} from './SelectionModeRail';
import {isTextKind} from './textCatalog';
import {useSceneEditorUi} from './useSceneEditorUi';
import {SceneAnimationHistoryBridge, useSceneObjectsState} from './useSceneObjectsState';
import {SceneBoneCallbacks, useSceneViewportSession} from './useSceneViewportSession';
import {useViewportShortcuts} from './useViewportShortcuts';

interface SceneViewProps {
  project: ProjectRecord;
  saveStatus: SaveStatus;
  onSaveProjectObjects: (
    projectId: string, objects: SceneObjectRecord[], selectedObjectId: string | null,
    sky?: SkySettings, thumbnailDataUrl?: string | null, folders?: SceneFolderRecord[],
    groups?: SceneGroupRecord[], animations?: AnimationClipRecord[], activeAnimationId?: string | null
  ) => Promise<void>;
  onBack: () => void;
}

export function SceneView({project, saveStatus, onSaveProjectObjects, onBack}: SceneViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneEngineController | null>(null);
  const animBridgeRef = useRef<SceneAnimationHistoryBridge | null>(null);
  const appendImportedAnimationsRef = useRef<(clips: AnimationClipRecord[]) => void>(() => {});
  const clearUiRef = useRef<() => void>(() => {});
  const clearAnimLiveRef = useRef<() => void>(() => {});
  const boneCbRef = useRef<SceneBoneCallbacks>({});
  const {editorSettings, updateEditorSettings} = useEditorSettings();
  const [deleteTarget, setDeleteTarget] = useState<DeleteConfirmTarget | null>(null);
  const [cameraPreviewActive, setCameraPreviewActive] = useState(false);

  const state = useSceneObjectsState({
    projectId: project.id, initialProjectObjects: project.objects,
    initialProjectFolders: project.folders, initialProjectGroups: project.groups,
    initialProjectAnimations: project.animations, initialActiveAnimationId: project.activeAnimationId,
    initialSelectedObjectId: project.selectedObjectId, initialProjectSky: project.sky,
    controllerRef, animBridgeRef, appendImportedAnimationsRef, onSaveProjectObjects,
  });

  const anim = useSceneAnimationState({
    projectId: project.id, initialAnimations: project.animations, initialActiveAnimationId: project.activeAnimationId,
    objectsRef: state.objectsRef, foldersRef: state.foldersRef, groupsRef: state.groupsRef,
    selectedIdRef: state.selectedIdRef, skyRef: state.skyRef, controllerRef,
    saveFnRef: state.saveFnRef, recordStep: state.recordStep,
    onBeforeEnterAnimation: () => {
      clearUiRef.current();
      controllerRef.current?.setSubMode('object');
      controllerRef.current?.setToolMode('select');
    },
    onAfterExitAnimation: () => {
      clearAnimLiveRef.current();
      clearUiRef.current();
      controllerRef.current?.setSubMode('object');
      controllerRef.current?.setToolMode('select');
    },
  });

  animBridgeRef.current = {
    getCurrent: () => ({animations: anim.animationsRef.current, activeAnimationId: anim.activeAnimIdRef.current}),
    applyFromHistory: anim.applyAnimationSnapshotFromHistory,
  };
  appendImportedAnimationsRef.current = anim.appendImportedClips;

  const ui = useSceneEditorUi({
    selectedObject: state.selectedObject, selectedGroup: state.selectedGroup,
    selectedLocked: state.selectedLocked, multiSelectMode: state.multiSelectMode,
    separateSelectObjectId: state.separateSelectSession?.objectId ?? null,
    addPrimitive: state.addPrimitive, addLight: state.addLight, addCamera: state.addCamera,
    addText3d: state.addText3d, deselectObject: state.deselectObject,
    clearSubUi: state.clearSubUi, clearModelingSessions: state.clearAllModelingSessions,
    clearSeparateSession: state.clearSeparateSessions,
  });
  clearUiRef.current = ui.clearToolStrips;

  const animPoseResetKey = `${anim.currentTime}:${anim.activeAnimationId ?? ''}:${anim.isPlaying ? 1 : 0}:${anim.selectedKeyframeId ?? ''}:${anim.activeAnimation ? Object.keys(anim.activeAnimation.tracks).length : 0}`;
  const animTransform = useAnimationTransformBridge({
    editorMode: anim.editorMode, poseResetKey: animPoseResetKey,
    selectedObject: state.selectedObject, selectedGroup: state.selectedGroup, controllerRef,
    previewModelingLive: state.previewTransformLive, commitModelingTransform: state.commitTransform,
  });
  clearAnimLiveRef.current = animTransform.clearLiveAnimPose;

  const mirrorStyle = useMemo(() => ({
    color: editorSettings.mirrorLineColor, opacity: editorSettings.mirrorLineOpacity,
    style: editorSettings.mirrorLineStyle, thickness: editorSettings.mirrorLineThickness, showPlaneTint: editorSettings.mirrorShowPlaneTint,
  }), [editorSettings.mirrorLineColor, editorSettings.mirrorLineOpacity, editorSettings.mirrorLineStyle, editorSettings.mirrorLineThickness, editorSettings.mirrorShowPlaneTint]);

  const selectionOutlineStyle = useMemo(() => ({
    visible: editorSettings.showSelectionOutline, color: editorSettings.selectionOutlineColor, thickness: editorSettings.selectionOutlineThickness,
  }), [editorSettings.showSelectionOutline, editorSettings.selectionOutlineColor, editorSettings.selectionOutlineThickness]);

  const activeSceneCamera = useMemo(() => {
    if (state.selectedObject && isCameraKind(state.selectedObject.kind) && isObjectEffectivelyVisible(state.selectedObject, state.folders, state.groups)) return state.selectedObject;
    return state.objects.find((obj) => isCameraKind(obj.kind) && isObjectEffectivelyVisible(obj, state.folders, state.groups)) ?? null;
  }, [state.folders, state.groups, state.objects, state.selectedObject]);

  const effectivePreviewActive = cameraPreviewActive && Boolean(activeSceneCamera);

  const session = useSceneViewportSession({
    projectId: project.id, mountRef, controllerRef,
    initialObjectsRef: state.initialObjectsRef, initialFoldersRef: state.initialFoldersRef,
    initialGroupsRef: state.initialGroupsRef, initialSelectedRef: state.initialSelectedRef, initialSkyRef: state.initialSkyRef,
    gridVisible: editorSettings.showGrid, cameraSensitivity: editorSettings.cameraSensitivity,
    scaleMode: editorSettings.scaleMode, cutPlaneColor: editorSettings.cutPlaneColor,
    cutPlaneOpacity: editorSettings.cutPlaneOpacity, mirrorStyle, selectionOutlineStyle,
    showGizmos: editorSettings.showGizmos, gizmoSize: editorSettings.gizmoSize,
    optimizedMode: Boolean(project.optimizedMode),
    interactionEnabled: ui.activePanel === null && !state.separatePickerOpen && deleteTarget === null && !effectivePreviewActive,
    activeTool: ui.activeTool, subMode: anim.editorMode === 'animation' ? 'object' : ui.subMode,
    bevelActive: anim.editorMode === 'modeling' && Boolean(state.bevelSession) && ui.activePanel === null,
    onSelectObject: state.handleViewportSelect,
    onTransformLive: animTransform.handleViewportTransformLive, onTransformCommit: animTransform.handleViewportTransformCommit,
    onSubSelectChange: state.handleSubSelectChange, onSubTransformLive: state.previewSubTransformLive,
    onSubTransformCommit: state.commitSubTransform, onBevelDragDelta: state.adjustBevelByDelta,
    onLightPropsLive: state.previewLightProps, onLightPropsCommit: state.commitLightProps,
    onSkyAssetMissing: state.handleSkyAssetMissing, boneCallbacksRef: boneCbRef, onResetSessionUi: ui.handleResetSessionUi,
  });

  const bones = useObjectBonesState({
    objects: state.objects, objectsRef: state.objectsRef,
    selectedObject: state.selectedObject, selectedObjectId: state.selectedObjectId,
    selectedLocked: state.selectedLocked, multiSelectMode: state.multiSelectMode,
    editorMode: anim.editorMode, boneModeOpen: ui.boneDockOpen, setBoneModeOpen: ui.setBoneDockOpen,
    animPoseResetKey, ready: session.ready, controllerRef, animBridgeRef,
    selectObjectById: state.handleViewportSelect, commitObjects: state.commitObjects,
    recordStep: state.recordStep, setActiveTool: ui.setActiveTool,
  });
  boneCbRef.current = {
    onSelectBone: bones.handleBoneSelectFromViewport, onBoneRestLive: bones.handleBoneRestLive,
    onBoneRestCommit: bones.handleBoneRestCommit, onBoneAnimLive: bones.handleBoneAnimLive, onBoneAnimCommit: bones.handleBoneAnimCommit,
  };

  useEffect(() => {
    if (!activeSceneCamera && cameraPreviewActive) setCameraPreviewActive(false);
  }, [activeSceneCamera, cameraPreviewActive]);

  useEffect(() => {
    if (!session.ready) return;
    controllerRef.current?.setCameraPreview(effectivePreviewActive, activeSceneCamera?.id ?? null);
  }, [activeSceneCamera?.id, effectivePreviewActive, session.ready]);

  useHistoryKeyboardShortcuts({
    enabled:
      session.ready && !session.loadError && !session.contextLost && !ui.exiting &&
      deleteTarget === null && ui.activePanel !== 'add' && ui.activePanel !== 'add_light',
    onUndo: state.undo, onRedo: state.redo,
  });

  const handleBack = useCallback(async () => {
    if (ui.exiting) return;
    ui.setExiting(true);
    setCameraPreviewActive(false);
    controllerRef.current?.setCameraPreview(false, null);
    controllerRef.current?.setCameraPip(false, null, null);
    anim.stopPlayback();
    try {
      const thumbnail = controllerRef.current?.captureThumbnail() ?? undefined;
      await state.flushSave(thumbnail);
    } finally {
      onBack();
    }
  }, [anim, onBack, state, ui]);

  const handleSelectTransformGroup = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>) => {
      if (state.extrudeSession) state.commitExtrude();
      if (state.bevelSession) state.commitBevel();
      if (state.mergeSession) state.cancelVertexMerge();
      ui.handleSelectTransformGroup(mode);
    },
    [state, ui]
  );

  const toggleCameraPreview = useCallback(() => {
    if (!activeSceneCamera) return;
    setCameraPreviewActive((prev) => !prev);
  }, [activeSceneCamera]);

  const handleOrbit = useCallback((dx: number, dy: number) => controllerRef.current?.orbitByDelta(dx, dy), []);
  const handleAlignAxis = useCallback((axis: AxisDirection) => controllerRef.current?.alignToAxis(axis), []);
  const handleResetCamera = useCallback(() => controllerRef.current?.resetCamera(), []);
  const handleExportModel = useCallback(
    async (format: ModelExportFormat) => (await controllerRef.current?.exportSceneModel(format, project.name)) ?? null,
    [project.name]
  );

  const {shortcutNotice} = useViewportShortcuts({
    mountRef,
    enabled: session.ready && !session.loadError && !session.contextLost && !ui.exiting && ui.activePanel === null && deleteTarget === null,
    shortcuts: editorSettings.shortcuts, editorSettings, onChangeSettings: updateEditorSettings,
    onAddLight: ui.handleSelectLight, onAddPrimitive: ui.handleSelectPrimitive, onAddCamera: ui.handleAddCamera,
    onToggleEditorMode: anim.toggleEditorMode, onToggleCameraPreview: toggleCameraPreview,
    onResetCamera: handleResetCamera, onUndo: state.undo, onRedo: state.redo,
  });

  const requestDeleteNode = useCallback(
    (type: 'object' | 'folder' | 'group', id: string) => {
      const built = buildDeleteConfirmTarget(type, id, state.objects, state.folders, state.groups);
      if (built) setDeleteTarget(built);
    },
    [state.folders, state.groups, state.objects]
  );

  const selectedGroupChildCount = useMemo(
    () => (state.selectedGroup ? state.objects.filter((o) => o.groupId === state.selectedGroup?.id).length : 0),
    [state.objects, state.selectedGroup]
  );
  const openedGroup = useMemo(
    () => (state.openedGroupId ? state.groups.find((g) => g.id === state.openedGroupId) ?? null : null),
    [state.groups, state.openedGroupId]
  );

  return (
    <div className="fixed inset-0 w-full h-[100dvh] bg-[#1D2026] overflow-hidden overscroll-none select-none animate-forma-fade" tabIndex={-1}>
      <div ref={mountRef} className="absolute inset-0 w-full h-full touch-none" aria-label={`Escena 3D de ${project.name}`} />

      {session.ready && (
        <>
          <SceneTopBar
            projectName={project.name} saveStatus={saveStatus} exiting={ui.exiting}
            objectCount={state.objects.length} selectedObject={state.selectedObject} selectedGroup={state.selectedGroup}
            sceneListOpen={ui.activePanel === 'scene'} camQuat={session.camQuat}
            editorMode={anim.editorMode} hasSceneCamera={Boolean(activeSceneCamera)}
            cameraPreviewActive={effectivePreviewActive} showNavGizmo={editorSettings.showNavGizmo}
            onToggleEditorMode={anim.toggleEditorMode} onToggleCameraPreview={toggleCameraPreview}
            onResetCamera={handleResetCamera} onBack={() => void handleBack()}
            onOpenSceneList={() => ui.togglePanel('scene')} onOrbit={handleOrbit} onAlignAxis={handleAlignAxis}
          />

          <CameraPipFrame
            visible={
              editorSettings.showCameraPip && !effectivePreviewActive && Boolean(activeSceneCamera) &&
              ui.activePanel !== 'settings' && ui.activePanel !== 'history' && !deleteTarget
            }
            cameraId={activeSceneCamera?.id ?? null} cameraName={activeSceneCamera?.name ?? 'Cámara'}
            mountRef={mountRef} controllerRef={controllerRef} ready={session.ready}
            onEnterPreview={() => setCameraPreviewActive(true)}
          />

          <SelectionModeRail
            visible={
              anim.editorMode === 'modeling' && !effectivePreviewActive &&
              Boolean(
                state.selectedObject && state.selectedObject.visible !== false && !state.selectedLocked &&
                !state.multiSelectMode && !isLightKind(state.selectedObject.kind) &&
                !isCameraKind(state.selectedObject.kind) && !isDelkaKind(state.selectedObject.kind) &&
                !isTextKind(state.selectedObject.kind)
              ) &&
              ui.activePanel === null && !ui.materialDockOpen && !ui.boneDockOpen &&
              !state.cutSession && !state.mirrorSession && !state.separateSelectSession
            }
            subMode={ui.subMode} onSelectSubMode={ui.handleSelectSubMode}
          />

          <HistoryNoticeToast message={shortcutNotice ?? state.historyNotice} />
        </>
      )}

      <SceneEditorOverlaysLayer
        projectName={project.name} optimizedMode={Boolean(project.optimizedMode)} saveStatus={saveStatus} editorSettings={editorSettings}
        state={state} ui={ui} session={session} anim={anim} animTransform={animTransform} bones={bones}
        deleteTarget={deleteTarget} selectedGroupChildCount={selectedGroupChildCount} openedGroup={openedGroup}
        cameraPreviewActive={effectivePreviewActive} onToggleCameraPreview={toggleCameraPreview}
        onCloseDeleteModal={() => setDeleteTarget(null)} onRequestDeleteNode={requestDeleteNode}
        onSelectTransformGroup={handleSelectTransformGroup} onExportModel={handleExportModel}
        onChangeSettings={updateEditorSettings} onBackFromError={onBack} onBackFromContextLost={() => void handleBack()}
      />
    </div>
  );
}
