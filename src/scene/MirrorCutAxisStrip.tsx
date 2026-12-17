import {FlipHorizontal2, Scissors} from 'lucide-react';
import {MirrorAxis} from '../types/forma';
import {CutModeSession, MirrorModeSession} from './useSceneModelingActions';

const AXIS_META: Array<{axis: MirrorAxis; label: string; activeCls: string}> = [
  {axis: 'x', label: 'X', activeCls: 'bg-red-500/25 border-red-400/75 text-red-100'},
  {axis: 'y', label: 'Y', activeCls: 'bg-emerald-500/25 border-emerald-400/75 text-emerald-100'},
  {axis: 'z', label: 'Z', activeCls: 'bg-blue-500/25 border-blue-400/75 text-blue-100'},
];

interface MirrorCutAxisStripProps {
  cutSession: CutModeSession | null;
  mirrorSession: MirrorModeSession | null;
  activeMirrorAxes: MirrorAxis[];
  onApplyCutByAxis: (axis: MirrorAxis) => void;
  onToggleMirrorAxis: (axis: MirrorAxis) => void;
}

export function MirrorCutAxisStrip({
  cutSession,
  mirrorSession,
  activeMirrorAxes,
  onApplyCutByAxis,
  onToggleMirrorAxis,
}: MirrorCutAxisStripProps) {
  if (!cutSession && !mirrorSession) return null;

  if (cutSession && cutSession.mode === 'knife') {
    return (
      <div className="rounded-2xl bg-[#141821]/92 border border-rose-400/45 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
        <span className="text-base font-medium text-rose-200 flex items-center gap-1.5 whitespace-nowrap">
          <Scissors className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
          <span>Cuchillo en {cutSession.objectName}:</span>
        </span>
        <span className="text-base text-[#E5E7EB]">
          Toca puntos sobre la pieza ({cutSession.knifeCount}) · {cutSession.cutThrough ? 'Corta a través' : 'Solo cara frontal'}
        </span>
      </div>
    );
  }

  if (cutSession) {
    return (
      <div className="rounded-2xl bg-[#141821]/92 border border-red-400/45 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
        <span className="text-base font-medium text-red-200 flex items-center gap-1.5 whitespace-nowrap">
          <Scissors className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          <span>Cortar {cutSession.objectName}:</span>
        </span>
        <div className="flex items-center gap-1.5" role="group" aria-label="Cortar por eje">
          {AXIS_META.map((item) => (
            <button
              key={item.axis}
              type="button"
              onClick={() => onApplyCutByAxis(item.axis)}
              aria-label={`Cortar ${cutSession.objectName} en eje ${item.label}`}
              className="min-h-[38px] px-3 rounded-xl border border-white/15 bg-white/8 hover:bg-red-500/25 hover:border-red-400/60 text-base font-semibold text-white cursor-pointer forma-press"
            >
              Eje {item.label}
            </button>
          ))}
        </div>
        <span className="text-base text-red-200/80 whitespace-nowrap">
          {cutSession.cutThrough ? 'Divide en 2 partes' : 'Solo marca la superficie'}
        </span>
      </div>
    );
  }

  if (mirrorSession?.mode === 'free') {
    return (
      <div className="px-3.5 py-1.5 rounded-full bg-[#141821]/90 border border-sky-400/50 text-base font-medium text-sky-100 shadow-lg flex items-center gap-1.5 max-w-[92vw] text-center">
        <FlipHorizontal2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
        <span>Coloca la línea del espejo en {mirrorSession.objectName} y pulsa Aceptar</span>
      </div>
    );
  }

  if (mirrorSession) {
    return (
      <div className="rounded-2xl bg-[#141821]/92 border border-sky-400/50 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
        <span className="text-base font-medium text-sky-100 flex items-center gap-1.5 whitespace-nowrap">
          <FlipHorizontal2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span>Espejo en ejes ({mirrorSession.objectName}):</span>
        </span>
        <div className="flex items-center gap-1.5" role="group" aria-label="Ejes de espejo">
          {AXIS_META.map((item) => {
            const active = activeMirrorAxes.includes(item.axis);
            return (
              <button
                key={item.axis}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleMirrorAxis(item.axis)}
                aria-label={`${active ? 'Quitar' : 'Activar'} espejo en eje ${item.label}`}
                className={`min-h-[38px] min-w-[48px] px-3 rounded-xl border text-base font-bold cursor-pointer forma-press transition-colors ${
                  active
                    ? item.activeCls
                    : 'bg-white/8 border-white/15 text-[#D1D5DB] hover:bg-white/14'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
}
