import {Check, Scissors, X} from 'lucide-react';
import {SeparateSelectSession} from './useSceneCombineActions';
import {stopSceneEventBleed} from './usePopoverHost';

interface SeparateSelectionStripProps {
  session: SeparateSelectSession;
  onCommit: () => void;
  onCancel: () => void;
}

export function SeparateSelectionStrip({
  session,
  onCommit,
  onCancel,
}: SeparateSelectionStripProps) {
  const count = session.faceIndices.length;

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto flex justify-center select-none animate-forma-fade"
    >
      <div className="rounded-2xl bg-[#141821]/95 border border-amber-400/35 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
        <span className="text-base font-semibold text-amber-200 flex items-center gap-1.5 whitespace-nowrap">
          <Scissors className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <span>Toca caras ({count})</span>
        </span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancelar separar por selección"
          className="min-h-[40px] px-3 rounded-xl bg-white/8 text-base font-semibold text-[#D1D5DB] hover:bg-white/15 flex items-center gap-1 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Cancelar</span>
        </button>
        <button
          type="button"
          disabled={count < 1}
          onClick={onCommit}
          aria-label="Separar caras seleccionadas"
          className={`min-h-[40px] px-3.5 rounded-xl text-base font-bold flex items-center gap-1 cursor-pointer ${
            count >= 1
              ? 'bg-amber-500 text-[#0B0D12] hover:bg-amber-400'
              : 'bg-white/10 text-white/40 cursor-not-allowed'
          }`}
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Separar</span>
        </button>
      </div>
    </div>
  );
}
