import {AnimationWorkspaceHud} from '../animation/AnimationWorkspaceHud';
import {useAnimationTransformBridge} from '../animation/useAnimationTransformBridge';
import {useSceneAnimationState} from '../animation/useSceneAnimationState';
import {useObjectBonesState} from '../bones/useObjectBonesState';
import {EditorSettings, SaveStatus, SceneGroupRecord, TransformToolMode} from '../types/forma';
import {normalizeMirrorAxes} from './mirrorCatalog';
import {ModelExportFormat, ModelExportResult} from './modelExporter';
import {isCameraKind} from './sceneCameraCatalog';
import {DeleteConfirmTarget} from './SceneDeleteConfirmModal';
import {SceneBottomHud} from './SceneHudBars';
import {SceneOverlays} from './SceneOverlays';
import {useSceneEditorUi} from './useSceneEditorUi';
import {useSceneObjectsState} from './useSceneObjectsState';
import {useSceneViewportSession} from './useSceneViewportSession';

interface SceneEditorOverlaysLayerProps {
  projectName: string;
  saveStatus: SaveStatus;
  editorSettings: EditorSettings;
  state: ReturnType<typeof useSceneObjectsState>;
  ui: ReturnType<typeof useSceneEditorUi>;
  session: ReturnType<typeof useSceneViewportSession>;
  anim: ReturnType<typeof useSceneAnimationState>;
  animTransform: ReturnType<typeof useAnimationTransformBridge>;
  bones: ReturnType<typeof useObjectBonesState>;
  deleteTarget: DeleteConfirmTarget | null;
  selectedGroupChildCount: number;
  openedGroup: SceneGroupRecord | null;
  cameraPreviewActive: boolean;
  onToggleCameraPreview: () => void;
  onCloseDeleteModal: () => void;
  onRequestDeleteNode: (type: 'object' | 'folder' | 'group', id: string) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onExportModel: (format: ModelExportFormat) => Promise<ModelExportResult | null>;
  onChangeSettings: (next: EditorSettings) => void;
  onBackFromError: () => void;
  onBackFromContextLost: () => void;
}

export function SceneEditorOverlaysLayer({
  projectName, saveStatus, editorSettings, state, ui, session, anim, animTransform, bones,
  deleteTarget, selectedGroupChildCount, openedGroup, cameraPreviewActive,
  onToggleCameraPreview, onCloseDeleteModal, onRequestDeleteNode, onSelectTransformGroup,
  onExportModel, onChangeSettings, onBackFromError, onBackFromContextLost,
}: SceneEditorOverlaysLayerProps) {
  return (
    <>
      {session.ready && anim.editorMode === 'animation' && (
        <AnimationWorkspaceHud
          anim={anim}
          bones={bones}
          selectedObject={state.selectedObject}
          selectedGroup={state.selectedGroup}
          selectedLocked={state.selectedLocked}
          liveAnimPose={animTransform.liveAnimPose}
          activePanel={ui.activePanel}
          activeTool={ui.activeTool}
          numericStripOpen={ui.numericStripOpen}
          canUndo={state.canUndo}
          canRedo={state.canRedo}
          onUndo={state.undo}
          onRedo={state.redo}
          onSelectTransformGroup={onSelectTransformGroup}
          onOpenSceneList={() => ui.togglePanel('scene')}
          onPreviewAnimTransform={animTransform.previewAnimNumericTransform}
          onCommitAnimNumericTransform={animTransform.commitAnimNumericTransform}
          onResetAnimTransformGroup={animTransform.resetAnimTransformGroup}
        />
      )}

      {session.ready && anim.editorMode === 'modeling' && (
        <SceneBottomHud
          selectedObject={state.selectedObject}
          selectedGroup={state.selectedGroup}
          selectedGroupChildCount={selectedGroupChildCount}
          selectedLocked={state.selectedLocked}
          multiSelectMode={state.multiSelectMode}
          multiSelectedCount={state.multiSelectedIds.length}
          openedGroup={openedGroup}
          activePanel={ui.activePanel}
          activeTool={ui.activeTool}
          subMode={ui.subMode}
          materialDockOpen={ui.materialDockOpen}
          segmentsStripOpen={ui.segmentsStripOpen}
          subTarget={state.subTarget}
          subValues={state.subValues}
          numericStripOpen={ui.numericStripOpen}
          canUndo={state.canUndo}
          canRedo={state.canRedo}
          historyStepsCount={Math.max(0, state.historyEntries.length - 1)}
          skyPreset={state.sky.preset}
          cameraPreviewActive={cameraPreviewActive}
          extrudeSession={state.extrudeSession}
          mergeSession={state.mergeSession}
          bevelSession={state.bevelSession}
          cutSession={state.cutSession}
          mirror={{
            session: state.mirrorSession,
            activeAxes: state.selectedObject?.mirrorEnabled ? (normalizeMirrorAxes(state.selectedObject.mirrorAxes) ?? []) : [],
            onStart: () => { ui.resetTool(); state.startMirrorPlacement(); },
            onEnterFreePlane: () => { ui.resetTool(); state.enterFreeMirrorPlane(); },
            onToggleAxis: (axis) => { ui.resetTool(); state.toggleMirrorAxis(axis); },
            onSetTool: state.setMirrorLineTool,
            onAccept: () => { ui.resetTool(); state.acceptMirrorPlacement(); },
            onCancel: () => { ui.resetTool(); state.cancelMirrorPlacement(); },
            onDisable: (id) => { ui.resetTool(); state.disableMirror(id); },
          }}
          bones={{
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
          }}
          separateSelectSession={state.separateSelectSession}
          modelingNotice={state.modelingNotice}
          onUndo={state.undo}
          onRedo={state.redo}
          onOpenHistory={() => ui.togglePanel('history')}
          onOpenAdd={() => ui.togglePanel('add')}
          onOpenMedios={() => ui.togglePanel('medios')}
          onAddText3d={ui.handleAddText3d}
          onAddCamera={ui.handleAddCamera}
          onToggleCameraPreview={onToggleCameraPreview}
          onEnterMultiSelect={state.enterMultiSelectMode}
          onCreateGroupFromMulti={() => state.createGroup(state.multiSelectedIds)}
          onCreateModelFromMulti={() => state.createModelFromSelected(state.multiSelectedIds)}
          onJoinMulti={() => state.joinSelectedObjects(state.multiSelectedIds)}
          onUnifyMulti={() => state.unifySelectedObjects(state.multiSelectedIds)}
          onSeparateMulti={() => state.requestSeparateSelected(state.multiSelectedIds)}
          onCommitSeparateSelection={state.commitSeparateSelection}
          onCancelSeparateSelection={state.cancelSeparateSelection}
          onCancelMultiSelect={() => {
            state.clearSeparateSessions();
            state.exitMultiSelectMode();
          }}
          onCloseOpenedGroup={state.closeOpenedGroup}
          onOpenSky={() => ui.togglePanel('sky')}
          onOpenAddLight={() => ui.togglePanel('add_light')}
          onOpenExport={() => ui.togglePanel('export')}
          onOpenSettings={() => ui.togglePanel('settings')}
          onDeselect={ui.handleDeselect}
          onUnlockNode={(type, id) => state.toggleNodeLock(type, id)}
          onDuplicateNode={(type, id) => state.duplicateNode(type, id)}
          onRequestDeleteNode={onRequestDeleteNode}
          onOpenGroup={(id) => state.openGroupForEdit(id)}
          onSelectSubMode={ui.handleSelectSubMode}
          onSelectTransformGroup={onSelectTransformGroup}
          onStartExtrude={() => state.startExtrude(state.subTarget)}
          onChangeExtrudeDistance={state.updateExtrudeDistance}
          onCommitExtrude={state.commitExtrude}
          onCancelExtrude={state.cancelExtrude}
          onStartMerge={() => state.startVertexMerge(state.subTarget)}
          onChangeMergeMode={state.setMergeMode}
          onMergeNearest={state.mergeWithNearestVertex}
          onCancelMerge={state.cancelVertexMerge}
          onStartBevel={() => state.startBevel(state.subTarget)}
          onChangeBevel={state.updateBevel}
          onCommitBevel={state.commitBevel}
          onCancelBevel={state.cancelBevel}
          onSubdivide={() => ui.togglePanel('subdivide')}
          onToggleSegments={ui.toggleSegmentsStrip}
          onPreviewSegments={state.previewObjectSegments}
          onCommitSegments={state.commitObjectSegments}
          onCloseSegments={() => ui.setSegmentsStripOpen(false)}
          onStartCut={() => { ui.resetTool(); state.startCutMode(); }}
          onSetCutTool={state.setCutPlaneTool}
          onApplyCut={() => { ui.resetTool(); state.applyCutPlane(); }}
          onApplyCutByAxis={(axis) => { ui.resetTool(); state.applyCutByAxis(axis); }}
          onCancelCut={() => { ui.resetTool(); state.cancelCutMode(); }}
          onOpenMaterial={ui.handleEnterMaterialMode}
          onExitMaterial={ui.handleExitMaterialMode}
          onOpenMaterialPresets={() => ui.togglePanel('material_presets')}
          onOpenMaterialColor={() => ui.togglePanel('material')}
          onOpenMaterialTexture={() => ui.togglePanel('material_texture')}
          onOpenMaterialSurface={() => ui.togglePanel('material_surface')}
          onOpenLightIntensity={() => ui.togglePanel('light_intensity')}
          onOpenLightTemp={() => ui.togglePanel('light_temp')}
          onOpenLightShadows={() => ui.togglePanel('light_shadows')}
          onOpenDelkaFilters={() => ui.togglePanel('delka_filters')}
          onToggleDelkaPlaying={state.toggleDelkaPlaying}
          onToggleDelkaMuted={state.toggleDelkaMuted}
          onOpenTextPanel={(panel) => ui.togglePanel(panel)}
          onOpenSceneList={() => ui.setActivePanel('scene')}
          onPreviewTransform={state.previewNumericTransform}
          onCommitNumericTransform={state.commitNumericTransform}
          onResetTransformGroup={state.resetTransformGroup}
          onPreviewSubTransform={state.previewNumericSubTransform}
          onCommitNumericSubTransform={state.commitNumericSubTransform}
          onResetSubGroup={state.resetSubTransformGroup}
        />
      )}

      <SceneOverlays
        projectName={projectName}
        activePanel={ui.activePanel}
        objects={state.objects}
        folders={state.folders}
        groups={state.groups}
        selectedObjectId={state.selectedObjectId}
        selectedObject={state.selectedObject}
        openedGroupId={state.openedGroupId}
        multiSelectMode={state.multiSelectMode}
        multiSelectedIds={state.multiSelectedIds}
        deleteTarget={deleteTarget}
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
        onCloseDeleteModal={onCloseDeleteModal}
        onConfirmDeleteNode={state.deleteNode}
        onSelectPrimitive={ui.handleSelectPrimitive}
        onSelectLight={ui.handleSelectLight}
        delkaBusy={state.delkaBusy}
        delkaError={state.delkaError}
        onImportDelkaPhoto={state.importDelkaPhoto}
        onImportDelkaVideo={state.importDelkaVideo}
        onSelectDelkaFilter={(id, filter) =>
          isCameraKind(state.selectedObject?.kind)
            ? state.setCameraFilter(id, filter)
            : state.setDelkaFilter(id, filter)
        }
        onClearDelkaError={state.clearDelkaError}
        onSelectFromList={state.selectFromSceneList}
        onOpenGroup={(id) => state.openGroupForEdit(id)}
        onCreateFolder={state.createFolder}
        onRenameNode={state.renameNode}
        onDuplicateNode={state.duplicateNode}
        onRequestDeleteNode={onRequestDeleteNode}
        onMoveNode={state.moveNode}
        onToggleVisibility={state.toggleNodeVisibility}
        onToggleLock={state.toggleNodeLock}
        onToggleCollapsed={state.toggleNodeCollapsed}
        onEnterMultiSelect={state.enterMultiSelectMode}
        onExitMultiSelect={state.exitMultiSelectMode}
        onToggleMultiSelectId={state.toggleMultiSelectId}
        onCreateGroupFromSelection={() => state.createGroup(state.multiSelectedIds)}
        onCreateModelFromSelection={() => state.createModelFromSelected(state.multiSelectedIds)}
        onApplySubdivide={state.subdivideSelectedObject}
        separatePickerOpen={state.separatePickerOpen}
        separateTargetObject={state.separateTargetObject}
        onCloseSeparatePicker={() => state.setSeparatePickerOpen(false)}
        onSelectSeparateMode={state.executeSeparateMode}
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
        onPreviewSurfaceProps={state.previewSurfaceProps}
        onCommitSurfaceProps={state.commitSurfaceProps}
        onPreviewTextProps={state.previewTextProps}
        onCommitTextProps={state.commitTextProps}
        onExportModel={onExportModel}
        sky={state.sky}
        skyBusy={state.skyBusy}
        skyError={state.skyError}
        onSelectSkyPreset={state.selectSkyPreset}
        onPreviewSky={state.previewSky}
        onCommitSky={state.commitSky}
        onImportCustomSky={state.importCustomSky}
        onClearSkyError={state.clearSkyError}
        onChangeSettings={onChangeSettings}
        onSaveNow={() => void state.flushSave()}
        onJumpToHistory={state.jumpToHistory}
        onBackFromError={onBackFromError}
        onBackFromContextLost={() => void onBackFromContextLost()}
      />
    </>
  );
}
