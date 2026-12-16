import {Palette, Puzzle, Scissors, X} from 'lucide-react';
import {useEffect} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {SceneObjectRecord} from '../types/forma';
import {SeparateMode} from './meshSeparateOps';
import {stopSceneEventBleed} from './usePopoverHost';

interface SeparateOptionsPopoverProps {
  open: boolean;
  targetObject: SceneObjectRecord | null;
  onClose: () => void;
  onSelectMode: (mode: SeparateMode) => void;
}

const SEPARATE_MODES: Array<{
  id: SeparateMode;
  label: string;
  desc: string;
  Icon: typeof Puzzle;
}> = [
  {
    id: 'loose',
    label: 'Por piezas sueltas',
    desc: 'Cada isla desconectada vuelve a ser un objeto independiente',
    Icon: Puzzle,
  },
  {
    id: 'selection',
    label: 'Por selección',
    desc: 'Toca las caras que quieres extraer a otro objeto',
    Icon: Scissors,
  },
  {
    id: 'material',
    label: 'Por material',
    desc: 'Separa el modelo agrupando caras de igual color o material',
    Icon: Palette,
  },
];

export function SeparateOptionsPopover({
  open,
  targetObject,
  onClose,
  onSelectMode,
}: SeparateOptionsPopoverProps) {
  const isOpen = Boolean(open && targetObject);
  const {mounted, closing, latestData: activeObj} = useAnimatedPresence(isOpen, targetObject, 150);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !activeObj) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-transparent touch-none ${closing ? 'pointer-events-none' : ''}`}
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`Separar ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-2.5 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
              Separar · {activeObj.name}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar opciones de separar"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1.5">
            {SEPARATE_MODES.map(({id, label, desc, Icon}) => (
              <button
                key={id}
                type="button"
                onClick={() => onSelectMode(id)}
                className="w-full min-h-[54px] rounded-xl bg-[#181E2B] hover:bg-[#1E2638] border border-white/10 px-3 py-2 flex items-center gap-3 text-left transition-colors forma-press cursor-pointer touch-manipulation"
              >
                <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-amber-300" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-[#F3F4F6] leading-snug">{label}</p>
                  <p className="text-base text-[#9CA3AF] leading-snug">{desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
