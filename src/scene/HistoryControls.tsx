import {History, Redo2, Undo2} from 'lucide-react';
import {PointerEvent, TouchEvent, useEffect} from 'react';

interface HistoryControlsProps {
  canUndo: boolean;
  canRedo: boolean;
  historyStepsCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
}

export function HistoryControls({
  canUndo,
  canRedo,
  historyStepsCount,
  onUndo,
  onRedo,
  onOpenHistory,
}: HistoryControlsProps) {
  const stopEventLeak = (
    e: PointerEvent<HTMLElement> | TouchEvent<HTMLElement>
  ) => {
    e.stopPropagation();
  };

  return (
    <div
      className="pointer-events-auto flex items-center gap-1.5"
      onPointerDown={stopEventLeak}
      onTouchStart={stopEventLeak}
    >
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Deshacer"
        className={`min-h-[44px] px-2.5 rounded-2xl border shadow-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap touch-manipulation ${
          canUndo
            ? 'bg-[#141821]/92 border-white/20 text-[#F3F4F6] hover:bg-[#1E2534] active:scale-[0.96] cursor-pointer'
            : 'bg-[#141821]/60 border-white/10 text-[#6B7280] opacity-55 cursor-not-allowed'
        }`}
      >
        <Undo2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Deshacer</span>
      </button>

      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Rehacer"
        className={`min-h-[44px] px-2.5 rounded-2xl border shadow-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap touch-manipulation ${
          canRedo
            ? 'bg-[#141821]/92 border-white/20 text-[#F3F4F6] hover:bg-[#1E2534] active:scale-[0.96] cursor-pointer'
            : 'bg-[#141821]/60 border-white/10 text-[#6B7280] opacity-55 cursor-not-allowed'
        }`}
      >
        <Redo2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Rehacer</span>
      </button>

      <button
        type="button"
        onClick={onOpenHistory}
        aria-label={`Historial (${historyStepsCount})`}
        className="min-h-[44px] px-2.5 rounded-2xl bg-[#141821]/92 border border-white/20 shadow-xl text-xs font-semibold text-[#F3F4F6] flex items-center justify-center gap-1.5 hover:bg-[#1E2534] active:scale-[0.96] transition-all whitespace-nowrap cursor-pointer touch-manipulation"
      >
        <History className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Historial</span>
      </button>
    </div>
  );
}

export function HistoryNoticeToast({message}: {message: string | null}) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1.5 rounded-xl bg-[#141821]/95 border border-white/15 text-base font-medium text-[#E5E7EB] shadow-lg truncate animate-forma-fade"
      style={{
        top: 'calc(max(env(safe-area-inset-top, 0px), 12px) + 4.35rem)',
        maxWidth: 'calc(100vw - 1.5rem - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))',
      }}
    >
      {message}
    </div>
  );
}

function isEditableElementFocused(): boolean {
  const activeEl = document.activeElement as HTMLElement | null;
  if (!activeEl) return false;
  const tag = activeEl.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    activeEl.isContentEditable
  );
}

export function useHistoryKeyboardShortcuts(params: {
  enabled: boolean;
  onUndo: () => void;
  onRedo: () => void;
}) {
  const {enabled, onUndo, onRedo} = params;

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElementFocused()) return;
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (e.key.toLowerCase() !== 'z') return;

      e.preventDefault();
      if (e.shiftKey) {
        onRedo();
      } else {
        onUndo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onUndo, onRedo]);
}
