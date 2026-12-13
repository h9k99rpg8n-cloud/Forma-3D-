import {Accessibility, Check, ChevronDown, ChevronRight} from 'lucide-react';
import {useState} from 'react';
import {ScaleAccessibilityMode} from '../types/forma';

interface ScaleAccessibilityControlProps {
  scaleMode: ScaleAccessibilityMode;
  onChangeScaleMode: (next: ScaleAccessibilityMode) => void;
  compact?: boolean;
}

const SCALE_MODES: Array<{
  id: ScaleAccessibilityMode;
  title: string;
  desc: string;
}> = [
  {
    id: 'both',
    title: 'De los dos lados',
    desc: 'Escala simétrica desde el centro del objeto.',
  },
  {
    id: 'single',
    title: 'De un lado',
    desc: 'Fija el lado opuesto al estirar con el gizmo de Escalar.',
  },
];

export function ScaleAccessibilityControl({
  scaleMode,
  onChangeScaleMode,
  compact = false,
}: ScaleAccessibilityControlProps) {
  const [expanded, setExpanded] = useState(false);

  const currentLabel =
    scaleMode === 'single' ? 'De un lado' : 'De los dos lados';

  return (
    <div
      className={
        compact
          ? 'rounded-xl bg-[#181E2B] border border-white/10 overflow-hidden'
          : 'rounded-2xl bg-[#141821] border border-white/10 overflow-hidden'
      }
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className={`w-full ${
          compact ? 'min-h-[48px] px-3 py-2' : 'min-h-[56px] px-4 py-3'
        } flex items-center justify-between gap-3 text-left hover:bg-white/5 active:scale-[0.99] transition-all cursor-pointer touch-manipulation`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Accessibility
            className="w-4 h-4 text-blue-400 shrink-0"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span
              className={`block text-base ${
                compact ? 'font-medium' : 'font-bold font-display'
              } text-[#F3F4F6] truncate`}
            >
              Accesibilidad
            </span>
            <span className="block text-base text-[#9CA3AF] truncate leading-snug">
              Escalar: {currentLabel}
            </span>
          </span>
        </span>

        {expanded ? (
          <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div
          className={`${
            compact ? 'px-3 pb-3 pt-1.5' : 'px-4 pb-4 pt-1.5'
          } border-t border-white/8 space-y-2`}
        >
          <p className="text-base text-[#9CA3AF] leading-snug">
            Elige cómo escala el objeto al arrastrar el gizmo de Escalar:
          </p>
          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Modo de escala en Accesibilidad"
          >
            {SCALE_MODES.map((opt) => {
              const active = scaleMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeScaleMode(opt.id)}
                  className={`min-h-[52px] rounded-xl p-2.5 border text-left flex items-start justify-between gap-2 transition-all cursor-pointer touch-manipulation ${
                    active
                      ? 'bg-blue-600/20 border-blue-400/75 text-white'
                      : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:bg-[#141A27]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-base font-semibold text-[#F3F4F6]">
                      {opt.title}
                    </p>
                    <p className="text-base text-[#9CA3AF] leading-snug">
                      {opt.desc}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-4 h-4 rounded-full border mt-0.5 shrink-0 flex items-center justify-center ${
                      active
                        ? 'bg-blue-500 border-blue-400 text-white'
                        : 'border-white/25 text-transparent'
                    }`}
                  >
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
