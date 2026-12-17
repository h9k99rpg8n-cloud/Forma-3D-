import {Check, EyeOff, Lock, Move, RotateCw, SlidersHorizontal, SplitSquareHorizontal, X} from 'lucide-react';
import {MirrorAxis} from '../types/forma';
import {MirrorModeSession} from './useMirrorActions';

export interface MirrorDockControls {
  session: MirrorModeSession | null;
  activeAxes: MirrorAxis[];
  clipping: boolean;
  onStart: () => void;
  onEnterFreePlane: () => void;
  onToggleAxis: (axis: MirrorAxis) => void;
  onSetTool: (tool: 'move' | 'rotate') => void;
  onToggleClipping: () => void;
  onBisect: () => void;
  onAccept: () => void;
  onCancel: () => void;
  onDisable: (objectId?: string) => void;
}

interface MirrorDockItemsProps {
  mirrorSession: MirrorModeSession;
  activeAxes: MirrorAxis[];
  clipping: boolean;
  dockButtonBase: string;
  onEnterFreePlane: () => void;
  onCancelMirror: () => void;
  onSetMirrorTool: (tool: 'move' | 'rotate') => void;
  onToggleClipping: () => void;
  onBisect: () => void;
  onAcceptMirror: () => void;
  onDisableMirror: (objectId?: string) => void;
}

export function MirrorDockItems({
  mirrorSession,
  activeAxes,
  clipping,
  dockButtonBase,
  onEnterFreePlane,
  onCancelMirror,
  onSetMirrorTool,
  onToggleClipping,
  onBisect,
  onAcceptMirror,
  onDisableMirror,
}: MirrorDockItemsProps) {
  if (mirrorSession.mode === 'axes') {
    const hasActiveMirror = activeAxes.length > 0 || mirrorSession.isRepositioning;
    return (
      <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
        <button type="button" onClick={onCancelMirror} aria-label="Cerrar selector de ejes" className={`${dockButtonBase} text-[#D1D5DB] hover:bg-white/8 active:scale-[0.95]`}>
          <X className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cerrar</span>
        </button>

        <button type="button" onClick={onEnterFreePlane} aria-label="Colocar línea de espejo libre" className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}>
          <SlidersHorizontal className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Plano libre</span>
        </button>

        {hasActiveMirror && (
          <>
            <button
              type="button"
              onClick={onToggleClipping}
              aria-label="Recorte del espejo"
              aria-pressed={clipping}
              className={`${dockButtonBase} ${clipping ? 'bg-sky-500/22 text-sky-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'}`}
            >
              <Lock className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Recorte</span>
            </button>

            <button
              type="button"
              onClick={onBisect}
              aria-label="Bisección de espejo"
              className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
            >
              <SplitSquareHorizontal className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Bisección</span>
            </button>

            <button type="button" onClick={() => onDisableMirror(mirrorSession.objectId)} aria-label="Desactivar espejo" className={`${dockButtonBase} text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}>
              <EyeOff className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Desactivar</span>
            </button>
          </>
        )}

        <button type="button" onClick={onAcceptMirror} aria-label="Listo con ejes de espejo" className={`${dockButtonBase} bg-sky-500/25 text-sky-200 hover:bg-sky-500/35 active:scale-[0.95]`}>
          <Check className="w-[20px] h-[20px]" strokeWidth={2.1} aria-hidden="true" />
          <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Listo</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onCancelMirror}
        aria-label="Volver a ejes de espejo"
        className={`${dockButtonBase} text-[#D1D5DB] hover:bg-white/8 active:scale-[0.95]`}
      >
        <X className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Ejes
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
