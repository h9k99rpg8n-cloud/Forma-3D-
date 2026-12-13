import {
  ArrowLeft,
  Maximize2,
  Move,
  Palette,
  RotateCw,
  Scissors,
  Sunrise,
  Thermometer,
  Zap,
} from 'lucide-react';
import {
  SceneObjectRecord,
  SelectionSubMode,
  SubElementTarget,
  TransformToolMode,
} from '../types/forma';
import {CutDockItems} from './CutDockItems';
import {getLightDefinition, isLightKind} from './lightCatalog';
import {MaterialDockItems} from './MaterialDockItems';
import {PrimitiveIcon} from './PrimitiveIcon';
import {SubModeDockItems} from './SubModeDockItems';
import {CutModeSession} from './useSceneModelingActions';

export function SelectedDockItems(props: {
  selectedObject: SceneObjectRecord;
  activePanel: string | null;
  activeTool: TransformToolMode;
  subMode: SelectionSubMode;
  subTarget: SubElementTarget | null;
  materialDockOpen: boolean;
  extrudeActive: boolean;
  mergeActive: boolean;
  cutSession: CutModeSession | null;
  dockButtonBase: string;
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
}) {
  const {
    selectedObject, activePanel, activeTool, subMode, subTarget,
    materialDockOpen, extrudeActive, mergeActive, cutSession, dockButtonBase,
    onDeselect, onSelectSubMode, onSelectTransformGroup,
    onStartExtrude, onStartMerge, onStartCut, onSetCutTool, onApplyCut, onCancelCut,
    onOpenMaterial, onExitMaterial, onOpenMaterialPresets, onOpenMaterialColor,
    onOpenMaterialTexture, onOpenLightIntensity, onOpenLightTemp, onOpenLightShadows, onOpenSceneList,
  } = props;

  const isLight = isLightKind(selectedObject.kind);

  if (cutSession && !isLight && subMode === 'object') {
    return (
      <CutDockItems
        cutSession={cutSession}
        dockButtonBase={dockButtonBase}
        onCancelCut={onCancelCut}
        onSetCutTool={onSetCutTool}
        onApplyCut={onApplyCut}
      />
    );
  }

  if (materialDockOpen && !isLight && subMode === 'object') {
    return (
      <MaterialDockItems
        selectedObject={selectedObject}
        activePanel={activePanel}
        dockButtonBase={dockButtonBase}
        onExitMaterial={onExitMaterial}
        onOpenMaterialPresets={onOpenMaterialPresets}
        onOpenColor={onOpenMaterialColor}
        onOpenTexture={onOpenMaterialTexture}
        onOpenSceneList={onOpenSceneList}
      />
    );
  }

  if (subMode !== 'object') {
    return (
      <SubModeDockItems
        subMode={subMode}
        activeTool={activeTool}
        subTarget={subTarget}
        extrudeActive={extrudeActive}
        mergeActive={mergeActive}
        dockButtonBase={dockButtonBase}
        onSelectSubMode={onSelectSubMode}
        onSelectTransformGroup={onSelectTransformGroup}
        onStartExtrude={onStartExtrude}
        onStartMerge={onStartMerge}
      />
    );
  }

  const lightSupportsRadius = isLightKind(selectedObject.kind)
    ? getLightDefinition(selectedObject.kind).supportsRadiusScale
    : true;

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onDeselect}
        aria-label="Volver y quitar selección"
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Volver</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTransformGroup('move')}
        aria-label="Mover"
        aria-pressed={activeTool === 'move'}
        className={`${dockButtonBase} ${
          activeTool === 'move' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTransformGroup('rotate')}
        aria-label="Rotar"
        aria-pressed={activeTool === 'rotate'}
        className={`${dockButtonBase} ${
          activeTool === 'rotate' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
      </button>

      {isLight && !lightSupportsRadius ? (
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="La luz Direccional no usa escala de radio"
          className="min-w-[60px] sm:min-w-[66px] min-h-[54px] px-1.5 py-1 rounded-xl bg-transparent text-white/35 flex flex-col items-center justify-center gap-0.5 cursor-not-allowed shrink-0 select-none"
        >
          <Maximize2 className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Radio</span>
          <span className="text-[8.5px] leading-none text-white/35 whitespace-nowrap">Sin radio</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onSelectTransformGroup('scale')}
          aria-label={isLight ? 'Radio de luz' : 'Escalar'}
          aria-pressed={activeTool === 'scale'}
          className={`${dockButtonBase} ${
            activeTool === 'scale' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
          }`}
        >
          <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
            {isLight ? 'Radio' : 'Escalar'}
          </span>
        </button>
      )}

      {!isLight && (
        <button
          type="button"
          onClick={onStartCut}
          aria-label="Cortar pieza"
          className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
        >
          <Scissors className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cortar</span>
        </button>
      )}

      <button
        type="button"
        onClick={onOpenMaterial}
        aria-label={isLight ? 'Color de luz' : 'Material'}
        aria-pressed={activePanel === 'material'}
        className={`${dockButtonBase} ${
          activePanel === 'material' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Palette className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          {isLight ? 'Color' : 'Material'}
        </span>
      </button>

      {isLight && (
        <>
          <button
            type="button"
            onClick={onOpenLightTemp}
            aria-label="Temperatura de luz"
            aria-pressed={activePanel === 'light_temp'}
            className={`${dockButtonBase} ${
              activePanel === 'light_temp' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <Thermometer className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Temperatura</span>
          </button>

          <button
            type="button"
            onClick={onOpenLightIntensity}
            aria-label="Intensidad y óptica"
            aria-pressed={activePanel === 'light_intensity'}
            className={`${dockButtonBase} ${
              activePanel === 'light_intensity' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <Zap className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Intensidad</span>
          </button>

          <button
            type="button"
            onClick={onOpenLightShadows}
            aria-label="Sombras y ángulo"
            aria-pressed={activePanel === 'light_shadows'}
            className={`${dockButtonBase} ${
              activePanel === 'light_shadows' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <Sunrise className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Sombras</span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label={`Objeto seleccionado: ${selectedObject.name}`}
        className={`${dockButtonBase} max-w-[96px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <PrimitiveIcon kind={selectedObject.kind} className="w-[20px] h-[20px] text-white" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[78px]">
          {selectedObject.name}
        </span>
      </button>
    </div>
  );
}
