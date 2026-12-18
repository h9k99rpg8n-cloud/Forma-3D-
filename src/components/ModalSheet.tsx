import {X} from 'lucide-react';
import {ReactNode, useEffect, useState} from 'react';
import {useAnimatedPresence} from './useAnimatedPresence';

interface ModalSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function ModalSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
}: ModalSheetProps) {
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const {mounted, closing} = useAnimatedPresence(open, true, 150);

  useEffect(() => {
    if (!mounted) return;

    const scrollY = window.scrollY;
    const prevStyles = {
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
      htmlOverflow: document.documentElement.style.overflow,
    };

    document.documentElement.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';

    const syncViewport = () => {
      setViewportHeight(window.visualViewport?.height ?? window.innerHeight);
    };
    syncViewport();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.visualViewport?.addEventListener('resize', syncViewport);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      document.documentElement.style.overflow = prevStyles.htmlOverflow;
      document.body.style.position = prevStyles.position;
      document.body.style.top = prevStyles.top;
      document.body.style.left = prevStyles.left;
      document.body.style.right = prevStyles.right;
      document.body.style.width = prevStyles.width;
      document.body.style.overflow = prevStyles.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [mounted, open, onClose]);

  if (!mounted) return null;

  const sheetMaxHeight = viewportHeight
    ? `calc(${Math.round(viewportHeight)}px - calc(max(env(safe-area-inset-top, 0px), 12px) + 12px) - 0.75rem)`
    : 'calc(100dvh - calc(max(env(safe-area-inset-top, 0px), 12px) + 12px) - 0.75rem)';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 touch-none ${
        closing ? 'pointer-events-none animate-forma-fade-out' : 'animate-forma-fade'
      }`}
      style={{
        paddingTop: 'calc(max(env(safe-area-inset-top, 0px), 12px) + 6px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#141925] border border-white/12 p-5 sm:p-6 shadow-2xl overflow-y-auto overscroll-contain touch-pan-y ${
          closing ? 'animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
        style={{
          maxHeight: sheetMaxHeight,
          paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#F3F4F6] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-base text-[#9CA3AF] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
