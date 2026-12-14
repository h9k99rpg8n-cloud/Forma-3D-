import {useCallback, useMemo, useRef, useState} from 'react';
import {useEditorSettings} from '../storage/useEditorSettings';
import {
  ProjectRecord,
  SaveStatus,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
  TransformToolMode,
} from '../types/forma';
import {AxisDirection} from './cameraController';
import {isDelkaKind} from './delkaCatalog';
import {HistoryNoticeToast, useHistoryKeyboardShortcuts} from './HistoryControls';
import {isLightKind} from './lightCatalog';
import {ModelExportFormat} from './modelExporter';
import {buildDeleteConfirmTarget, DeleteConfirmTarget} from './SceneDeleteConfirmModal';
import {SceneEngineController} from './SceneEngine';
import {SceneEditorOverlaysLayer} from './SceneEditorOverlaysLayer';
import {SceneTopBar} from './SceneHudBars';
import {SelectionModeRail} from './SelectionModeRail';
import {isTextKind} from './textCatalog';
import {useSceneEditorUi} from './useSceneEditorUi';
import {useSceneObjectsState} from './useSceneObjectsState';
import {useSceneViewportSession} from './useSceneViewportSession';

interface SceneViewProps {
  project: ProjectRecord;
  saveStatus: SaveStatus;
  onSaveProjectObjects: (
    projectId: string,
    objects: SceneObjectRecord[],
    selectedObjectId: string | null,
    sky?: SkySettings,
    thumbnailDataUrl?: string | null,
    folders?: SceneFolderRecord[],
    groups?: SceneGroupRecord[]
  ) => Promise<void>;
  onBack: () => void;
}

export function SceneView({project, saveStatus, onSaveProjectObjects, onBack}: SceneViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneEngineController | null>(null);
  const {editorSettings, updateEditorSettings} = useEditorSettings();
  const [deleteTarget, setDeleteTarget] = useState<DeleteConfirmTarget | null>(null);

  const state = useSceneObjectsState({
    projectId: project.id,
    initialProjectObjects: project.objects,
    initialProjectFolders: project.folders,
    initialProjectGroups: project.groups,
    initialSelectedObjectId: project.selectedObjectId,
    initialProjectSky: project.sky,
    controllerRef,
    onSaveProjectObjects,
  });

  const ui = useSceneEditorUi({
    selectedObject: state.selectedObject,
    selectedGroup: state.selectedGroup,
    selectedLocked: state.selectedLocked,
    multiSelectMode: state.multiSelectMode,
    separateSelectObjectId: state.separateSelectSession?.objectId ?? null,
    addPrimitive: state.addPrimitive,
    addLight: state.addLight,
    addText3d: state.addText3d,
    deselectObject: state.deselectObject,
    clearSubUi: state.clearSubUi,
    clearModelingSessions: state.clearAllModelingSessions,
    clearSeparateSession: state.clearSeparateSessions,
  });

  const mirrorStyle = useMemo(
    () => ({
      color: editorSettings.mirrorLineColor,
      opacity: editorSettings.mirrorLineOpacity,
      style: editorSettings.mirrorLineStyle,
      thickness: editorSettings.mirrorLineThickness,
      showPlaneTint: editorSettings.mirrorShowPlaneTint,
    }),
    [
      editorSettings.mirrorLineColor,
      editorSettings.mirrorLineOpacity,
      editorSettings.mirrorLineStyle,
      editorSettings.mirrorLineThickness,
      editorSettings.mirrorShowPlaneTint,
    ]
  );

  const session = useSceneViewportSession({
    projectId: project.id,
    mountRef,
    controllerRef,
    initialObjectsRef: state.initialObjectsRef,
    initialFoldersRef: state.initialFoldersRef,
    initialGroupsRef: state.initialGroupsRef,
    initialSelectedRef: state.initialSelectedRef,
    initialSkyRef: state.initialSkyRef,
    gridVisible: editorSettings.showGrid,
    cameraSensitivity: editorSettings.cameraSensitivity,
    scaleMode: editorSettings.scaleMode,
    cutPlaneColor: editorSettings.cutPlaneColor,
    cutPlaneOpacity: editorSettings.cutPlaneOpacity,
    mirrorStyle,
    interactionEnabled: ui.activePanel === null && !state.separatePickerOpen && deleteTarget === null,
    activeTool: ui.activeTool,
    subMode: ui.subMode,
    bevelActive: Boolean(state.bevelSession) && ui.activePanel === null,
    onSelectObject: state.handleViewportSelect,
    onTransformLive: state.previewTransformLive,
    onTransformCommit: state.commitTransform,
    onSubSelectChange: state.handleSubSelectChange,
    onSubTransformLive: state.previewSubTransformLive,
    onSubTransformCommit: state.commitSubTransform,
    onBevelDragDelta: state.adjustBevelByDelta,
    onLightPropsLive: state.previewLightProps,
    onLightPropsCommit: state.commitLightProps,
    onSkyAssetMissing: state.handleSkyAssetMissing,
    onResetSessionUi: ui.handleResetSessionUi,
  });

  useHistoryKeyboardShortcuts({
    enabled:
      session.ready &&
      !session.loadError &&
      !session.contextLost &&
      !ui.exiting &&
      deleteTarget === null &&
      ui.activePanel !== 'add' &&
      ui.activePanel !== 'add_light',
    onUndo: state.undo,
    onRedo: state.redo,
  });

  const handleBack = useCallback(async () => {
    if (ui.exiting) return;
    ui.setExiting(true);
    try {
      const thumbnail = controllerRef.current?.captureThumbnail() ?? undefined;
      await state.flushSave(thumbnail);
    } finally {
      onBack();
    }
  }, [onBack, state, ui]);

  const handleSelectTransformGroup = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>) => {
      if (state.extrudeSession) state.commitExtrude();
      if (state.bevelSession) state.commitBevel();
      if (state.mergeSession) state.cancelVertexMerge();
      ui.handleSelectTransformGroup(mode);
    },
    [state, ui]
  );

  const handleOrbit = useCallback((dx: number, dy: number) => {
    controllerRef.current?.orbitByDelta(dx, dy);
  }, []);

  const handleAlignAxis = useCallback((axis: AxisDirection) => {
    controllerRef.current?.alignToAxis(axis);
  }, []);

  const handleExportModel = useCallback(
    async (format: ModelExportFormat) => {
      return (await controllerRef.current?.exportSceneModel(format, project.name)) ?? null;
    },
    [project.name]
  );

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
    <div
      className="fixed inset-0 w-full h-[100dvh] bg-[#1D2026] overflow-hidden overscroll-none select-none animate-forma-fade"
      tabIndex={-1}
    >
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full touch-none"
        aria-label={`Escena 3D de ${project.name}`}
      />

      {session.ready && (
        <>
          <SceneTopBar
            projectName={project.name}
            saveStatus={saveStatus}
            exiting={ui.exiting}
            objectCount={state.objects.length}
            selectedObject={state.selectedObject}
            selectedGroup={state.selectedGroup}
            sceneListOpen={ui.activePanel === 'scene'}
            camQuat={session.camQuat}
            onBack={() => void handleBack()}
            onOpenSceneList={() => ui.togglePanel('scene')}
            onOrbit={handleOrbit}
            onAlignAxis={handleAlignAxis}
          />

          <SelectionModeRail
            visible={
              Boolean(
                state.selectedObject &&
                  state.selectedObject.visible !== false &&
                  !state.selectedLocked &&
                  !state.multiSelectMode &&
                  !isLightKind(state.selectedObject.kind) &&
                  !isDelkaKind(state.selectedObject.kind) &&
                  !isTextKind(state.selectedObject.kind)
              ) &&
              ui.activePanel === null &&
              !ui.materialDockOpen &&
              !state.cutSession &&
              !state.mirrorSession &&
              !state.separateSelectSession
            }
            subMode={ui.subMode}
            onSelectSubMode={ui.handleSelectSubMode}
          />

          <HistoryNoticeToast message={state.historyNotice} />
        </>
      )}

      <SceneEditorOverlaysLayer
        projectName={project.name}
        saveStatus={saveStatus}
        editorSettings={editorSettings}
        state={state}
        ui={ui}
        session={session}
        deleteTarget={deleteTarget}
        selectedGroupChildCount={selectedGroupChildCount}
        openedGroup={openedGroup}
        onCloseDeleteModal={() => setDeleteTarget(null)}
        onRequestDeleteNode={requestDeleteNode}
        onSelectTransformGroup={handleSelectTransformGroup}
        onExportModel={handleExportModel}
        onChangeSettings={updateEditorSettings}
        onBackFromError={onBack}
        onBackFromContextLost={() => void handleBack()}
      />
    </div>
  );
}
