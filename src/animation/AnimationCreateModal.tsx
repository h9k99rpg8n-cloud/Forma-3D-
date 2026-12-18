import {FormEvent, useEffect, useState} from 'react';
import {ModalSheet} from '../components/ModalSheet';
import {clampAnimationDuration} from './animationEval';
import {DEFAULT_ANIMATION_DURATION} from './animationTypes';

interface AnimationCreateModalProps {
  open: boolean;
  mode?: 'create' | 'edit';
  initialName?: string;
  initialDuration?: number;
  suggestedName?: string;
  onClose: () => void;
  onSubmit: (name: string, duration: number) => void;
}

const DURATION_PRESETS = [1, 2, 3, 5, 10];

export function AnimationCreateModal({
  open,
  mode = 'create',
  initialName = '',
  initialDuration = DEFAULT_ANIMATION_DURATION,
  suggestedName = 'Animación',
  onClose,
  onSubmit,
}: AnimationCreateModalProps) {
  const [name, setName] = useState(initialName || suggestedName);
  const [durationStr, setDurationStr] = useState(String(initialDuration));

  useEffect(() => {
    if (!open) return;
    setName(mode === 'edit' ? initialName : suggestedName);
    setDurationStr(mode === 'edit' ? String(clampAnimationDuration(initialDuration)) : '');
  }, [initialDuration, initialName, mode, open, suggestedName]);

  const rawNum = Number.parseFloat(durationStr.trim());
  const parsedDuration = durationStr.trim() && Number.isFinite(rawNum)
    ? clampAnimationDuration(rawNum)
    : DEFAULT_ANIMATION_DURATION;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || suggestedName;
    onSubmit(cleanName, parsedDuration);
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      title={mode === 'edit' ? 'Editar animación' : 'Nueva animación'}
      subtitle="Nombre y duración opcional del clip"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="anim-clip-name" className="block text-base font-medium text-[#D1D5DB]">
            Nombre
          </label>
          <input
            id="anim-clip-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={suggestedName}
            maxLength={40}
            className="w-full min-h-[48px] rounded-2xl bg-[#0F131C] border border-white/15 px-3.5 text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="anim-clip-dur" className="text-base font-medium text-[#D1D5DB]">
              Segundos <span className="text-[#9CA3AF]">(opcional)</span>
            </label>
            <span className="text-base font-mono-tabular font-semibold text-blue-300">
              {parsedDuration}s
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DURATION_PRESETS.map((preset) => {
              const active = Math.abs(parsedDuration - preset) < 0.05;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDurationStr(String(preset))}
                  className={`min-h-[42px] px-3 rounded-2xl border text-base font-mono-tabular font-semibold transition-all cursor-pointer touch-manipulation ${
                    active
                      ? 'bg-blue-600/25 border-blue-400/70 text-blue-200'
                      : 'bg-[#0F131C] border-white/12 text-[#D1D5DB] hover:bg-[#1B2231]'
                  }`}
                >
                  {preset}s
                </button>
              );
            })}
          </div>

          <input
            id="anim-clip-dur"
            type="number"
            inputMode="decimal"
            min={0.5}
            max={30}
            step={0.5}
            value={durationStr}
            placeholder={`Opcional (${DEFAULT_ANIMATION_DURATION}s)`}
            onChange={(e) => setDurationStr(e.target.value)}
            className="w-full min-h-[48px] rounded-2xl bg-[#0F131C] border border-white/15 px-3.5 text-base font-mono-tabular text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl bg-[#1C2230] border border-white/12 text-base font-semibold text-[#E5E7EB] hover:bg-[#252D3F] cursor-pointer touch-manipulation"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="min-h-[48px] px-4 rounded-xl bg-blue-600 text-base font-semibold text-white hover:bg-blue-500 cursor-pointer touch-manipulation"
          >
            {mode === 'edit' ? 'Guardar' : 'Crear'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
