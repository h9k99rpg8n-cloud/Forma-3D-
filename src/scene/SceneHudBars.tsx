import {Boxes, Lock} from 'lucide-react';
import {
  SceneGroupRecord,
  SceneObjectRecord,
  SelectionSubMode,
  SkyPresetKind,
  SubElementTarget,
  TransformToolMode,
} from '../types/forma';
import {BottomContextualBar, ContextualPanelId} from './BottomContextualBar';
import {HistoryControls} from './HistoryControls';
import {InlineTransformStrip, TransformStripTarget} from './InlineTransformStrip';
import {VertexMergePositionMode} from './meshVertexMerge';
import {ModelingActionStrip} from './ModelingActionStrip';
import {CutModeSession, ExtrudeSession, VertexMergeSession} from './useSceneModelingActions';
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
  subTarget: SubElementTarget | null;
  subValues: SubStripValues | null;
  numericStripOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  historyStepsCount: number;
  skyPreset: SkyPresetKind;
  extrudeSession: ExtrudeSession | null;
  mergeSession: VertexMergeSession | null;
  cutSession: CutModeSession | null;
  modelingNotice: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
  onOpenAdd: () => void;
  onOpenMedios: () => void;
  onEnterMultiSelect: () => void;
  onCreateGroupFromMulti: () => void;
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
  onSubdivide: () => void;
  onStartCut: () => void;
  onSetCutTool: (tool: 'move' | 'rotate') => void;
  onApplyCut: () => void;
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
    multiSelectMode, multiSelectedCount, openedGroup,
    activePanel, activeTool, subMode, materialDockOpen,
    subTarget, subValues, numericStripOpen, canUndo, canRedo, historyStepsCount,
    skyPreset, extrudeSession, mergeSession, cutSession, modelingNotice,
    onUndo, onRedo, onOpenHistory, onOpenAdd, onOpenMedios,
    onEnterMultiSelect, onCreateGroupFromMulti, onCancelMultiSelect, onCloseOpenedGroup,
    onOpenSky, onOpenAddLight, onOpenExport, onOpenSettings,
    onDeselect, onUnlockNode, onDuplicateNode, onRequestDeleteNode, onOpenGroup,
    onSelectSubMode, onSelectTransformGroup, onStartExtrude, onChangeExtrudeDistance,
    onCommitExtrude, onCancelExtrude, onStartMerge, onChangeMergeMode,
    onMergeNearest, onCancelMerge, onSubdivide, onStartCut, onSetCutTool, onApplyCut,
    onCancelCut, onOpenMaterial, onExitMaterial, onOpenMaterialPresets,
    onOpenMaterialColor, onOpenMaterialTexture, onOpenMaterialSurface, onOpenLightIntensity,
    onOpenLightTemp, onOpenLightShadows, onOpenDelkaFilters, onToggleDelkaPlaying, onToggleDelkaMuted,
    onOpenSceneList, onPreviewTransform, onCommitNumericTransform, onResetTransformGroup,
    onPreviewSubTransform, onCommitNumericSubTransform, onResetSubGroup,
  } = props;

  const transformTarget: TransformStripTarget | null = selectedObject ?? selectedGroup;
  const targetVisible = selectedObject
    ? selectedObject.visible !== false
    : selectedGroup
      ? selectedGroup.visible !== false
      : false;

  const stripMode = activeTool === 'select' ? null : activeTool;

  const canShowStrip =
    Boolean(transformTarget && targetVisible) &&
    !selectedLocked &&
    !multiSelectMode &&
    stripMode !== null &&
    numericStripOpen &&
    activePanel === null &&
    !extrudeSession &&
    !mergeSession &&
    !cutSession &&
    (subMode === 'object' || (subTarget !== null && subValues !== null));

  const subHint =
    selectedObject &&
    targetVisible &&
    !selectedLocked &&
    subMode !== 'object' &&
    !subTarget &&
    !extrudeSession &&
    !mergeSession &&
    !cutSession &&
    activePanel === null
      ? subMode === 'face'
        ? `Toca una cara de ${selectedObject.name}`
        : subMode === 'edge'
          ? `Toca una arista de ${selectedObject.name}`
          : `Toca un vértice de ${selectedObject.name}`
      : null;

  return (
    <div
      className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none flex flex-col gap-1.5"
      style={{
        paddingBottom: 'calc(0.65rem + env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'calc(0.65rem + env(safe-area-inset-left, 0px))',
        paddingRight: 'calc(0.65rem + env(safe-area-inset-right, 0px))',
      }}
    >
      {canShowStrip && stripMode && transformTarget && (
        <div className="w-full flex justify-center">
          <InlineTransformStrip
            mode={stripMode}
            subMode={subMode}
            subTarget={subTarget}
            subValues={subValues}
            selectedObject={transformTarget}
            onPreviewTransform={onPreviewTransform}
            onCommitNumericTransform={onCommitNumericTransform}
            onResetGroup={onResetTransformGroup}
            onPreviewSubTransform={onPreviewSubTransform}
            onCommitNumericSubTransform={onCommitNumericSubTransform}
            onResetSubGroup={onResetSubGroup}
            onOpenSceneList={onOpenSceneList}
          />
        </div>
      )}

      <ModelingActionStrip
        extrudeSession={extrudeSession}
        mergeSession={mergeSession}
        cutSession={cutSession}
        modelingNotice={modelingNotice}
        onChangeExtrudeDistance={onChangeExtrudeDistance}
        onCommitExtrude={onCommitExtrude}
        onCancelExtrude={onCancelExtrude}
        onChangeMergeMode={onChangeMergeMode}
        onMergeNearest={onMergeNearest}
        onCancelMerge={onCancelMerge}
      />

      {openedGroup && activePanel === null && !multiSelectMode && (
        <div className="w-full flex justify-center">
          <button
            type="button"
            onClick={onCloseOpenedGroup}
            className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#141821]/88 border border-sky-400/45 text-[11px] font-semibold text-sky-200 shadow-lg inline-flex items-center gap-1.5 hover:bg-[#1B2231] cursor-pointer"
          >
            <Boxes className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            <span>Editando piezas de «{openedGroup.name}» · Salir del grupo</span>
          </button>
        </div>
      )}

      {selectedLocked && transformTarget && activePanel === null && !multiSelectMode && (
        <div className="w-full flex justify-center">
          <div className="px-3 py-1 rounded-full bg-[#141821]/88 border border-amber-400/40 text-[11px] font-medium text-amber-200 shadow-lg inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Bloqueado · Toca Desbloquear para mover o editar</span>
          </div>
        </div>
      )}

      {!canShowStrip && subHint && !modelingNotice && (
        <div className="w-full flex justify-center">
          <div className="px-3 py-1 rounded-full bg-[#141821]/82 border border-amber-400/35 text-[11px] font-medium text-amber-200 shadow-lg animate-forma-fade">
            {subHint}
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-1.5">
        <div className="self-start md:shrink-0">
          <HistoryControls
            canUndo={canUndo}
            canRedo={canRedo}
            historyStepsCount={historyStepsCount}
            onUndo={onUndo}
            onRedo={onRedo}
            onOpenHistory={onOpenHistory}
          />
        </div>

        <div className="w-full md:flex-1 flex justify-center min-w-0">
          <BottomContextualBar
            selectedObject={selectedObject}
            selectedGroup={selectedGroup}
            selectedGroupChildCount={selectedGroupChildCount}
            selectedLocked={selectedLocked}
            multiSelectMode={multiSelectMode}
            multiSelectedCount={multiSelectedCount}
            activePanel={activePanel}
            activeTool={activeTool}
            subMode={subMode}
            subTarget={subTarget}
            materialDockOpen={materialDockOpen}
            extrudeActive={Boolean(extrudeSession)}
            mergeActive={Boolean(mergeSession)}
            cutSession={cutSession}
            skyPreset={skyPreset}
            onOpenAdd={onOpenAdd}
            onOpenMedios={onOpenMedios}
            onEnterMultiSelect={onEnterMultiSelect}
            onCreateGroupFromMulti={onCreateGroupFromMulti}
            onCancelMultiSelect={onCancelMultiSelect}
            onOpenSky={onOpenSky}
            onOpenAddLight={onOpenAddLight}
            onOpenExport={onOpenExport}
            onOpenSettings={onOpenSettings}
            onDeselect={onDeselect}
            onUnlockNode={onUnlockNode}
            onDuplicateNode={onDuplicateNode}
            onRequestDeleteNode={onRequestDeleteNode}
            onOpenGroup={onOpenGroup}
            onSelectSubMode={onSelectSubMode}
            onSelectTransformGroup={onSelectTransformGroup}
            onStartExtrude={onStartExtrude}
            onStartMerge={onStartMerge}
            onSubdivide={onSubdivide}
            onStartCut={onStartCut}
            onSetCutTool={onSetCutTool}
            onApplyCut={onApplyCut}
            onCancelCut={onCancelCut}
            onOpenMaterial={onOpenMaterial}
            onExitMaterial={onExitMaterial}
            onOpenMaterialPresets={onOpenMaterialPresets}
            onOpenMaterialColor={onOpenMaterialColor}
            onOpenMaterialTexture={onOpenMaterialTexture}
            onOpenMaterialSurface={onOpenMaterialSurface}
            onOpenLightIntensity={onOpenLightIntensity}
            onOpenLightTemp={onOpenLightTemp}
            onOpenLightShadows={onOpenLightShadows}
            onOpenDelkaFilters={onOpenDelkaFilters}
            onToggleDelkaPlaying={onToggleDelkaPlaying}
            onToggleDelkaMuted={onToggleDelkaMuted}
            onOpenSceneList={onOpenSceneList}
          />
        </div>

        <div className="hidden lg:block w-[160px] shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}
