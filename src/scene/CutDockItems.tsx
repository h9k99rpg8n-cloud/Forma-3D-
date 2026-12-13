import {Check, Move, RotateCw, X} from 'lucide-react';
import {CutModeSession} from './useSceneModelingActions';

interface CutDockItemsProps {
  cutSession: CutModeSession;
  dockButtonBase: string;
  onCancelCut: () => void;
  onSetCutTool: (tool: 'move' | 'rotate') => void;
  onApplyCut: () => void;
}

export function CutDockItems({
  cutSession,
  dockButtonBase,
  onCancelCut,
  onSetCutTool,
  onApplyCut,
}: CutDockItemsProps) {
  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onCancelCut}
        aria-label="Cancelar corte"
        className={`${dockButtonBase} text-[#D1D5DB] hover:bg-white/8 active:scale-[0.95]`}
      >
        <X className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Cancelar
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSetCutTool('move')}
        aria-label="Mover plano de corte"
        aria-pressed={cutSession.tool === 'move'}
        className={`${dockButtonBase} ${
          cutSession.tool === 'move'
            ? 'bg-white/12 text-sky-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Mover plano
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSetCutTool('rotate')}
        aria-label="Rotar plano de corte"
        aria-pressed={cutSession.tool === 'rotate'}
        className={`${dockButtonBase} ${
          cutSession.tool === 'rotate'
            ? 'bg-white/12 text-sky-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Rotar plano
        </span>
      </button>

      <button
        type="button"
        onClick={onApplyCut}
        aria-label="Aplicar corte"
        className={`${dockButtonBase} bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 active:scale-[0.95]`}
      >
        <Check className="w-[20px] h-[20px]" strokeWidth={2.1} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">
          Cortar aquí
        </span>
      </button>
    </div>
  );
}
