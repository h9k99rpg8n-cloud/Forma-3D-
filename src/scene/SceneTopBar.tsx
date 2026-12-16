import {memo} from 'react';
import {ArrowLeft, Boxes, ChevronDown, Layers} from 'lucide-react';
import {SaveStatus, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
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

  return (
    <div
      className="absolute top-0 left-0 right-0 z-30 pointer-events-none flex items-start justify-between gap-2"
      style={{
        paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 10px) + 0.55rem)',
        paddingLeft: 'calc(max(env(safe-area-inset-left, 0px), 6px) + 0.65rem)',
        paddingRight: 'calc(max(env(safe-area-inset-right, 0px), 6px) + 0.65rem)',
      }}
    >
      <div
        className="pointer-events-auto flex items-center gap-2 min-w-0"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
      >
        <button
          type="button"
          onClick={onBack}
          disabled={exiting}
          className="min-h-[44px] px-3 rounded-2xl bg-[#141821]/92 border border-white/18 shadow-xl text-xs sm:text-sm font-semibold text-[#F3F4F6] flex items-center gap-1.5 hover:bg-[#1E2534] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{exiting ? 'Guardando…' : 'Gestor'}</span>
        </button>

        {saveStatus === 'error' && (
          <span className="sm:hidden px-2 py-1 rounded-xl bg-rose-500/20 border border-rose-400/40 text-[11px] font-semibold text-rose-200 whitespace-nowrap">
            Error al guardar
          </span>
        )}

        <div className="hidden sm:flex items-baseline gap-1.5 text-xs drop-shadow min-w-0">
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

      <div className="flex items-start gap-2 shrink-0">
        <button
          type="button"
          onPointerDown={stopSceneEventBleed}
          onTouchStart={stopSceneEventBleed}
          onClick={onOpenSceneList}
          aria-label="Abrir lista de Escena"
          aria-pressed={sceneListOpen}
          className={`pointer-events-auto min-h-[44px] max-w-[162px] sm:max-w-[210px] px-3 rounded-2xl border shadow-xl flex items-center gap-2 transition-all active:scale-[0.97] cursor-pointer touch-manipulation ${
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
          <span className="text-xs sm:text-sm font-semibold truncate">{activeName}</span>
          <ChevronDown
            className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0"
            aria-hidden="true"
          />
        </button>

        <NavigationGizmo
          quaternion={camQuat}
          onOrbit={onOrbit}
          onAlignAxis={onAlignAxis}
        />
      </div>
    </div>
  );
});
