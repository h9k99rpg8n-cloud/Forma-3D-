import {Check, CloudFog, Droplets, Sparkles, Waves, X} from 'lucide-react';
import {CSSProperties, useEffect} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {DelkaFilterId, SceneObjectRecord} from '../types/forma';
import {
  DELKA_FILTER_OPTIONS,
  isDelkaKind,
  normalizeDelkaFilterId,
} from './delkaCatalog';
import {isCameraKind} from './sceneCameraCatalog';
import {stopSceneEventBleed} from './usePopoverHost';

interface DelkaFilterPopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onSelectFilter: (objectId: string, filterId: DelkaFilterId) => void;
}

function renderFilterIcon(filterId: DelkaFilterId, active: boolean) {
  const color = active ? 'text-violet-300' : 'text-[#D1D5DB]';
  switch (filterId) {
    case 'fog':
      return <CloudFog className={`w-5 h-5 ${color}`} aria-hidden="true" />;
    case 'blur':
      return <Droplets className={`w-5 h-5 ${color}`} aria-hidden="true" />;
    case 'distort':
      return <Waves className={`w-5 h-5 ${color}`} aria-hidden="true" />;
    case 'none':
    default:
      return <Sparkles className={`w-5 h-5 ${color}`} aria-hidden="true" />;
  }
}

const FILTER_GRADIENTS: Record<DelkaFilterId, string> = {
  none: 'bg-gradient-to-br from-slate-600/35 via-[#181F2D] to-slate-900/95',
  fog: 'bg-gradient-to-br from-sky-400/35 via-[#1A263A] to-indigo-950/95',
  blur: 'bg-gradient-to-br from-violet-500/35 via-[#221A36] to-fuchsia-950/95',
  distort: 'bg-gradient-to-br from-cyan-400/35 via-[#182738] to-amber-900/80',
};

const ICON_BACKDROPS: Record<DelkaFilterId, string> = {
  none: 'bg-gradient-to-br from-slate-500/30 to-slate-800/70',
  fog: 'bg-gradient-to-br from-sky-400/30 to-indigo-600/40',
  blur: 'bg-gradient-to-br from-violet-400/30 to-fuchsia-600/40',
  distort: 'bg-gradient-to-br from-cyan-400/30 to-amber-500/40',
};

export function DelkaFilterPopover({
  open,
  selectedObject,
  onClose,
  onSelectFilter,
}: DelkaFilterPopoverProps) {
  const isCam = Boolean(selectedObject && isCameraKind(selectedObject.kind));
  const isOpen = Boolean(open && selectedObject && (isDelkaKind(selectedObject.kind) || isCam));
  const {mounted, closing, latestData: activeObj} = useAnimatedPresence(isOpen, selectedObject, 150);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !activeObj) return null;

  const activeFilter = normalizeDelkaFilterId(
    isCameraKind(activeObj.kind) ? activeObj.cameraFilter : activeObj.delkaFilter
  );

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
        aria-label={`Filtros de ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{'--popover-max': '500px'} as CSSProperties}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-2.5 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                Filtros · {activeObj.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar filtros"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            role="radiogroup"
            aria-label="Filtros disponibles"
          >
            {DELKA_FILTER_OPTIONS.map((option) => {
              const isSelected = activeFilter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectFilter(activeObj.id, option.id)}
                  className={`min-w-0 min-h-[78px] rounded-2xl p-2.5 border flex flex-col items-center justify-between gap-1.5 transition-all cursor-pointer touch-manipulation overflow-hidden ${
                    FILTER_GRADIENTS[option.id]
                  } ${
                    isSelected
                      ? 'border-violet-400/90 ring-1 ring-violet-400/45 shadow-lg'
                      : 'border-white/12 hover:border-white/30 active:scale-[0.97]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="w-4 h-4" aria-hidden="true" />
                    <span
                      className={`w-9 h-9 rounded-full border border-white/15 flex items-center justify-center ${ICON_BACKDROPS[option.id]}`}
                    >
                      {renderFilterIcon(option.id, isSelected)}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        isSelected
                          ? 'bg-violet-500 border-violet-300 text-white'
                          : 'bg-[#0F131D]/80 border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="w-2.5 h-2.5" strokeWidth={3} />
                    </span>
                  </div>
                  <span className="w-full text-center text-base font-semibold text-[#F3F4F6] truncate leading-tight">
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
