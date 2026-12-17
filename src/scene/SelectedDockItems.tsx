import {ArrowLeft, Bone, CircleDashed, Copy, FlipHorizontal2, Grid2x2Plus, LockOpen, Palette, Scissors, Trash2} from 'lucide-react';
import {BoneDockControls, BoneModelingDockItems} from '../bones/BoneModelingDockItems';
import {isBoneEligibleKind} from '../bones/boneTypes';
import {SceneObjectRecord, SelectionSubMode, SubElementTarget, TransformToolMode} from '../types/forma';
import {CameraDockItems} from './CameraDockItems';
import {CutDockItems, SelectedCutBundle} from './CutDockItems';
import {isDelkaKind} from './delkaCatalog';
import {DelkaDockItems} from './DelkaDockItems';
import {getLightDefinition, isLightKind} from './lightCatalog';
import {LightDockExtraItems} from './LightDockExtraItems';
import {MaterialDockItems} from './MaterialDockItems';
import {MirrorDockControls, MirrorDockItems} from './MirrorDockItems';
import {PrimitiveIcon} from './PrimitiveIcon';
import {getSegmentsControlLabel, isSegmentablePrimitiveKind} from './primitiveSegments';
import {isCameraKind} from './sceneCameraCatalog';
import {SubModeDockItems} from './SubModeDockItems';
import {isTextKind} from './textCatalog';
import {TextDockItems} from './TextDockItems';
import {TransformToolButtons} from './TransformToolButtons';
import {SubToolControls} from './useSceneModelingActions';

export type {SelectedCutBundle} from './CutDockItems';

export function SelectedDockItems(props: {
  selectedObject: SceneObjectRecord;
  isLocked: boolean;
  activePanel: string | null;
  activeTool: TransformToolMode;
  subMode: SelectionSubMode;
  subTarget: SubElementTarget | null;
  materialDockOpen: boolean;
  segmentsStripOpen: boolean;
  extrudeActive: boolean;
  mergeActive: boolean;
  bevelActive: boolean;
  cut: SelectedCutBundle;
  mirror: MirrorDockControls;
  bones: BoneDockControls;
  subTools: SubToolControls;
  dockButtonBase: string;
  onDeselect: () => void;
  onUnlockObject: (objectId: string) => void;
  onDuplicateObject: (objectId: string) => void;
  onRequestDeleteObject: (objectId: string) => void;
  onSelectSubMode: (mode: SelectionSubMode) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onStartExtrude: () => void;
  onStartMerge: () => void;
  onStartBevel: () => void;
  onSubdivide: () => void;
  onToggleSegments: () => void;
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
  cameraPreviewActive: boolean;
  onToggleCameraPreview: () => void;
  onOpenSceneList: () => void;
}) {
  const {
    selectedObject, isLocked, activePanel, activeTool, subMode, subTarget,
    materialDockOpen, segmentsStripOpen, extrudeActive, mergeActive, bevelActive, cut, mirror, bones, subTools, dockButtonBase,
    onDeselect, onUnlockObject, onDuplicateObject, onRequestDeleteObject,
    onSelectSubMode, onSelectTransformGroup, onStartExtrude, onStartMerge, onStartBevel, onSubdivide, onToggleSegments,
    onOpenMaterial, onExitMaterial, onOpenMaterialPresets, onOpenMaterialColor,
    onOpenMaterialTexture, onOpenMaterialSurface, onOpenLightIntensity, onOpenLightTemp,
    onOpenLightShadows, onOpenDelkaFilters, onToggleDelkaPlaying, onToggleDelkaMuted,
    onOpenTextPanel, cameraPreviewActive, onToggleCameraPreview, onOpenSceneList,
  } = props;

  if (isDelkaKind(selectedObject.kind)) {
    return (
      <DelkaDockItems
        selectedObject={selectedObject} isLocked={isLocked} activePanel={activePanel} activeTool={activeTool}
        dockButtonBase={dockButtonBase} onDeselect={onDeselect} onUnlockObject={onUnlockObject}
        onDuplicateObject={onDuplicateObject} onRequestDeleteObject={onRequestDeleteObject}
        onSelectTransformGroup={onSelectTransformGroup} onOpenFilters={onOpenDelkaFilters}
        onTogglePlaying={onToggleDelkaPlaying} onToggleMuted={onToggleDelkaMuted} onOpenSceneList={onOpenSceneList}
      />
    );
  }

  if (isCameraKind(selectedObject.kind)) {
    return (
      <CameraDockItems
        selectedObject={selectedObject} isLocked={isLocked} activePanel={activePanel} activeTool={activeTool}
        cameraPreviewActive={cameraPreviewActive} dockButtonBase={dockButtonBase}
        onDeselect={onDeselect} onUnlockObject={onUnlockObject} onDuplicateObject={onDuplicateObject}
        onRequestDeleteObject={onRequestDeleteObject} onSelectTransformGroup={onSelectTransformGroup}
        onOpenFilters={onOpenDelkaFilters} onTogglePreview={onToggleCameraPreview} onOpenSceneList={onOpenSceneList}
      />
    );
  }

  const isLight = isLightKind(selectedObject.kind);
  const isText = isTextKind(selectedObject.kind);

  if (!isLocked && mirror.session && !isLight && !isText && subMode === 'object') {
    return (
      <MirrorDockItems
        mirrorSession={mirror.session} activeAxes={mirror.activeAxes} clipping={mirror.clipping} dockButtonBase={dockButtonBase}
        onEnterFreePlane={mirror.onEnterFreePlane} onCancelMirror={mirror.onCancel} onSetMirrorTool={mirror.onSetTool}
        onToggleClipping={mirror.onToggleClipping} onBisect={mirror.onBisect}
        onAcceptMirror={mirror.onAccept} onDisableMirror={mirror.onDisable}
      />
    );
  }

  if (!isLocked && cut.session && !isLight && !isText && subMode === 'object') {
    return (
      <CutDockItems
        session={cut.session} dockButtonBase={dockButtonBase}
        onCancel={cut.onCancel} onSetTool={cut.onSetTool} onSetMode={cut.onSetMode}
        onToggleCutThrough={cut.onToggleCutThrough} onUndoKnifePoint={cut.onUndoKnifePoint} onApply={cut.onApply}
      />
    );
  }

  if (!isLocked && materialDockOpen && !isLight && subMode === 'object') {
    return (
      <MaterialDockItems
        selectedObject={selectedObject} activePanel={activePanel} dockButtonBase={dockButtonBase}
        onExitMaterial={onExitMaterial} onOpenMaterialPresets={onOpenMaterialPresets}
        onOpenColor={onOpenMaterialColor} onOpenTexture={onOpenMaterialTexture}
        onOpenSurface={onOpenMaterialSurface} onOpenSceneList={onOpenSceneList}
      />
    );
  }

  if (!isLocked && bones.open && bones.eligible && subMode === 'object') {
    return (
      <BoneModelingDockItems
        selectedObject={selectedObject} activeTool={activeTool} bones={bones}
        dockButtonBase={dockButtonBase} onSelectTransformGroup={onSelectTransformGroup} onOpenSceneList={onOpenSceneList}
      />
    );
  }

  if (isText) {
    return (
      <TextDockItems
        selectedObject={selectedObject} isLocked={isLocked} activePanel={activePanel} activeTool={activeTool}
        dockButtonBase={dockButtonBase} onDeselect={onDeselect} onUnlockObject={onUnlockObject}
        onDuplicateObject={onDuplicateObject} onRequestDeleteObject={onRequestDeleteObject}
        onSelectTransformGroup={onSelectTransformGroup} onOpenTextPanel={onOpenTextPanel}
        onOpenMaterial={onOpenMaterial} onOpenSceneList={onOpenSceneList}
      />
    );
  }

  if (!isLocked && subMode !== 'object') {
    return (
      <SubModeDockItems
        subMode={subMode} activeTool={activeTool} subTarget={subTarget}
        extrudeActive={extrudeActive} mergeActive={mergeActive} bevelActive={bevelActive}
        subTools={subTools} dockButtonBase={dockButtonBase}
        onSelectSubMode={onSelectSubMode} onSelectTransformGroup={onSelectTransformGroup}
        onStartExtrude={onStartExtrude} onStartMerge={onStartMerge} onStartBevel={onStartBevel}
      />
    );
  }

  const lightSupportsRadius = isLightKind(selectedObject.kind)
    ? getLightDefinition(selectedObject.kind).supportsRadiusScale
    : true;
  const lockedCls = isLocked ? 'opacity-35 cursor-not-allowed' : '';
  const mirrorOn = Boolean(selectedObject.mirrorEnabled);
  const canEditSegments = !isLight && isSegmentablePrimitiveKind(selectedObject.kind);
  const segmentsLabel = getSegmentsControlLabel(selectedObject.kind);

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button type="button" onClick={onDeselect} aria-label="Volver y quitar selección" className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}>
        <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Volver</span>
      </button>

      {isLocked && (
        <button type="button" onClick={() => onUnlockObject(selectedObject.id)} aria-label={`Desbloquear ${selectedObject.name}`} className={`${dockButtonBase} bg-amber-500/15 text-amber-300 hover:bg-amber-500/25`}>
          <LockOpen className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Desbloquear</span>
        </button>
      )}

      <TransformToolButtons
        activeTool={activeTool} disabled={isLocked} dockButtonBase={dockButtonBase}
        isLight={isLight} lightSupportsRadius={lightSupportsRadius} onSelectTransformGroup={onSelectTransformGroup}
      />

      {!isLight && (
        <>
          {canEditSegments && (
            <button
              type="button"
              disabled={isLocked}
              onClick={onToggleSegments}
              aria-label={segmentsLabel}
              aria-pressed={segmentsStripOpen}
              className={`${dockButtonBase} ${lockedCls} ${segmentsStripOpen ? 'bg-teal-500/20 text-teal-300' : 'text-white hover:bg-white/8'}`}
            >
              <CircleDashed className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight whitespace-nowrap">{segmentsLabel}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLocked}
            onClick={onSubdivide}
            aria-label="Subdividir malla"
            aria-pressed={activePanel === 'subdivide'}
            className={`${dockButtonBase} ${lockedCls} ${activePanel === 'subdivide' ? 'bg-blue-500/20 text-blue-300' : 'text-white hover:bg-white/8'}`}
          >
            <Grid2x2Plus className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Subdividir</span>
          </button>

          <button type="button" disabled={isLocked} onClick={cut.onStart} aria-label="Cortar pieza" className={`${dockButtonBase} ${lockedCls} text-white hover:bg-white/8`}>
            <Scissors className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cortar</span>
          </button>

          <button
            type="button"
            disabled={isLocked}
            onClick={mirror.onStart}
            aria-label={mirrorOn ? 'Ajustar o desactivar espejo' : 'Activar espejo'}
            aria-pressed={mirrorOn}
            className={`${dockButtonBase} ${lockedCls} ${mirrorOn ? 'bg-sky-500/20 text-sky-300' : 'text-white hover:bg-white/8'}`}
          >
            <FlipHorizontal2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Espejo</span>
          </button>

          {isBoneEligibleKind(selectedObject.kind) && (
            <button
              type="button"
              disabled={isLocked}
              onClick={bones.onEnter}
              aria-label="Huesos del objeto"
              aria-pressed={bones.bones.length > 0}
              className={`${dockButtonBase} ${lockedCls} ${bones.bones.length > 0 ? 'bg-amber-500/18 text-amber-300' : 'text-white hover:bg-white/8'}`}
            >
              <Bone className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Huesos</span>
            </button>
          )}
        </>
      )}

      <button
        type="button" disabled={isLocked} onClick={onOpenMaterial} aria-label={isLight ? 'Color de luz' : 'Material'}
        aria-pressed={activePanel === 'material'}
        className={`${dockButtonBase} ${lockedCls} ${activePanel === 'material' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'}`}
      >
        <Palette className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">{isLight ? 'Color' : 'Material'}</span>
      </button>

      {isLight && (
        <LightDockExtraItems
          activePanel={activePanel} disabled={isLocked} dockButtonBase={dockButtonBase}
          onOpenLightTemp={onOpenLightTemp} onOpenLightIntensity={onOpenLightIntensity} onOpenLightShadows={onOpenLightShadows}
        />
      )}

      <button type="button" onClick={() => onDuplicateObject(selectedObject.id)} aria-label={`Duplicar ${selectedObject.name}`} className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}>
        <Copy className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Duplicar</span>
      </button>

      <button type="button" disabled={isLocked} onClick={() => onRequestDeleteObject(selectedObject.id)} aria-label={`Eliminar ${selectedObject.name}`} className={`${dockButtonBase} ${lockedCls} text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}>
        <Trash2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Eliminar</span>
      </button>

      <button type="button" onClick={onOpenSceneList} aria-label={`Objeto seleccionado: ${selectedObject.name}`} className={`${dockButtonBase} max-w-[96px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8 active:scale-[0.95]`}>
        <PrimitiveIcon kind={selectedObject.kind} className="w-[20px] h-[20px] text-white" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[78px]">{selectedObject.name}</span>
      </button>
    </div>
  );
}
