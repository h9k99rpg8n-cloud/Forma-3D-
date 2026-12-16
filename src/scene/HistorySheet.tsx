import {Check, Flag, History, X} from 'lucide-react';
import {PointerEvent, TouchEvent, useEffect, useRef} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {HistoryEntry} from './historyCommands';
import {MAX_HISTORY_STEPS} from './sceneHistory';

interface HistorySheetProps {
  open: boolean;
  entries: HistoryEntry[];
  cursor: number;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

export function HistorySheet({
  open,
  entries,
  cursor,
  onClose,
  onSelectIndex,
}: HistorySheetProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastDx: number;
    lastDy: number;
    isWide: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const {mounted, closing} = useAnimatedPresence(open, true, 150);
  if (!mounted) return null;

  const stopCanvasBleed = (
    e: PointerEvent<HTMLElement> | TouchEvent<HTMLElement>
  ) => {
    e.stopPropagation();
  };

  const handleHeaderPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      lastDy: 0,
      isWide: window.innerWidth >= 768,
    };
  };

  const handleHeaderPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId || !sheetRef.current) return;
    e.stopPropagation();
    const dx = Math.max(0, e.clientX - state.startX);
    const dy = Math.max(0, e.clientY - state.startY);
    state.lastDx = dx;
    state.lastDy = dy;
    sheetRef.current.style.transition = 'none';
    sheetRef.current.style.transform = state.isWide
      ? `translate3d(${dx}px, 0, 0)`
      : `translate3d(0, ${dy}px, 0)`;
  };

  const finishHeaderDrag = (
    e: PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (sheetRef.current) {
      sheetRef.current.style.transition = '';
      sheetRef.current.style.transform = '';
    }
    if (cancelled) return;
    const thresholdMet = state.isWide ? state.lastDx > 64 : state.lastDy > 60;
    if (thresholdMet) {
      onClose();
    }
  };

  const orderedEntries = entries
    .map((entry, index) => ({entry, index}))
    .reverse();

  const recordedCount = Math.max(0, entries.length - 1);

  return (
    <div
      className={`fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end bg-black/35 touch-none ${
        closing ? 'pointer-events-none animate-forma-fade-out' : 'animate-forma-fade'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Historial de acciones"
      onPointerDown={stopCanvasBleed}
      onTouchStart={stopCanvasBleed}
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        className={`w-full md:w-[min(348px,calc(100vw-env(safe-area-inset-left,0px)-0.75rem))] max-h-[54dvh] md:max-h-none md:h-full rounded-t-3xl md:rounded-l-3xl md:rounded-tr-none bg-[#141821] border-t md:border-t-0 md:border-l border-white/15 shadow-2xl flex flex-col transition-transform duration-200 touch-pan-y ${
          closing ? 'animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
        style={{
          paddingTop: 'max(env(safe-area-inset-top, 0px), 4px)',
          paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}
        onPointerDown={stopCanvasBleed}
        onTouchStart={stopCanvasBleed}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0 touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={handleHeaderPointerDown}
          onPointerMove={handleHeaderPointerMove}
          onPointerUp={(e) => finishHeaderDrag(e, false)}
          onPointerCancel={(e) => finishHeaderDrag(e, true)}
        >
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5 md:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <History className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                  Historial
                </h2>
                <p className="text-base font-mono-tabular text-[#9CA3AF]">
                  {recordedCount}/{MAX_HISTORY_STEPS} pasos en esta sesión
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Historial"
              className="min-w-[44px] min-h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 active:scale-[0.95] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scroll-anchored px-3.5 py-3 space-y-2 touch-pan-y">
          {recordedCount === 0 && (
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 px-4 py-3 text-center mb-2">
              <p className="text-base text-[#9CA3AF]">
                Todavía no hay cambios recientes. Agrega, transforma, ajusta luces u oculta un objeto.
              </p>
            </div>
          )}

          {orderedEntries.map(({entry, index}) => {
            const isCurrent = index === cursor;
            const isFuture = index > cursor;
            const isBase = entry.actionType === 'base';

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectIndex(index)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`w-full min-h-[50px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all active:scale-[0.99] cursor-pointer touch-manipulation ${
                  isCurrent
                    ? 'bg-blue-600/20 border-blue-400/70 text-white shadow-sm'
                    : isFuture
                      ? 'bg-[#121620] border-white/10 text-[#9CA3AF] opacity-60 hover:opacity-85'
                      : 'bg-[#181E2B] border-white/10 text-[#E5E7EB] hover:bg-[#1E2534]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-blue-500/25 text-blue-300'
                        : 'bg-white/5 text-[#9CA3AF]'
                    }`}
                  >
                    {isCurrent ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : isBase ? (
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <span className="text-base font-mono-tabular">
                        {index}
                      </span>
                    )}
                  </span>

                  <span className="text-base font-medium truncate">
                    {entry.label}
                  </span>
                </div>

                {isCurrent ? (
                  <span className="text-base font-semibold text-blue-300 shrink-0">
                    Actual
                  </span>
                ) : isFuture ? (
                  <span className="text-base text-[#9CA3AF] shrink-0">
                    Deshecho
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
