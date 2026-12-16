import {BoneDockControls} from '../bones/BoneModelingDockItems';
import {
  SceneGroupRecord,
  SceneObjectRecord,
  SelectionSubMode,
  SkyPresetKind,
  SubElementTarget,
  TransformToolMode,
} from '../types/forma';
import {GroupDockItems} from './GroupDockItems';
import {MirrorDockControls} from './MirrorDockItems';
import {MultiSelectDockBar} from './MultiSelectDockBar';
import {SceneDockEmptyItems} from './SceneDockEmptyItems';
import {SelectedDockItems} from './SelectedDockItems';
import {CutModeSession} from './useSceneModelingActions';
import {stopSceneEventBleed} from './usePopoverHost';

export type ContextualPanelId =
  | 'add' | 'medios' | 'sky' | 'add_light' | 'scene'
  | 'material' | 'material_presets' | 'material_texture' | 'material_surface'
  | 'subdivide' | 'delka_filters'
  | 'text_edit' | 'text_size' | 'text_angle'
  | 'light_intensity' | 'light_temp' | 'light_shadows'
  | 'export' | 'settings' | 'history' | null;

interface BottomContextualBarProps {
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedGroupChildCount: number;
  selectedLocked: boolean;
  multiSelectMode: boolean;
  multiSelectedCount: number;
  activePanel: ContextualPanelId;
  activeTool: TransformToolMode;
  subMode: SelectionSubMode;
  subTarget: SubElementTarget | null;
  materialDockOpen: boolean;
  segmentsStripOpen: boolean;
  extrudeActive: boolean;
  mergeActive: boolean;
  bevelActive: boolean;
  cutSession: CutModeSession | null;
  mirror: MirrorDockControls;
  bones: BoneDockControls;
  skyPreset: SkyPresetKind;
  cameraPreviewActive: boolean;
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
  onCancelMultiSelect: () => void;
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
  onStartMerge: () => void;
  onStartBevel: () => void;
  onSubdivide: () => void;
  onToggleSegments: () => void;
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
  onOpenTextPanel: (panel: 'text_edit' | 'text_size' | 'text_angle') => void;
  onOpenSceneList: () => void;
}

export function BottomContextualBar(props: BottomContextualBarProps) {
  const {
    selectedObject, selectedGroup, selectedGroupChildCount, selectedLocked,
    multiSelectMode, multiSelectedCount,
    activePanel, activeTool, subMode, subTarget, materialDockOpen, segmentsStripOpen,
    extrudeActive, mergeActive, bevelActive, cutSession, mirror, bones, skyPreset, cameraPreviewActive,
    onOpenAdd, onOpenMedios, onAddText3d, onAddCamera, onToggleCameraPreview, onEnterMultiSelect, onCreateGroupFromMulti, onCreateModelFromMulti,
    onJoinMulti, onUnifyMulti, onSeparateMulti, onCancelMultiSelect,
    onOpenSky, onOpenAddLight, onOpenExport, onOpenSettings,
    onDeselect, onUnlockNode, onDuplicateNode, onRequestDeleteNode, onOpenGroup,
    onSelectSubMode, onSelectTransformGroup,
    onStartExtrude, onStartMerge, onStartBevel, onSubdivide, onToggleSegments,
    onStartCut, onSetCutTool, onApplyCut, onCancelCut,
    onOpenMaterial, onExitMaterial, onOpenMaterialPresets, onOpenMaterialColor,
    onOpenMaterialTexture, onOpenMaterialSurface, onOpenLightIntensity, onOpenLightTemp, onOpenLightShadows,
    onOpenDelkaFilters, onToggleDelkaPlaying, onToggleDelkaMuted, onOpenTextPanel, onOpenSceneList,
  } = props;

  const dockButtonBase =
    'min-w-[60px] sm:min-w-[66px] min-h-[54px] px-2 py-1 rounded-xl bg-transparent flex flex-col items-center justify-center gap-1 forma-press cursor-pointer touch-manipulation shrink-0';

  const navLabel = multiSelectMode
    ? 'Multiselección'
    : selectedGroup
      ? `Herramientas de grupo ${selectedGroup.name}`
      : selectedObject
        ? `Herramientas de ${selectedObject.name}`
        : 'Herramientas de escena';

  const dockModeKey = multiSelectMode
    ? 'multi'
    : selectedGroup
      ? 'group'
      : selectedObject
        ? materialDockOpen
          ? 'obj_material'
          : bones.open
            ? 'obj_bones'
            : 'obj'
        : 'empty';

  return (
    <nav
      aria-label={navLabel}
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto forma-dock-anchor max-w-full rounded-2xl bg-[#141821]/92 border border-white/15 shadow-2xl px-1.5 py-1 overflow-x-auto no-scrollbar animate-forma-fade"
    >
      <div key={dockModeKey} className="animate-forma-fade">
      {multiSelectMode ? (
        <MultiSelectDockBar
          selectedCount={multiSelectedCount}
          dockButtonBase={dockButtonBase}
          onCreateGroup={onCreateGroupFromMulti}
          onCreateModel={onCreateModelFromMulti}
          onJoinObjects={onJoinMulti}
          onUnifyObjects={onUnifyMulti}
          onSeparateObject={onSeparateMulti}
          onOpenSceneList={onOpenSceneList}
          onCancel={onCancelMultiSelect}
        />
      ) : selectedGroup ? (
        <GroupDockItems
          selectedGroup={selectedGroup}
          childCount={selectedGroupChildCount}
          isLocked={selectedLocked}
          activeTool={activeTool}
          dockButtonBase={dockButtonBase}
          onDeselect={onDeselect}
          onSelectTransformGroup={onSelectTransformGroup}
          onOpenGroup={onOpenGroup}
          onDuplicateGroup={(id) => onDuplicateNode('group', id)}
          onRequestDeleteGroup={(id) => onRequestDeleteNode('group', id)}
          onUnlockGroup={(id) => onUnlockNode('group', id)}
          onOpenSceneList={onOpenSceneList}
        />
      ) : selectedObject ? (
        <SelectedDockItems
          selectedObject={selectedObject}
          isLocked={selectedLocked}
          activePanel={activePanel}
          activeTool={activeTool}
          subMode={subMode}
          subTarget={subTarget}
          materialDockOpen={materialDockOpen}
          segmentsStripOpen={segmentsStripOpen}
          extrudeActive={extrudeActive}
          mergeActive={mergeActive}
          bevelActive={bevelActive}
          cutSession={cutSession}
          mirror={mirror}
          bones={bones}
          dockButtonBase={dockButtonBase}
          onDeselect={onDeselect}
          onUnlockObject={(id) => onUnlockNode('object', id)}
          onDuplicateObject={(id) => onDuplicateNode('object', id)}
          onRequestDeleteObject={(id) => onRequestDeleteNode('object', id)}
          onSelectSubMode={onSelectSubMode}
          onSelectTransformGroup={onSelectTransformGroup}
          onStartExtrude={onStartExtrude}
          onStartMerge={onStartMerge}
          onStartBevel={onStartBevel}
          onSubdivide={onSubdivide}
          onToggleSegments={onToggleSegments}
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
          onOpenTextPanel={onOpenTextPanel}
          cameraPreviewActive={cameraPreviewActive}
          onToggleCameraPreview={onToggleCameraPreview}
          onOpenSceneList={onOpenSceneList}
        />
      ) : (
        <SceneDockEmptyItems
          activePanel={activePanel}
          skyPreset={skyPreset}
          dockButtonBase={dockButtonBase}
          onOpenAdd={onOpenAdd}
          onOpenMedios={onOpenMedios}
          onAddText3d={onAddText3d}
          onAddCamera={onAddCamera}
          onEnterMultiSelect={onEnterMultiSelect}
          onOpenSky={onOpenSky}
          onOpenAddLight={onOpenAddLight}
          onOpenExport={onOpenExport}
          onOpenSettings={onOpenSettings}
        />
      )}
      </div>
    </nav>
  );
}
