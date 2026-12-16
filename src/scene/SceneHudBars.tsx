import {Boxes, Lock} from 'lucide-react';
import {BoneDockControls} from '../bones/BoneModelingDockItems';
import {BoneModelingStrip} from '../bones/BoneModelingStrip';
import {
  MirrorAxis, SceneGroupRecord, SceneObjectRecord, SelectionSubMode, SkyPresetKind, SubElementTarget, TransformToolMode,
} from '../types/forma';
import {BottomContextualBar, ContextualPanelId} from './BottomContextualBar';
import {HistoryControls} from './HistoryControls';
import {InlineTransformStrip, TransformStripTarget} from './InlineTransformStrip';
import {VertexMergePositionMode} from './meshVertexMerge';
import {MirrorDockControls} from './MirrorDockItems';
import {ModelingActionStrip} from './ModelingActionStrip';
import {isSegmentablePrimitiveKind} from './primitiveSegments';
import {SegmentsStripControl} from './SegmentsStripControl';
import {SeparateSelectionStrip} from './SeparateSelectionStrip';
import {SeparateSelectSession} from './useSceneCombineActions';
import {BevelSession, CutModeSession, ExtrudeSession, VertexMergeSession} from './useSceneModelingActions';
import {SubStripValues} from './useSubElementState';

export {SceneTopBar} from './SceneTopBar';

export function SceneBottomHud(props: {
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedGroupChildCount: number;
  selectedLocked: boolean;
  multiSelectMode: boolean;
  multiSelectedCount: number;
  openedGroup: SceneGroupRecord | null;
  activePanel: ContextualPanelId;
  activeTool: TransformToolMode;
  subMode: SelectionSubMode;
  materialDockOpen: boolean;
  segmentsStripOpen: boolean;
  subTarget: SubElementTarget | null;
  subValues: SubStripValues | null;
  numericStripOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  historyStepsCount: number;
  skyPreset: SkyPresetKind;
  cameraPreviewActive: boolean;
  extrudeSession: ExtrudeSession | null;
  mergeSession: VertexMergeSession | null;
  bevelSession: BevelSession | null;
  cutSession: CutModeSession | null;
  mirror: MirrorDockControls;
  bones: BoneDockControls;
  separateSelectSession: SeparateSelectSession | null;
  modelingNotice: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
  onOpenAdd: () => void;
  onOpenMedios: () => void;
  onAddText3d: () => void;
  onAddCamera: () => void;
  onToggleCameraPreview: () => void;
  onEnterMultiSelect: () => void;
  onCreateGroupFromMulti: () => void;
  onCreateModelFromMulti: () => void;
  onJoinMulti: () => void;
  onUnifyMulti: () => void;
  onSeparateMulti: () => void;
  onCommitSeparateSelection: () => void;
  onCancelSeparateSelection: () => void;
  onCancelMultiSelect: () => void;
  onCloseOpenedGroup: () => void;
  onOpenSky: () => void;
  onOpenAddLight: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onDeselect: () => void;
  onUnlockNode: (type: 'object' | 'group', id: string) => void;
  onDuplicateNode: (type: 'object' | 'group', id: string) => void;
  onRequestDeleteNode: (type: 'object' | 'group', id: string) => void;
  onOpenGroup: (groupId: string) => void;
  onSelectSubMode: (mode: SelectionSubMode) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onStartExtrude: () => void;
  onChangeExtrudeDistance: (distance: number) => void;
  onCommitExtrude: () => void;
  onCancelExtrude: () => void;
  onStartMerge: () => void;
  onChangeMergeMode: (mode: VertexMergePositionMode) => void;
  onMergeNearest: () => void;
  onCancelMerge: () => void;
  onStartBevel: () => void;
  onChangeBevel: (amount: number, segments?: number) => void;
  onCommitBevel: () => void;
  onCancelBevel: () => void;
  onSubdivide: () => void;
  onToggleSegments: () => void;
  onPreviewSegments: (objectId: string, segments: number) => void;
  onCommitSegments: (objectId: string, segments: number) => void;
  onCloseSegments: () => void;
  onStartCut: () => void;
  onSetCutTool: (tool: 'move' | 'rotate') => void;
  onApplyCut: () => void;
  onApplyCutByAxis: (axis: MirrorAxis) => void;
  onCancelCut: () => void;
  onOpenMaterial: () => void;
  onExitMaterial: () => void;
  onOpenMaterialPresets: () => void;
  onOpenMaterialColor: () => void;
  onOpenMaterialTexture: () => void;
  onOpenMaterialSurface: () => void;
  onOpenLightIntensity: () => void;
  onOpenLightTemp: () => void;
  onOpenLightShadows: () => void;
  onOpenDelkaFilters: () => void;
  onToggleDelkaPlaying: (objectId: string) => void;
  onToggleDelkaMuted: (objectId: string) => void;
  onOpenTextPanel: (panel: 'text_edit' | 'text_size' | 'text_angle') => void;
  onOpenSceneList: () => void;
  onPreviewTransform: (id: string, pos: [number, number, number], rot: [number, number, number], scale: [number, number, number]) => void;
  onCommitNumericTransform: (id: string, mode: 'move' | 'rotate' | 'scale', nextValues: [number, number, number]) => void;
  onResetTransformGroup: (id: string, mode: 'move' | 'rotate' | 'scale') => void;
  onPreviewSubTransform: (mode: 'move' | 'rotate' | 'scale', values: [number, number, number]) => void;
  onCommitNumericSubTransform: (mode: 'move' | 'rotate' | 'scale', values: [number, number, number]) => void;
  onResetSubGroup: (mode: 'move' | 'rotate' | 'scale') => void;
}) {
  const {
    selectedObject, selectedGroup, selectedGroupChildCount, selectedLocked,
    multiSelectMode, multiSelectedCount, openedGroup, activePanel, activeTool, subMode,
    materialDockOpen, segmentsStripOpen, subTarget, subValues, numericStripOpen, canUndo, canRedo, historyStepsCount,
    skyPreset, cameraPreviewActive, extrudeSession, mergeSession, bevelSession, cutSession, mirror, bones, separateSelectSession, modelingNotice,
  } = props;

  const transformTarget: TransformStripTarget | null = selectedObject ?? selectedGroup;
  const targetVisible = selectedObject ? selectedObject.visible !== false : selectedGroup ? selectedGroup.visible !== false : false;
  const stripMode = activeTool === 'select' ? null : activeTool;

  const canShowStrip =
    Boolean(transformTarget && targetVisible) &&
    !selectedLocked && !multiSelectMode && !separateSelectSession && stripMode !== null && numericStripOpen &&
    activePanel === null && !bones.open && !extrudeSession && !mergeSession && !bevelSession && !cutSession && !mirror.session &&
    (subMode === 'object' || (subTarget !== null && subValues !== null));

  const canShowBoneStrip =
    Boolean(selectedObject && targetVisible && bones.open && bones.eligible) &&
    !selectedLocked && !multiSelectMode && !separateSelectSession && activePanel === null && subMode === 'object';

  const canShowSegmentsStrip =
    Boolean(selectedObject && targetVisible && isSegmentablePrimitiveKind(selectedObject.kind)) &&
    !selectedLocked && !multiSelectMode && !separateSelectSession && segmentsStripOpen &&
    activePanel === null && subMode === 'object' && !materialDockOpen && !bones.open &&
    !extrudeSession && !mergeSession && !bevelSession && !cutSession && !mirror.session;

  const subHint =
    selectedObject && targetVisible && !selectedLocked && !separateSelectSession && subMode !== 'object' &&
    !subTarget && !extrudeSession && !mergeSession && !bevelSession && !cutSession && !mirror.session && activePanel === null
      ? subMode === 'face' ? `Toca una cara de ${selectedObject.name}`
        : subMode === 'edge' ? `Toca una arista de ${selectedObject.name}`
          : `Toca un vértice de ${selectedObject.name}`
      : null;

  const activeMirrorName =
    selectedObject && targetVisible && !selectedLocked && !multiSelectMode && !separateSelectSession &&
    activePanel === null && !materialDockOpen && selectedObject.mirrorEnabled
      ? selectedObject.name
      : null;

  return (
    <div
      className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none flex flex-col gap-1.5"
      style={{
        paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 6px) + 0.65rem)',
        paddingLeft: 'calc(max(env(safe-area-inset-left, 0px), 6px) + 0.65rem)',
        paddingRight: 'calc(max(env(safe-area-inset-right, 0px), 6px) + 0.65rem)',
      }}
    >
      {canShowStrip && stripMode && transformTarget && (
        <div className="w-full flex justify-center">
          <InlineTransformStrip
            mode={stripMode} subMode={subMode} subTarget={subTarget} subValues={subValues}
            selectedObject={transformTarget}
            onPreviewTransform={props.onPreviewTransform} onCommitNumericTransform={props.onCommitNumericTransform}
            onResetGroup={props.onResetTransformGroup} onPreviewSubTransform={props.onPreviewSubTransform}
            onCommitNumericSubTransform={props.onCommitNumericSubTransform} onResetSubGroup={props.onResetSubGroup}
            onOpenSceneList={props.onOpenSceneList}
          />
        </div>
      )}

      {canShowBoneStrip && selectedObject && (
        <div className="w-full flex justify-center">
          <BoneModelingStrip objectName={selectedObject.name} bones={bones} />
        </div>
      )}

      {canShowSegmentsStrip && selectedObject && (
        <div className="w-full flex justify-center">
          <SegmentsStripControl
            selectedObject={selectedObject}
            onPreviewSegments={props.onPreviewSegments}
            onCommitSegments={props.onCommitSegments}
            onClose={props.onCloseSegments}
          />
        </div>
      )}

      {separateSelectSession && activePanel === null && (
        <SeparateSelectionStrip
          session={separateSelectSession}
          onCommit={props.onCommitSeparateSelection}
          onCancel={props.onCancelSeparateSelection}
        />
      )}

      <ModelingActionStrip
        extrudeSession={extrudeSession} mergeSession={mergeSession} bevelSession={bevelSession} cutSession={cutSession}
        mirrorSession={mirror.session} activeMirrorAxes={mirror.activeAxes} activeMirrorName={activeMirrorName}
        onApplyCutByAxis={props.onApplyCutByAxis} onToggleMirrorAxis={mirror.onToggleAxis}
        onAdjustActiveMirror={mirror.onStart}
        onDisableActiveMirror={() => selectedObject && mirror.onDisable(selectedObject.id)}
        modelingNotice={modelingNotice}
        onChangeExtrudeDistance={props.onChangeExtrudeDistance} onCommitExtrude={props.onCommitExtrude}
        onCancelExtrude={props.onCancelExtrude} onChangeBevel={props.onChangeBevel}
        onCommitBevel={props.onCommitBevel} onCancelBevel={props.onCancelBevel}
        onChangeMergeMode={props.onChangeMergeMode}
        onMergeNearest={props.onMergeNearest} onCancelMerge={props.onCancelMerge}
      />

      {openedGroup && activePanel === null && !multiSelectMode && (
        <div className="w-full flex justify-center animate-forma-fade">
          <button
            type="button" onClick={props.onCloseOpenedGroup}
            className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#141821]/88 border border-sky-400/45 text-[11px] font-semibold text-sky-200 shadow-lg inline-flex items-center gap-1.5 hover:bg-[#1B2231] forma-press cursor-pointer"
          >
            <Boxes className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>Editando piezas de «{openedGroup.name}» · Salir del grupo</span>
          </button>
        </div>
      )}

      {selectedLocked && transformTarget && activePanel === null && !multiSelectMode && (
        <div className="w-full flex justify-center animate-forma-fade">
          <div className="px-3 py-1 rounded-full bg-[#141821]/88 border border-amber-400/40 text-[11px] font-medium text-amber-200 shadow-lg inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Bloqueado · Toca Desbloquear para mover o editar</span>
          </div>
        </div>
      )}

      {!canShowStrip && !canShowSegmentsStrip && subHint && !modelingNotice && (
        <div className="w-full flex justify-center">
          <div className="px-3 py-1 rounded-full bg-[#141821]/82 border border-amber-400/35 text-[11px] font-medium text-amber-200 shadow-lg animate-forma-fade">
            {subHint}
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-1.5">
        <div className="self-start md:shrink-0">
          <HistoryControls
            canUndo={canUndo} canRedo={canRedo} historyStepsCount={historyStepsCount}
            onUndo={props.onUndo} onRedo={props.onRedo} onOpenHistory={props.onOpenHistory}
          />
        </div>

        <div className="w-full md:flex-1 flex justify-center min-w-0">
          <BottomContextualBar
            selectedObject={selectedObject} selectedGroup={selectedGroup}
            selectedGroupChildCount={selectedGroupChildCount} selectedLocked={selectedLocked}
            multiSelectMode={multiSelectMode} multiSelectedCount={multiSelectedCount}
            activePanel={activePanel} activeTool={activeTool} subMode={subMode} subTarget={subTarget}
            materialDockOpen={materialDockOpen} segmentsStripOpen={segmentsStripOpen}
            extrudeActive={Boolean(extrudeSession)}
            mergeActive={Boolean(mergeSession)} bevelActive={Boolean(bevelSession)} cutSession={cutSession} mirror={mirror} bones={bones}
            skyPreset={skyPreset} cameraPreviewActive={cameraPreviewActive}
            onOpenAdd={props.onOpenAdd} onOpenMedios={props.onOpenMedios} onAddText3d={props.onAddText3d}
            onAddCamera={props.onAddCamera} onToggleCameraPreview={props.onToggleCameraPreview}
            onEnterMultiSelect={props.onEnterMultiSelect} onCreateGroupFromMulti={props.onCreateGroupFromMulti}
            onCreateModelFromMulti={props.onCreateModelFromMulti}
            onJoinMulti={props.onJoinMulti} onUnifyMulti={props.onUnifyMulti} onSeparateMulti={props.onSeparateMulti}
            onCancelMultiSelect={props.onCancelMultiSelect} onOpenSky={props.onOpenSky}
            onOpenAddLight={props.onOpenAddLight} onOpenExport={props.onOpenExport} onOpenSettings={props.onOpenSettings}
            onDeselect={props.onDeselect} onUnlockNode={props.onUnlockNode} onDuplicateNode={props.onDuplicateNode}
            onRequestDeleteNode={props.onRequestDeleteNode} onOpenGroup={props.onOpenGroup}
            onSelectSubMode={props.onSelectSubMode} onSelectTransformGroup={props.onSelectTransformGroup}
            onStartExtrude={props.onStartExtrude} onStartMerge={props.onStartMerge} onStartBevel={props.onStartBevel} onSubdivide={props.onSubdivide}
            onToggleSegments={props.onToggleSegments}
            onStartCut={props.onStartCut} onSetCutTool={props.onSetCutTool} onApplyCut={props.onApplyCut}
            onCancelCut={props.onCancelCut} onOpenMaterial={props.onOpenMaterial} onExitMaterial={props.onExitMaterial}
            onOpenMaterialPresets={props.onOpenMaterialPresets} onOpenMaterialColor={props.onOpenMaterialColor}
            onOpenMaterialTexture={props.onOpenMaterialTexture} onOpenMaterialSurface={props.onOpenMaterialSurface}
            onOpenLightIntensity={props.onOpenLightIntensity} onOpenLightTemp={props.onOpenLightTemp}
            onOpenLightShadows={props.onOpenLightShadows} onOpenDelkaFilters={props.onOpenDelkaFilters}
            onToggleDelkaPlaying={props.onToggleDelkaPlaying} onToggleDelkaMuted={props.onToggleDelkaMuted}
            onOpenTextPanel={props.onOpenTextPanel} onOpenSceneList={props.onOpenSceneList}
          />
        </div>

        <div className="hidden lg:block w-[160px] shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}
