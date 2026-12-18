import {memo} from 'react';
import {ArrowLeft, Box, Boxes, ChevronDown, Eye, EyeOff, Film, Layers, RotateCcw} from 'lucide-react';
import {EditorMode, SaveStatus, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {AxisDirection} from './cameraController';
import {NavigationGizmo} from './NavigationGizmo';
import {PrimitiveIcon} from './PrimitiveIcon';
import {stopSceneEventBleed} from './usePopoverHost';

export const SceneTopBar = memo(function SceneTopBar(props: {
  projectName: string;
  saveStatus: SaveStatus;
  exiting: boolean;
  objectCount: number;
  selectedObject: SceneObjectRecord | null;
  selectedGroup?: SceneGroupRecord | null;
  sceneListOpen: boolean;
  camQuat: [number, number, number, number];
  editorMode: EditorMode;
  hasSceneCamera?: boolean;
  cameraPreviewActive?: boolean;
  showNavGizmo?: boolean;
  onToggleEditorMode: () => void;
  onToggleCameraPreview?: () => void;
  onResetCamera: () => void;
  onBack: () => void;
  onOpenSceneList: () => void;
  onOrbit: (dx: number, dy: number) => void;
  onAlignAxis: (axis: AxisDirection) => void;
}) {
  const {
    projectName,
    saveStatus,
    exiting,
    objectCount,
    selectedObject,
    selectedGroup,
    sceneListOpen,
    camQuat,
    editorMode,
    hasSceneCamera = false,
    cameraPreviewActive = false,
    showNavGizmo = true,
    onToggleEditorMode,
    onToggleCameraPreview,
    onResetCamera,
    onBack,
    onOpenSceneList,
    onOrbit,
    onAlignAxis,
  } = props;

  const saveLabel =
    saveStatus === 'saving'
      ? 'Guardando…'
      : saveStatus === 'error'
        ? 'Error'
        : 'Guardado';

  const activeName = selectedGroup
    ? selectedGroup.name
    : selectedObject
      ? selectedObject.name
      : objectCount > 0
        ? `Escena (${objectCount})`
        : 'Escena';

  const isAnimationMode = editorMode === 'animation';

  return (
    <div
      className="absolute top-0 left-0 right-0 z-30 pointer-events-none flex items-start justify-between gap-3"
      style={{
        paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 12px) + 0.5rem)',
        paddingLeft: 'calc(max(env(safe-area-inset-left, 0px), 6px) + 0.65rem)',
        paddingRight: 'calc(max(env(safe-area-inset-right, 0px), 6px) + 0.65rem)',
      }}
    >
      <div
        className="pointer-events-auto flex items-center gap-2 min-w-0 shrink-0"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
      >
        <button
          type="button"
          onClick={onBack}
          disabled={exiting}
          className="min-h-[44px] px-3 rounded-2xl bg-[#141821]/92 border border-white/18 shadow-xl text-base font-semibold text-[#F3F4F6] flex items-center gap-1.5 hover:bg-[#1E2534] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{exiting ? 'Guardando…' : 'Gestor'}</span>
        </button>

        {saveStatus === 'error' && (
          <span className="sm:hidden px-2 py-1 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-200 whitespace-nowrap">
            Error al guardar
          </span>
        )}

        <div className="hidden sm:flex items-baseline gap-1.5 text-sm drop-shadow min-w-0">
          <span className="font-semibold text-[#E5E7EB] truncate max-w-[140px]">
            {projectName}
          </span>
          <span className="text-[#6B7280]" aria-hidden="true">
            ·
          </span>
          <span
            className={
              saveStatus === 'saving'
                ? 'text-blue-300'
                : saveStatus === 'error'
                  ? 'text-rose-300'
                  : 'text-[#9CA3AF]'
            }
          >
            {saveLabel}
          </span>
        </div>
      </div>

      <div
        className="flex flex-col items-end gap-1.5 min-w-0 shrink-0"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSceneList}
            aria-label="Abrir lista de Escena"
            aria-pressed={sceneListOpen}
            className={`pointer-events-auto min-h-[44px] max-w-[128px] sm:max-w-[200px] px-2.5 sm:px-3 rounded-2xl border shadow-xl flex items-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer touch-manipulation ${
              sceneListOpen
                ? 'bg-blue-600 border-blue-400/60 text-white'
                : 'bg-[#141821]/92 border-white/18 text-[#F3F4F6] hover:bg-[#1E2534]'
            }`}
          >
            {selectedGroup ? (
              <Boxes className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
            ) : selectedObject ? (
              <PrimitiveIcon
                kind={selectedObject.kind}
                className="w-4 h-4 text-blue-300 shrink-0"
              />
            ) : (
              <Layers className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
            )}
            <span className="text-base font-semibold truncate">{activeName}</span>
            <ChevronDown
              className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onResetCamera}
            disabled={cameraPreviewActive}
            aria-label="Reiniciar cámara de la escena"
            title="Reiniciar cámara al punto principal"
            className="pointer-events-auto w-9 h-9 rounded-full bg-[#141821]/88 border border-white/15 shadow-lg flex items-center justify-center text-[#E5E7EB] hover:bg-[#1E2534] hover:text-white active:scale-[0.93] disabled:opacity-35 transition-all cursor-pointer touch-manipulation shrink-0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>

          {showNavGizmo && (
            <NavigationGizmo
              quaternion={camQuat}
              onOrbit={onOrbit}
              onAlignAxis={onAlignAxis}
            />
          )}
        </div>

        <div
          role="group"
          aria-label="Modo del editor"
          className="pointer-events-auto p-0.5 rounded-2xl bg-[#141821]/92 border border-white/18 shadow-xl flex items-center gap-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => { if (isAnimationMode) onToggleEditorMode(); }}
            aria-pressed={!isAnimationMode}
            className={`min-h-[36px] px-2.5 sm:px-3 rounded-[13px] flex items-center gap-1.5 text-base font-semibold whitespace-nowrap transition-all cursor-pointer touch-manipulation ${
              !isAnimationMode
                ? 'bg-blue-600 text-white shadow'
                : 'text-[#D1D5DB] hover:text-white hover:bg-white/8'
            }`}
          >
            <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Modelado</span>
          </button>
          <button
            type="button"
            onClick={() => { if (!isAnimationMode) onToggleEditorMode(); }}
            aria-pressed={isAnimationMode}
            className={`min-h-[36px] px-2.5 sm:px-3 rounded-[13px] flex items-center gap-1.5 text-base font-semibold whitespace-nowrap transition-all cursor-pointer touch-manipulation ${
              isAnimationMode
                ? 'bg-blue-600 text-white shadow'
                : 'text-[#D1D5DB] hover:text-white hover:bg-white/8'
            }`}
          >
            <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Animación</span>
          </button>
        </div>

        {hasSceneCamera && onToggleCameraPreview && (
          <button
            type="button"
            onClick={onToggleCameraPreview}
            aria-pressed={cameraPreviewActive}
            className={`pointer-events-auto min-h-[36px] px-2.5 sm:px-3 rounded-2xl border shadow-xl flex items-center gap-1.5 text-base font-semibold whitespace-nowrap shrink-0 transition-all active:scale-[0.97] cursor-pointer touch-manipulation ${
              cameraPreviewActive
                ? 'bg-sky-600 border-sky-300/80 text-white'
                : 'bg-[#141821]/92 border-white/18 text-[#F3F4F6] hover:bg-[#1E2534]'
            }`}
          >
            {cameraPreviewActive ? (
              <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4 shrink-0 text-sky-300" aria-hidden="true" />
            )}
            <span>Vista previa</span>
          </button>
        )}
      </div>
    </div>
  );
});
