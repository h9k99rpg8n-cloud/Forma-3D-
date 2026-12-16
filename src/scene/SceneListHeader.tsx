import {Layers, X} from 'lucide-react';
import {PointerEvent} from 'react';

interface SceneListHeaderProps {
  objectCount: number;
  meshCount: number;
  lightCount: number;
  cameraCount?: number;
  textCount: number;
  delkaCount: number;
  groupCount: number;
  onClose: () => void;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (e: PointerEvent<HTMLDivElement>) => void;
}

export function SceneListHeader({
  objectCount,
  meshCount,
  lightCount,
  cameraCount = 0,
  textCount,
  delkaCount,
  groupCount,
  onClose,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: SceneListHeaderProps) {
  return (
    <div
      className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0 touch-none cursor-grab active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5 md:hidden" />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Layers className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
              Escena
            </h2>
            <p className="text-xs font-mono-tabular text-[#9CA3AF] truncate">
              {objectCount} {objectCount === 1 ? 'objeto' : 'objetos'} · {meshCount} mallas · {lightCount} luces
              {cameraCount > 0 ? ` · ${cameraCount} ${cameraCount === 1 ? 'cámara' : 'cámaras'}` : ''}
              {textCount > 0 ? ` · ${textCount} ${textCount === 1 ? 'texto' : 'textos'}` : ''}
              {delkaCount > 0 ? ` · ${delkaCount} ${delkaCount === 1 ? 'Delka' : 'Delkas'}` : ''}
              {groupCount > 0 ? ` · ${groupCount} grupos` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar Escena"
          className="min-w-[44px] min-h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 active:scale-[0.95] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
