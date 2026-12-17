import {Check, FlipHorizontal2, GitMerge, X} from 'lucide-react';
import {MirrorAxis} from '../types/forma';
import {BevelActionStrip} from './BevelActionStrip';
import {VertexMergePositionMode} from './meshVertexMerge';
import {formatMirrorAxesSummary} from './mirrorCatalog';
import {MirrorCutAxisStrip} from './MirrorCutAxisStrip';
import {SubToolActionStrip} from './SubToolActionStrip';
import {
  BevelSession,
  CutModeSession,
  ExtrudeSession,
  MirrorModeSession,
  SubToolControls,
  VertexMergeSession,
} from './useSceneModelingActions';
import {stopSceneEventBleed} from './usePopoverHost';

interface ModelingActionStripProps {
  extrudeSession: ExtrudeSession | null;
  mergeSession: VertexMergeSession | null;
  bevelSession: BevelSession | null;
  cutSession: CutModeSession | null;
  mirrorSession: MirrorModeSession | null;
  activeMirrorAxes: MirrorAxis[];
  activeMirrorName: string | null;
  onApplyCutByAxis: (axis: MirrorAxis) => void;
  onToggleMirrorAxis: (axis: MirrorAxis) => void;
  onAdjustActiveMirror: () => void;
  onDisableActiveMirror: () => void;
  modelingNotice: string | null;
  onChangeExtrudeDistance: (distance: number) => void;
  onCommitExtrude: () => void;
  onCancelExtrude: () => void;
  onChangeBevel: (amount: number, segments?: number) => void;
  onCommitBevel: () => void;
  onCancelBevel: () => void;
  onChangeMergeMode: (mode: VertexMergePositionMode) => void;
  onMergeNearest: () => void;
  onCancelMerge: () => void;
  subTools: SubToolControls;
}

export function ModelingActionStrip({
  extrudeSession, mergeSession, bevelSession, cutSession, mirrorSession,
  activeMirrorAxes, activeMirrorName, onApplyCutByAxis, onToggleMirrorAxis,
  onAdjustActiveMirror, onDisableActiveMirror, modelingNotice,
  onChangeExtrudeDistance, onCommitExtrude, onCancelExtrude,
  onChangeBevel, onCommitBevel, onCancelBevel,
  onChangeMergeMode, onMergeNearest, onCancelMerge, subTools,
}: ModelingActionStripProps) {
  const hasSub = Boolean(subTools.sliderSession || subTools.pickSession);
  if (!extrudeSession && !mergeSession && !bevelSession && !cutSession && !mirrorSession && !activeMirrorName && !modelingNotice && !hasSub) {
    return null;
  }

  const axesLabel =
    activeMirrorAxes.length > 0
      ? formatMirrorAxesSummary({mirrorEnabled: true, mirrorAxes: activeMirrorAxes})
      : 'Mitad';

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto flex flex-col items-center gap-1.5 select-none animate-forma-fade"
    >
      {modelingNotice && (
        <div
          role="status"
          className="px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-base font-semibold text-amber-100 shadow-lg max-w-[92vw] text-center"
        >
          {modelingNotice}
        </div>
      )}

      {bevelSession && (
        <BevelActionStrip
          session={bevelSession}
          onChangeBevel={onChangeBevel}
          onCommit={onCommitBevel}
          onCancel={onCancelBevel}
        />
      )}

      <SubToolActionStrip
        sliderSession={subTools.sliderSession}
        pickSession={subTools.pickSession}
        onChangeSlider={subTools.onChangeSlider}
        onCycleDirection={subTools.onCycleSlideDirection}
        onBridgeOpposite={subTools.onBridgeOppositeFace}
        onCommitSlider={subTools.onCommitSlider}
        onCancel={subTools.onCancel}
      />

      {extrudeSession && (
        <div className="rounded-2xl bg-[#141821]/95 border border-white/15 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
          <span className="text-base font-semibold text-amber-300 whitespace-nowrap">
            Extruir
          </span>
          <input
            type="range"
            min={-1.5}
            max={1.5}
            step={0.05}
            value={extrudeSession.distance}
            aria-label="Distancia de extrusión"
            onChange={(e) => onChangeExtrudeDistance(Number(e.target.value))}
            className="w-28 sm:w-36 accent-amber-400 cursor-pointer"
          />
          <input
            type="number"
            step={0.05}
            min={-2.5}
            max={2.5}
            value={extrudeSession.distance}
            aria-label="Valor numérico de extrusión"
            onChange={(e) => {
              const v = Number.parseFloat(e.target.value);
              if (Number.isFinite(v)) onChangeExtrudeDistance(v);
            }}
            className="w-[72px] min-h-[38px] rounded-xl bg-white/8 border border-white/12 px-2 text-center text-base font-mono-tabular text-[#F3F4F6] focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            onClick={onCancelExtrude}
            aria-label="Cancelar extrusión"
            className="min-h-[40px] px-3 rounded-xl bg-white/8 text-base font-semibold text-[#D1D5DB] hover:bg-white/15 flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Cancelar</span>
          </button>
          <button
            type="button"
            onClick={onCommitExtrude}
            aria-label="Aplicar extrusión"
            className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 text-[#0B0D12] text-base font-bold hover:bg-amber-400 flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Aplicar</span>
          </button>
        </div>
      )}

      {mergeSession && (
        <div className="rounded-2xl bg-[#141821]/95 border border-amber-400/30 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
          <span className="text-base font-semibold text-amber-200 flex items-center gap-1.5 whitespace-nowrap">
            <GitMerge className="w-4 h-4 text-amber-300" aria-hidden="true" />
            <span>Toca el otro vértice</span>
          </span>
          <div className="flex items-center rounded-xl bg-white/6 p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() => onChangeMergeMode('center')}
              className={`min-h-[36px] px-2.5 rounded-lg text-base font-semibold cursor-pointer ${
                mergeSession.mode === 'center'
                  ? 'bg-amber-500 text-[#0B0D12]'
                  : 'text-[#D1D5DB]'
              }`}
            >
              Centro
            </button>
            <button
              type="button"
              onClick={() => onChangeMergeMode('target')}
              className={`min-h-[36px] px-2.5 rounded-lg text-base font-semibold cursor-pointer ${
                mergeSession.mode === 'target'
                  ? 'bg-amber-500 text-[#0B0D12]'
                  : 'text-[#D1D5DB]'
              }`}
            >
              Destino
            </button>
          </div>
          <button
            type="button"
            onClick={onMergeNearest}
            className="min-h-[38px] px-3 rounded-xl bg-blue-600/85 hover:bg-blue-500 text-white text-base font-semibold cursor-pointer"
          >
            Al más cercano
          </button>
          <button
            type="button"
            onClick={onCancelMerge}
            aria-label="Cancelar fusión"
            className="min-h-[38px] px-3 rounded-xl bg-white/8 text-base font-semibold text-[#D1D5DB] hover:bg-white/15 cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}

      <MirrorCutAxisStrip
        cutSession={cutSession}
        mirrorSession={mirrorSession}
        activeMirrorAxes={activeMirrorAxes}
        onApplyCutByAxis={onApplyCutByAxis}
        onToggleMirrorAxis={onToggleMirrorAxis}
      />

      {!mirrorSession && !cutSession && activeMirrorName && (
        <div className="px-3 py-1 rounded-full bg-[#141821]/88 border border-sky-400/40 text-base font-medium text-sky-200 shadow-lg inline-flex items-center gap-2 max-w-[92vw]">
          <FlipHorizontal2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span className="truncate">Espejo ({axesLabel}) en {activeMirrorName}</span>
          <button
            type="button"
            onClick={onAdjustActiveMirror}
            className="px-2.5 py-0.5 rounded-full bg-sky-500/20 hover:bg-sky-500/35 text-sky-100 font-semibold cursor-pointer forma-press shrink-0"
          >
            Ejes
          </button>
          <button
            type="button"
            onClick={onDisableActiveMirror}
            className="px-2.5 py-0.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 font-semibold cursor-pointer forma-press shrink-0"
          >
            Desactivar
          </button>
        </div>
      )}
    </div>
  );
}
