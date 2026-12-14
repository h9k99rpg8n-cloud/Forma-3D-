import {
  Camera,
  CheckSquare,
  CloudSun,
  Images,
  PlusSquare,
  Share,
  SlidersHorizontal,
  Sun,
  Type,
} from 'lucide-react';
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
import {SelectedDockItems} from './SelectedDockItems';
import {CutModeSession} from './useSceneModelingActions';
import {stopSceneEventBleed} from './usePopoverHost';

export type ContextualPanelId =
  | 'add' | 'medios' | 'sky' | 'add_light' | 'scene'
  | 'material' | 'material_presets' | 'material_texture' | 'material_surface'
  | 'delka_filters'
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
  extrudeActive: boolean;
  mergeActive: boolean;
  cutSession: CutModeSession | null;
  mirror: MirrorDockControls;
  skyPreset: SkyPresetKind;
  onOpenAdd: () => void;
  onOpenMedios: () => void;
  onAddText3d: () => void;
  onEnterMultiSelect: () => void;
  onCreateGroupFromMulti: () => void;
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
  onOpenTextPanel: (panel: 'text_edit' | 'text_size' | 'text_angle') => void;
  onOpenSceneList: () => void;
}

export function BottomContextualBar(props: BottomContextualBarProps) {
  const {
    selectedObject, selectedGroup, selectedGroupChildCount, selectedLocked,
    multiSelectMode, multiSelectedCount,
    activePanel, activeTool, subMode, subTarget, materialDockOpen,
    extrudeActive, mergeActive, cutSession, mirror, skyPreset,
    onOpenAdd, onOpenMedios, onAddText3d, onEnterMultiSelect, onCreateGroupFromMulti, onCancelMultiSelect,
    onOpenSky, onOpenAddLight, onOpenExport, onOpenSettings,
    onDeselect, onUnlockNode, onDuplicateNode, onRequestDeleteNode, onOpenGroup,
    onSelectSubMode, onSelectTransformGroup,
    onStartExtrude, onStartMerge, onSubdivide, onStartCut, onSetCutTool, onApplyCut, onCancelCut,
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

  return (
    <nav
      aria-label={navLabel}
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto forma-dock-anchor max-w-full rounded-2xl bg-[#141821]/92 border border-white/15 shadow-2xl px-1.5 py-1 overflow-x-auto no-scrollbar animate-forma-fade"
    >
      {multiSelectMode ? (
        <MultiSelectDockBar
          selectedCount={multiSelectedCount}
          dockButtonBase={dockButtonBase}
          onCreateGroup={onCreateGroupFromMulti}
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
          extrudeActive={extrudeActive}
          mergeActive={mergeActive}
          cutSession={cutSession}
          mirror={mirror}
          dockButtonBase={dockButtonBase}
          onDeselect={onDeselect}
          onUnlockObject={(id) => onUnlockNode('object', id)}
          onDuplicateObject={(id) => onDuplicateNode('object', id)}
          onRequestDeleteObject={(id) => onRequestDeleteNode('object', id)}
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
          onOpenTextPanel={onOpenTextPanel}
          onOpenSceneList={onOpenSceneList}
        />
      ) : (
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
          <button
            type="button"
            onClick={onOpenAdd}
            aria-label="Agregar objeto"
            aria-pressed={activePanel === 'add'}
            className={`${dockButtonBase} ${activePanel === 'add' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8'}`}
          >
            <PlusSquare className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Agregar objeto</span>
          </button>

          <button
            type="button"
            onClick={onOpenMedios}
            aria-label="Medios"
            aria-pressed={activePanel === 'medios'}
            className={`${dockButtonBase} ${activePanel === 'medios' ? 'bg-white/12 text-violet-300' : 'text-white hover:bg-white/8'}`}
          >
            <Images className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Medios</span>
          </button>

          <button
            type="button"
            onClick={onAddText3d}
            aria-label="Texto 3D"
            className={`${dockButtonBase} text-white hover:bg-white/8`}
          >
            <Type className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Texto 3D</span>
          </button>

          <button
            type="button"
            disabled
            aria-disabled="true"
            title="Cámara · Próximamente"
            className="min-w-[60px] sm:min-w-[66px] min-h-[54px] px-1.5 py-1 rounded-xl bg-transparent text-white/35 flex flex-col items-center justify-center gap-0.5 cursor-not-allowed shrink-0 select-none"
          >
            <Camera className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cámara</span>
            <span className="text-[8.5px] leading-none text-white/35 whitespace-nowrap">Próximamente</span>
          </button>

          <button
            type="button"
            onClick={onEnterMultiSelect}
            aria-label="Multiselección"
            className={`${dockButtonBase} text-white hover:bg-white/8`}
          >
            <CheckSquare className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Multiselección</span>
          </button>

          <button
            type="button"
            onClick={onOpenSky}
            aria-label="Cielo"
            aria-pressed={activePanel === 'sky'}
            className={`${dockButtonBase} relative ${activePanel === 'sky' ? 'bg-white/12 text-sky-300' : 'text-white hover:bg-white/8'}`}
          >
            <CloudSun className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cielo</span>
            {skyPreset !== 'none' && (
              <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-sky-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAddLight}
            aria-label="Luz"
            aria-pressed={activePanel === 'add_light'}
            className={`${dockButtonBase} ${activePanel === 'add_light' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8'}`}
          >
            <Sun className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Luz</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            aria-label="Exportación"
            aria-pressed={activePanel === 'export'}
            className={`${dockButtonBase} ${activePanel === 'export' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8'}`}
          >
            <Share className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Exportación</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ajustes del editor"
            aria-pressed={activePanel === 'settings'}
            className={`${dockButtonBase} ${activePanel === 'settings' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8'}`}
          >
            <SlidersHorizontal className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Ajustes</span>
          </button>
        </div>
      )}
    </nav>
  );
}
