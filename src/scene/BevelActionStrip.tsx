import {Check, X} from 'lucide-react';
import {BevelSession} from './useEdgeBevelActions';

export function BevelActionStrip({
  session,
  onChangeBevel,
  onCommit,
  onCancel,
}: {
  session: BevelSession;
  onChangeBevel: (amount: number, segments?: number) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="rounded-2xl bg-[#141821]/95 border border-white/15 shadow-xl px-3.5 py-2.5 flex flex-col items-center gap-2 max-w-[94vw]">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-base font-semibold text-amber-300 whitespace-nowrap">
          Biselar
        </span>
        <input
          type="range"
          min={0}
          max={session.maxAmount}
          step={0.01}
          value={session.amount}
          aria-label="Cantidad de biselado"
          onChange={(e) => onChangeBevel(Number(e.target.value))}
          className="w-28 sm:w-36 accent-amber-400 cursor-pointer"
        />
        <input
          type="number"
          step={0.01}
          min={0}
          max={session.maxAmount}
          value={session.amount}
          aria-label="Valor numérico de biselado"
          onChange={(e) => {
            const v = Number.parseFloat(e.target.value);
            if (Number.isFinite(v)) onChangeBevel(v);
          }}
          className="w-[74px] min-h-[38px] rounded-xl bg-white/8 border border-white/12 px-2 text-center text-base font-mono-tabular text-[#F3F4F6] focus:outline-none focus:border-amber-400"
        />
        <div className="flex items-center rounded-xl bg-white/6 p-0.5 border border-white/10" aria-label="Pasos de redondeo">
          {[1, 2, 3].map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => onChangeBevel(session.amount, seg)}
              className={`min-h-[36px] min-w-[34px] px-2 rounded-lg text-base font-semibold cursor-pointer ${
                session.segments === seg ? 'bg-amber-500 text-[#0B0D12]' : 'text-[#D1D5DB]'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancelar biselado"
          className="min-h-[40px] px-3 rounded-xl bg-white/8 text-base font-semibold text-[#D1D5DB] hover:bg-white/15 flex items-center gap-1 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span>Cancelar</span>
        </button>
        <button
          type="button"
          onClick={onCommit}
          aria-label="Aplicar biselado"
          className="min-h-[40px] px-3.5 rounded-xl bg-amber-500 text-[#0B0D12] text-base font-bold hover:bg-amber-400 flex items-center gap-1 cursor-pointer"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>Aplicar</span>
        </button>
      </div>
      <p className="text-base text-white/75 text-center leading-snug">
        Arrastra sobre la figura o mueve el control para redondear
      </p>
    </div>
  );
}
