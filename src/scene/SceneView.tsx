import {useCallback, useRef} from 'react';
import {useEditorSettings} from '../storage/useEditorSettings';
import {ProjectRecord, SaveStatus, SceneObjectRecord, SkySettings, TransformToolMode} from '../types/forma';
import {AxisDirection} from './cameraController';
import {HistoryNoticeToast, useHistoryKeyboardShortcuts} from './HistoryControls';
import {isLightKind} from './lightCatalog';
import {ModelExportFormat} from './modelExporter';
import {SceneEngineController} from './SceneEngine';
import {SceneBottomHud, SceneTopBar} from './SceneHudBars';
import {SceneOverlays} from './SceneOverlays';
import {SelectionModeRail} from './SelectionModeRail';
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
    sky?: SkySettings
  ) => Promise<void>;
  onBack: () => void;
}

export function SceneView({project, saveStatus, onSaveProjectObjects, onBack}: SceneViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneEngineController | null>(null);
  const {editorSettings, updateEditorSettings} = useEditorSettings();

  const state = useSceneObjectsState({
    projectId: project.id,
    initialProjectObjects: project.objects,
    initialSelectedObjectId: project.selectedObjectId,
    initialProjectSky: project.sky,
    controllerRef,
    onSaveProjectObjects,
  });

  const ui = useSceneEditorUi({
    selectedObject: state.selectedObject,
    addPrimitive: state.addPrimitive,
    addLight: state.addLight,
    deselectObject: state.deselectObject,
    clearSubUi: state.clearSubUi,
    clearModelingSessions: state.clearAllModelingSessions,
  });

  const session = useSceneViewportSession({
    projectId: project.id,
    mountRef,
    controllerRef,
    initialObjectsRef: state.initialObjectsRef,
    initialSelectedRef: state.initialSelectedRef,
    initialSkyRef: state.initialSkyRef,
    gridVisible: editorSettings.showGrid,
    cameraSensitivity: editorSettings.cameraSensitivity,
    scaleMode: editorSettings.scaleMode,
    interactionEnabled: ui.activePanel === null,
    activeTool: ui.activeTool,
    subMode: ui.subMode,
    onSelectObject: state.handleViewportSelect,
    onTransformLive: state.previewTransformLive,
    onTransformCommit: state.commitTransform,
    onSubSelectChange: state.handleSubSelectChange,
    onSubTransformLive: state.previewSubTransformLive,
    onSubTransformCommit: state.commitSubTransform,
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
      ui.activePanel !== 'add' &&
      ui.activePanel !== 'add_light',
    onUndo: state.undo,
    onRedo: state.redo,
  });

  const handleBack = useCallback(async () => {
    if (ui.exiting) return;
    ui.setExiting(true);
    try {
      await state.flushSave();
    } finally {
      onBack();
    }
  }, [onBack, state, ui]);

  const handleSelectTransformGroup = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>) => {
      if (state.extrudeSession) state.commitExtrude();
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
                  !isLightKind(state.selectedObject.kind)
              ) &&
              ui.activePanel === null &&
              !ui.materialDockOpen &&
              !state.cutSession
            }
            subMode={ui.subMode}
            onSelectSubMode={ui.handleSelectSubMode}
          />

          <HistoryNoticeToast message={state.historyNotice} />

          <SceneBottomHud
            selectedObject={state.selectedObject}
            activePanel={ui.activePanel}
            activeTool={ui.activeTool}
            subMode={ui.subMode}
            materialDockOpen={ui.materialDockOpen}
            subTarget={state.subTarget}
            subValues={state.subValues}
            numericStripOpen={ui.numericStripOpen}
            canUndo={state.canUndo}
            canRedo={state.canRedo}
            historyStepsCount={Math.max(0, state.historyEntries.length - 1)}
            skyPreset={state.sky.preset}
            extrudeSession={state.extrudeSession}
            mergeSession={state.mergeSession}
            cutSession={state.cutSession}
            modelingNotice={state.modelingNotice}
            onUndo={state.undo}
            onRedo={state.redo}
            onOpenHistory={() => ui.togglePanel('history')}
            onOpenAdd={() => ui.togglePanel('add')}
            onOpenSky={() => ui.togglePanel('sky')}
            onOpenAddLight={() => ui.togglePanel('add_light')}
            onOpenExport={() => ui.togglePanel('export')}
            onOpenSettings={() => ui.togglePanel('settings')}
            onDeselect={ui.handleDeselect}
            onSelectSubMode={ui.handleSelectSubMode}
            onSelectTransformGroup={handleSelectTransformGroup}
            onStartExtrude={() => state.startExtrude(state.subTarget)}
            onChangeExtrudeDistance={state.updateExtrudeDistance}
            onCommitExtrude={state.commitExtrude}
            onCancelExtrude={state.cancelExtrude}
            onStartMerge={() => state.startVertexMerge(state.subTarget)}
            onChangeMergeMode={state.setMergeMode}
            onMergeNearest={state.mergeWithNearestVertex}
            onCancelMerge={state.cancelVertexMerge}
            onStartCut={state.startCutMode}
            onSetCutTool={state.setCutPlaneTool}
            onApplyCut={state.applyCutPlane}
            onCancelCut={state.cancelCutMode}
            onOpenMaterial={ui.handleEnterMaterialMode}
            onExitMaterial={ui.handleExitMaterialMode}
            onOpenMaterialPresets={() => ui.togglePanel('material_presets')}
            onOpenMaterialColor={() => ui.togglePanel('material')}
            onOpenMaterialTexture={() => ui.togglePanel('material_texture')}
            onOpenLightIntensity={() => ui.togglePanel('light_intensity')}
            onOpenLightTemp={() => ui.togglePanel('light_temp')}
            onOpenLightShadows={() => ui.togglePanel('light_shadows')}
            onOpenSceneList={() => ui.setActivePanel('scene')}
            onPreviewTransform={state.previewNumericTransform}
            onCommitNumericTransform={state.commitNumericTransform}
            onResetTransformGroup={state.resetTransformGroup}
            onPreviewSubTransform={state.previewNumericSubTransform}
            onCommitNumericSubTransform={state.commitNumericSubTransform}
            onResetSubGroup={state.resetSubTransformGroup}
          />
        </>
      )}

      <SceneOverlays
        projectName={project.name}
        activePanel={ui.activePanel}
        objects={state.objects}
        selectedObjectId={state.selectedObjectId}
        selectedObject={state.selectedObject}
        editorSettings={editorSettings}
        saveStatus={saveStatus}
        graphicsInfo={session.graphicsInfo}
        historyEntries={state.historyEntries}
        historyCursor={state.historyCursor}
        ready={session.ready}
        progress={session.progress}
        statusText={session.statusText}
        loadError={session.loadError}
        contextLost={session.contextLost}
        onClosePanel={() => ui.setActivePanel(null)}
        onSelectPrimitive={ui.handleSelectPrimitive}
        onSelectLight={ui.handleSelectLight}
        onSelectFromList={state.selectFromSceneList}
        onRenameObject={state.renameObject}
        onToggleVisibility={state.toggleVisibility}
        onPreviewColor={state.previewColor}
        onCommitColor={state.commitColor}
        onPreviewColorTemp={state.previewColorTemp}
        onCommitColorTemp={state.commitColorTemp}
        onPreviewLightProps={state.previewLightProps}
        onCommitLightProps={state.commitLightProps}
        textureBusy={state.textureBusy}
        textureError={state.textureError}
        onToggleMaterialPreset={state.setObjectMaterialPreset}
        onImportTexture={(id, file) => void state.importObjectTexture(id, file)}
        onClearTexture={(id) => void state.clearObjectTexture(id)}
        onClearTextureError={state.clearTextureError}
        onExportModel={handleExportModel}
        sky={state.sky}
        skyBusy={state.skyBusy}
        skyError={state.skyError}
        onSelectSkyPreset={state.selectSkyPreset}
        onPreviewSky={state.previewSky}
        onCommitSky={state.commitSky}
        onImportCustomSky={state.importCustomSky}
        onClearSkyError={state.clearSkyError}
        onChangeSettings={updateEditorSettings}
        onSaveNow={() => void state.flushSave()}
        onJumpToHistory={state.jumpToHistory}
        onBackFromError={onBack}
        onBackFromContextLost={() => void handleBack()}
      />
    </div>
  );
}
