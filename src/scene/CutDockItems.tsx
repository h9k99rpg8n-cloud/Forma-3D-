import {Check, Layers, Move, PenTool, RotateCw, Scissors, Undo2, X} from 'lucide-react';
import {CutModeSession} from './useCutPlaneActions';

export interface SelectedCutBundle {
  session: CutModeSession | null;
  onStart: () => void;
  onSetTool: (tool: 'move' | 'rotate') => void;
  onSetMode: (mode: 'plane' | 'knife') => void;
  onToggleCutThrough: () => void;
  onUndoKnifePoint: () => void;
  onApply: () => void;
  onCancel: () => void;
}

export interface CutDockControls {
  session: CutModeSession;
  dockButtonBase: string;
  onCancel: () => void;
  onSetTool: (tool: 'move' | 'rotate') => void;
  onSetMode: (mode: 'plane' | 'knife') => void;
  onToggleCutThrough: () => void;
  onUndoKnifePoint: () => void;
  onApply: () => void;
}

export function CutDockItems({
  session, dockButtonBase, onCancel, onSetTool, onSetMode, onToggleCutThrough, onUndoKnifePoint, onApply,
}: CutDockControls) {
  const isKnife = session.mode === 'knife';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button type="button" onClick={onCancel} aria-label="Cancelar corte" className={`${dockButtonBase} text-[#D1D5DB] hover:bg-white/8 active:scale-[0.95]`}>
        <X className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cancelar</span>
      </button>

      <button
        type="button"
        onClick={() => onSetMode('plane')}
        aria-label="Corte por plano"
        aria-pressed={!isKnife}
        className={`${dockButtonBase} ${!isKnife ? 'bg-white/12 text-red-300' : 'text-white hover:bg-white/8'}`}
      >
        <Scissors className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Plano</span>
      </button>

      <button
        type="button"
        onClick={() => onSetMode('knife')}
        aria-label="Cuchillo a mano"
        aria-pressed={isKnife}
        className={`${dockButtonBase} ${isKnife ? 'bg-rose-500/20 text-rose-300' : 'text-white hover:bg-white/8'}`}
      >
        <PenTool className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cuchillo</span>
      </button>

      <button
        type="button"
        onClick={onToggleCutThrough}
        aria-label="Cortar a través"
        aria-pressed={session.cutThrough}
        className={`${dockButtonBase} ${session.cutThrough ? 'bg-red-500/20 text-red-200' : 'text-white hover:bg-white/8'}`}
      >
        <Layers className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">A través</span>
      </button>

      {!isKnife ? (
        <>
          <button
            type="button"
            onClick={() => onSetTool('move')}
            aria-label="Mover plano de corte"
            aria-pressed={session.tool === 'move'}
            className={`${dockButtonBase} ${session.tool === 'move' ? 'bg-white/12 text-red-300' : 'text-white hover:bg-white/8'}`}
          >
            <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
          </button>
          <button
            type="button"
            onClick={() => onSetTool('rotate')}
            aria-label="Rotar plano de corte"
            aria-pressed={session.tool === 'rotate'}
            className={`${dockButtonBase} ${session.tool === 'rotate' ? 'bg-white/12 text-red-300' : 'text-white hover:bg-white/8'}`}
          >
            <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={onUndoKnifePoint}
          disabled={session.knifeCount === 0}
          aria-label="Deshacer último punto"
          className={`${dockButtonBase} ${session.knifeCount === 0 ? 'text-white/35 cursor-not-allowed' : 'text-white hover:bg-white/8'}`}
        >
          <Undo2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Deshacer</span>
        </button>
      )}

      <button
        type="button"
        onClick={onApply}
        disabled={isKnife && session.knifeCount < 2}
        aria-label="Aplicar corte"
        className={`${dockButtonBase} ${
          isKnife && session.knifeCount < 2 ? 'bg-white/5 text-white/35 cursor-not-allowed' : 'bg-red-500/25 text-red-200 hover:bg-red-500/35'
        }`}
      >
        <Check className="w-[20px] h-[20px]" strokeWidth={2.1} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Cortar aquí</span>
      </button>
    </div>
  );
}
