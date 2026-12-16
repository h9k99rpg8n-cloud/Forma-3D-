import {X} from 'lucide-react';
import {useEffect} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {PrimitiveKind} from '../types/forma';
import {PRIMITIVE_CATALOG} from './primitiveCatalog';
import {PrimitiveIcon} from './PrimitiveIcon';
import {stopSceneEventBleed} from './usePopoverHost';

interface AddPrimitiveSheetProps {
  open: boolean;
  onClose: () => void;
  onSelect: (kind: PrimitiveKind) => void;
}

export function AddPrimitiveSheet({
  open,
  onClose,
  onSelect,
}: AddPrimitiveSheetProps) {
  const {mounted, closing} = useAnimatedPresence(open, true, 150);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 touch-none ${
        closing ? 'pointer-events-none animate-forma-fade-out' : 'animate-forma-fade'
      }`}
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 0px), 6px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Agregar objeto"
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-sm overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-[#141821] border border-white/15 p-5 shadow-2xl touch-pan-y ${
          closing ? 'animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
        style={{
          maxHeight: 'calc(84dvh - max(env(safe-area-inset-top, 0px), 6px))',
          paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
        }}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-lg font-bold text-[#F3F4F6]">
            Agregar objeto
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {PRIMITIVE_CATALOG.map((item, idx) => {
            const isFullWidth =
              PRIMITIVE_CATALOG.length % 2 === 1 && idx === PRIMITIVE_CATALOG.length - 1;
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => onSelect(item.kind)}
                className={`min-h-[64px] rounded-2xl bg-[#1C2230] border border-white/10 px-3.5 py-3 flex items-center gap-3 text-left text-[#F3F4F6] hover:bg-[#242C3D] hover:border-blue-500/40 active:scale-[0.98] transition-all cursor-pointer ${
                  isFullWidth ? 'col-span-2' : ''
                }`}
              >
                <span className="w-10 h-10 rounded-xl bg-[#0F131D] border border-white/10 flex items-center justify-center shrink-0">
                  <PrimitiveIcon kind={item.kind} className="w-5 h-5 text-blue-400" />
                </span>
                <span className="text-base font-semibold leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
