import {
  Camera,
  CloudSun,
  Image,
  PlusSquare,
  Share,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import {
  SceneObjectRecord,
  SelectionSubMode,
  SkyPresetKind,
  SubElementTarget,
  TransformToolMode,
} from '../types/forma';
import {SelectedDockItems} from './SelectedDockItems';
import {CutModeSession} from './useSceneModelingActions';
import {stopSceneEventBleed} from './usePopoverHost';

export type ContextualPanelId =
  | 'add'
  | 'sky'
  | 'add_light'
  | 'scene'
  | 'material'
  | 'material_presets'
  | 'material_texture'
  | 'light_intensity'
  | 'light_temp'
  | 'light_shadows'
  | 'export'
  | 'settings'
  | 'history'
  | null;

interface BottomContextualBarProps {
  selectedObject: SceneObjectRecord | null;
  activePanel: ContextualPanelId;
  activeTool: TransformToolMode;
  subMode: SelectionSubMode;
  subTarget: SubElementTarget | null;
  materialDockOpen: boolean;
  extrudeActive: boolean;
  mergeActive: boolean;
  cutSession: CutModeSession | null;
  skyPreset: SkyPresetKind;
  onOpenAdd: () => void;
  onOpenSky: () => void;
  onOpenAddLight: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onDeselect: () => void;
  onSelectSubMode: (mode: SelectionSubMode) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onStartExtrude: () => void;
  onStartMerge: () => void;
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
}

function UpcomingDockItem({label, Icon}: {label: string; Icon: typeof CloudSun}) {
  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      title={`${label} — Próximamente`}
      className="min-w-[60px] sm:min-w-[66px] min-h-[54px] px-1.5 py-1 rounded-xl bg-transparent text-white/40 flex flex-col items-center justify-center gap-0.5 cursor-not-allowed shrink-0 select-none"
    >
      <Icon className="w-[19px] h-[19px]" strokeWidth={1.8} aria-hidden="true" />
      <span className="text-[10px] font-medium leading-tight whitespace-nowrap">{label}</span>
      <span className="text-[8.5px] leading-none text-white/40 whitespace-nowrap">
        Próximamente
      </span>
    </button>
  );
}

export function BottomContextualBar(props: BottomContextualBarProps) {
  const {
    selectedObject,
    activePanel,
    activeTool,
    subMode,
    subTarget,
    materialDockOpen,
    extrudeActive,
    mergeActive,
    cutSession,
    skyPreset,
    onOpenAdd,
    onOpenSky,
    onOpenAddLight,
    onOpenExport,
    onOpenSettings,
    onDeselect,
    onSelectSubMode,
    onSelectTransformGroup,
    onStartExtrude,
    onStartMerge,
    onStartCut,
    onSetCutTool,
    onApplyCut,
    onCancelCut,
    onOpenMaterial,
    onExitMaterial,
    onOpenMaterialPresets,
    onOpenMaterialColor,
    onOpenMaterialTexture,
    onOpenLightIntensity,
    onOpenLightTemp,
    onOpenLightShadows,
    onOpenSceneList,
  } = props;

  const dockButtonBase =
    'min-w-[60px] sm:min-w-[66px] min-h-[54px] px-2 py-1 rounded-xl bg-transparent flex flex-col items-center justify-center gap-1 transition-all cursor-pointer touch-manipulation shrink-0';

  return (
    <nav
      aria-label={
        selectedObject ? `Herramientas de ${selectedObject.name}` : 'Herramientas de escena'
      }
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto forma-dock-anchor max-w-full rounded-2xl bg-[#141821]/92 border border-white/15 shadow-2xl px-1.5 py-1 overflow-x-auto no-scrollbar"
    >
      {!selectedObject ? (
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
          <button
            type="button"
            onClick={onOpenAdd}
            aria-label="Agregar objeto"
            aria-pressed={activePanel === 'add'}
            className={`${dockButtonBase} ${
              activePanel === 'add'
                ? 'bg-white/12 text-blue-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <PlusSquare className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
              Agregar objeto
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSky}
            aria-label="Cielo"
            aria-pressed={activePanel === 'sky'}
            className={`${dockButtonBase} relative ${
              activePanel === 'sky'
                ? 'bg-white/12 text-sky-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <CloudSun className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
              Cielo
            </span>
            {skyPreset !== 'none' && (
              <span
                className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-sky-400"
                aria-hidden="true"
              />
            )}
          </button>

          <UpcomingDockItem label="Cámara" Icon={Camera} />

          <button
            type="button"
            onClick={onOpenAddLight}
            aria-label="Luz"
            aria-pressed={activePanel === 'add_light'}
            className={`${dockButtonBase} ${
              activePanel === 'add_light'
                ? 'bg-white/12 text-amber-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <Sun className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Luz</span>
          </button>

          <UpcomingDockItem label="Medios" Icon={Image} />

          <button
            type="button"
            onClick={onOpenExport}
            aria-label="Exportación"
            aria-pressed={activePanel === 'export'}
            className={`${dockButtonBase} ${
              activePanel === 'export'
                ? 'bg-white/12 text-blue-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <Share className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
              Exportación
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ajustes del editor"
            aria-pressed={activePanel === 'settings'}
            className={`${dockButtonBase} ${
              activePanel === 'settings'
                ? 'bg-white/12 text-blue-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <SlidersHorizontal className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
              Ajustes
            </span>
          </button>
        </div>
      ) : (
        <SelectedDockItems
          selectedObject={selectedObject}
          activePanel={activePanel}
          activeTool={activeTool}
          subMode={subMode}
          subTarget={subTarget}
          materialDockOpen={materialDockOpen}
          extrudeActive={extrudeActive}
          mergeActive={mergeActive}
          cutSession={cutSession}
          dockButtonBase={dockButtonBase}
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
      )}
    </nav>
  );
}
