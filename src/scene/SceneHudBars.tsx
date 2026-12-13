import {
  SceneObjectRecord,
  SelectionSubMode,
  SkyPresetKind,
  SubElementTarget,
  TransformToolMode,
} from '../types/forma';
import {BottomContextualBar, ContextualPanelId} from './BottomContextualBar';
import {HistoryControls} from './HistoryControls';
import {InlineTransformStrip} from './InlineTransformStrip';
import {VertexMergePositionMode} from './meshVertexMerge';
import {ModelingActionStrip} from './ModelingActionStrip';
import {CutModeSession, ExtrudeSession, VertexMergeSession} from './useSceneModelingActions';
import {SubStripValues} from './useSubElementState';

export {SceneTopBar} from './SceneTopBar';

export function SceneBottomHud(props: {
  selectedObject: SceneObjectRecord | null;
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
  onOpenSky: () => void;
  onOpenAddLight: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onDeselect: () => void;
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
  onStartCut: () => void;
  onSetCutTool: (tool: 'move' | 'rotate') => void;
  onApplyCut: () => void;
  onCancelCut: () => void;
  onOpenMaterial: () => void;
  onExitMaterial: () => void;
  onOpenMaterialPresets: () => void;
  onOpenMaterialColor: () => void;
  onOpenMaterialTexture: () => void;
  onOpenLightIntensity: () => void;
  onOpenLightTemp: () => void;
  onOpenLightShadows: () => void;
  onOpenSceneList: () => void;
  onPreviewTransform: (
    objectId: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number]
  ) => void;
  onCommitNumericTransform: (
    objectId: string,
    mode: 'move' | 'rotate' | 'scale',
    nextValues: [number, number, number]
  ) => void;
  onResetTransformGroup: (
    objectId: string,
    mode: 'move' | 'rotate' | 'scale'
  ) => void;
  onPreviewSubTransform: (
    mode: 'move' | 'rotate' | 'scale',
    values: [number, number, number]
  ) => void;
  onCommitNumericSubTransform: (
    mode: 'move' | 'rotate' | 'scale',
    values: [number, number, number]
  ) => void;
  onResetSubGroup: (mode: 'move' | 'rotate' | 'scale') => void;
}) {
  const {
    selectedObject, activePanel, activeTool, subMode, materialDockOpen,
    subTarget, subValues, numericStripOpen, canUndo, canRedo, historyStepsCount,
    skyPreset, extrudeSession, mergeSession, cutSession, modelingNotice,
    onUndo, onRedo, onOpenHistory, onOpenAdd, onOpenSky, onOpenAddLight,
    onOpenExport, onOpenSettings, onDeselect, onSelectSubMode,
    onSelectTransformGroup, onStartExtrude, onChangeExtrudeDistance,
    onCommitExtrude, onCancelExtrude, onStartMerge, onChangeMergeMode,
    onMergeNearest, onCancelMerge, onStartCut, onSetCutTool, onApplyCut,
    onCancelCut, onOpenMaterial, onExitMaterial, onOpenMaterialPresets,
    onOpenMaterialColor, onOpenMaterialTexture, onOpenLightIntensity,
    onOpenLightTemp, onOpenLightShadows, onOpenSceneList, onPreviewTransform,
    onCommitNumericTransform, onResetTransformGroup, onPreviewSubTransform,
    onCommitNumericSubTransform, onResetSubGroup,
  } = props;

  const canShowStrip =
    Boolean(selectedObject && selectedObject.visible !== false) &&
    activeTool !== 'select' &&
    numericStripOpen &&
    activePanel === null &&
    !extrudeSession &&
    !mergeSession &&
    !cutSession &&
    (subMode === 'object' || (subTarget !== null && subValues !== null));

  const subHint =
    selectedObject &&
    selectedObject.visible !== false &&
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
      {canShowStrip && selectedObject && (
        <div className="w-full flex justify-center">
          <InlineTransformStrip
            mode={activeTool}
            subMode={subMode}
            subTarget={subTarget}
            subValues={subValues}
            selectedObject={selectedObject}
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
            onOpenSky={onOpenSky}
            onOpenAddLight={onOpenAddLight}
            onOpenExport={onOpenExport}
            onOpenSettings={onOpenSettings}
            onDeselect={onDeselect}
            onSelectSubMode={onSelectSubMode}
            onSelectTransformGroup={onSelectTransformGroup}
            onStartExtrude={onStartExtrude}
            onStartMerge={onStartMerge}
            onStartCut={onStartCut}
            onSetCutTool={onSetCutTool}
            onApplyCut={onApplyCut}
            onCancelCut={onCancelCut}
            onOpenMaterial={onOpenMaterial}
            onExitMaterial={onExitMaterial}
            onOpenMaterialPresets={onOpenMaterialPresets}
            onOpenMaterialColor={onOpenMaterialColor}
            onOpenMaterialTexture={onOpenMaterialTexture}
            onOpenLightIntensity={onOpenLightIntensity}
            onOpenLightTemp={onOpenLightTemp}
            onOpenLightShadows={onOpenLightShadows}
            onOpenSceneList={onOpenSceneList}
          />
        </div>

        <div className="hidden lg:block w-[160px] shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
}
