import {Check} from 'lucide-react';
import {
  resolveSimpleCutsForAmount,
  SubdivideLevel,
  SubdivideMode,
} from './meshSubdivide';

const AMOUNT_PRESETS = [25, 50, 75, 100];

interface SubdivideAmountStepProps {
  mode: SubdivideMode;
  level: SubdivideLevel;
  amount: number;
  cubitoUrl: string;
  onChangeAmount: (next: number) => void;
  onApply: () => void;
}

export function SubdivideAmountStep({
  mode,
  level,
  amount,
  cubitoUrl,
  onChangeAmount,
  onApply,
}: SubdivideAmountStepProps) {
  const simpleCuts = resolveSimpleCutsForAmount(level, amount);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3.5 rounded-xl bg-[#181E2B] border border-white/10 p-3">
        <div className="w-16 h-16 rounded-xl bg-[#0B0E15] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
          {cubitoUrl && (
            <img
              src={cubitoUrl}
              alt=""
              width={64}
              height={64}
              className="w-16 h-16 object-contain pointer-events-none select-none"
              draggable={false}
            />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-semibold text-[#E5E7EB]">
              Cantidad
            </span>
            <span className="text-base font-mono-tabular font-semibold text-blue-300">
              {mode === 'simple' ? `${amount}% (${simpleCuts}×${simpleCuts})` : `${amount}%`}
            </span>
          </div>
          <input
            type="range"
            min={mode === 'simple' ? 25 : 10}
            max={100}
            step={mode === 'simple' ? 25 : 5}
            value={amount}
            aria-label="Cantidad de subdivisión"
            onChange={(e) => onChangeAmount(Number(e.target.value))}
            className="w-full accent-blue-500 cursor-pointer touch-pan-x"
          />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {AMOUNT_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChangeAmount(preset)}
            aria-pressed={amount === preset}
            className={`min-h-[42px] rounded-xl text-base font-semibold border transition-colors cursor-pointer ${
              amount === preset
                ? 'bg-blue-600/25 border-blue-400/70 text-blue-200'
                : 'bg-[#181E2B] border-white/10 text-[#D1D5DB] hover:bg-[#1E2536]'
            }`}
          >
            {preset}%
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onApply}
        className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-base font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all"
      >
        <Check className="w-5 h-5" aria-hidden="true" />
        <span>Aplicar subdivisión</span>
      </button>
    </div>
  );
}
