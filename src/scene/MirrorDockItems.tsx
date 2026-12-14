import {Check, EyeOff, Move, RotateCw, X} from 'lucide-react';
import {MirrorModeSession} from './useMirrorActions';

export interface MirrorDockControls {
  session: MirrorModeSession | null;
  onStart: () => void;
  onSetTool: (tool: 'move' | 'rotate') => void;
  onAccept: () => void;
  onCancel: () => void;
  onDisable: (objectId?: string) => void;
}

interface MirrorDockItemsProps {
  mirrorSession: MirrorModeSession;
  dockButtonBase: string;
  onCancelMirror: () => void;
  onSetMirrorTool: (tool: 'move' | 'rotate') => void;
  onAcceptMirror: () => void;
  onDisableMirror: (objectId?: string) => void;
}

export function MirrorDockItems({
  mirrorSession,
  dockButtonBase,
  onCancelMirror,
  onSetMirrorTool,
  onAcceptMirror,
  onDisableMirror,
}: MirrorDockItemsProps) {
  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onCancelMirror}
        aria-label="Cancelar espejo"
        className={`${dockButtonBase} text-[#D1D5DB] hover:bg-white/8 active:scale-[0.95]`}
      >
        <X className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Cancelar
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSetMirrorTool('move')}
        aria-label="Mover línea del espejo"
        aria-pressed={mirrorSession.tool === 'move'}
        className={`${dockButtonBase} ${
          mirrorSession.tool === 'move'
            ? 'bg-white/12 text-sky-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Mover línea
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSetMirrorTool('rotate')}
        aria-label="Rotar línea del espejo"
        aria-pressed={mirrorSession.tool === 'rotate'}
        className={`${dockButtonBase} ${
          mirrorSession.tool === 'rotate'
            ? 'bg-white/12 text-sky-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Rotar línea
        </span>
      </button>

      {mirrorSession.isRepositioning && (
        <button
          type="button"
          onClick={() => onDisableMirror(mirrorSession.objectId)}
          aria-label="Desactivar espejo"
          className={`${dockButtonBase} text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}
        >
          <EyeOff className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
            Desactivar
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={onAcceptMirror}
        aria-label="Aceptar espejo"
        className={`${dockButtonBase} bg-sky-500/25 text-sky-200 hover:bg-sky-500/35 active:scale-[0.95]`}
      >
        <Check className="w-[20px] h-[20px]" strokeWidth={2.1} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">
          Aceptar
        </span>
      </button>
    </div>
  );
}
