import {ArrowLeftRight, Check, GitBranch, X} from 'lucide-react';
import {SubPickSecondSession, SubSliderSession} from './useSubToolActions';

const SLIDER_META: Record<
  SubSliderSession['kind'],
  {title: string; min: number; max: number; step: number; format: (v: number) => string}
> = {
  inset: {title: 'Insertar cara', min: 0.05, max: 0.85, step: 0.02, format: (v) => `${Math.round(v * 100)}%`},
  slideVertex: {title: 'Deslizar vértice', min: -0.9, max: 0.9, step: 0.05, format: (v) => `${Math.round(v * 100)}%`},
  loopCut: {title: 'Corte en bucle', min: 0.05, max: 0.95, step: 0.02, format: (v) => `${Math.round(v * 100)}%`},
  slideEdge: {title: 'Deslizar arista', min: -0.9, max: 0.9, step: 0.05, format: (v) => `${Math.round(v * 100)}%`},
  crease: {title: 'Pliegue de arista', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}%`},
};

const PICK_PROMPT: Record<SubPickSecondSession['kind'], string> = {
  bridgeFace: 'Toca la segunda cara para hacer puente',
  connectVertex: 'Toca el segundo vértice para conectar',
  bridgeEdge: 'Toca la segunda arista para hacer puente',
};

export function SubToolActionStrip({
  sliderSession,
  pickSession,
  onChangeSlider,
  onCycleDirection,
  onBridgeOpposite,
  onCommitSlider,
  onCancel,
}: {
  sliderSession: SubSliderSession | null;
  pickSession: SubPickSecondSession | null;
  onChangeSlider: (val: number) => void;
  onCycleDirection: () => void;
  onBridgeOpposite: () => void;
  onCommitSlider: () => void;
  onCancel: () => void;
}) {
  if (!sliderSession && !pickSession) return null;

  if (pickSession) {
    return (
      <div className="rounded-2xl bg-[#141821]/95 border border-amber-400/35 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
        <span className="text-base font-semibold text-amber-200 flex items-center gap-1.5 whitespace-nowrap">
          <GitBranch className="w-4 h-4 text-amber-300" aria-hidden="true" />
          <span>{PICK_PROMPT[pickSession.kind]}</span>
        </span>
        {pickSession.kind === 'bridgeFace' && (
          <button
            type="button"
            onClick={onBridgeOpposite}
            className="min-h-[38px] px-3 rounded-xl bg-blue-600/85 hover:bg-blue-500 text-white text-base font-semibold cursor-pointer"
          >
            Cara opuesta
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[38px] px-3 rounded-xl bg-white/8 text-base font-semibold text-[#D1D5DB] hover:bg-white/15 cursor-pointer"
        >
          Cancelar
        </button>
      </div>
    );
  }

  if (!sliderSession) return null;
  const meta = SLIDER_META[sliderSession.kind];
  const hasMultiDir = sliderSession.kind === 'slideVertex' && (sliderSession.neighbors?.length ?? 0) > 1;

  return (
    <div className="rounded-2xl bg-[#141821]/95 border border-white/15 shadow-xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
      <span className="text-base font-semibold text-amber-300 whitespace-nowrap">{meta.title}</span>
      <input
        type="range"
        min={meta.min}
        max={meta.max}
        step={meta.step}
        value={sliderSession.value}
        aria-label={meta.title}
        onChange={(e) => onChangeSlider(Number(e.target.value))}
        className="w-28 sm:w-36 accent-amber-400 cursor-pointer"
      />
      <span className="min-w-[54px] text-center text-base font-mono-tabular text-[#F3F4F6]">
        {meta.format(sliderSession.value)}
      </span>
      {hasMultiDir && (
        <button
          type="button"
          onClick={onCycleDirection}
          aria-label="Cambiar dirección"
          className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-base font-semibold text-sky-200 flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
          <span>Eje</span>
        </button>
      )}
      <button
        type="button"
        onClick={onCancel}
        aria-label={`Cancelar ${meta.title}`}
        className="min-h-[40px] px-3 rounded-xl bg-white/8 text-base font-semibold text-[#D1D5DB] hover:bg-white/15 flex items-center gap-1 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
        <span>Cancelar</span>
      </button>
      <button
        type="button"
        onClick={onCommitSlider}
        aria-label={`Aplicar ${meta.title}`}
        className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 text-[#0B0D12] text-base font-bold hover:bg-amber-400 flex items-center gap-1 cursor-pointer"
      >
        <Check className="w-4 h-4" aria-hidden="true" />
        <span>Aplicar</span>
      </button>
    </div>
  );
}
