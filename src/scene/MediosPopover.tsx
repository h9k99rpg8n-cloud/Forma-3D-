import {Film, Image as ImageIcon, Loader2, X} from 'lucide-react';
import {ChangeEvent, CSSProperties, useEffect, useRef} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {stopSceneEventBleed} from './usePopoverHost';

interface MediosPopoverProps {
  open: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onImportDelkaPhoto: (file: File) => Promise<boolean>;
  onImportDelkaVideo: (file: File) => Promise<boolean>;
  onClearError: () => void;
}

export function MediosPopover({
  open,
  busy,
  error,
  onClose,
  onImportDelkaPhoto,
  onImportDelkaVideo,
  onClearError,
}: MediosPopoverProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const {mounted, closing} = useAnimatedPresence(open, true, 150);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!mounted) return null;

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ok = await onImportDelkaPhoto(file);
    if (ok) onClose();
  };

  const handleVideoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ok = await onImportDelkaVideo(file);
    if (ok) onClose();
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-transparent touch-none ${closing ? 'pointer-events-none' : ''}`}
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          if (!busy) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label="Medios"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{'--popover-max': '340px'} as CSSProperties}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-2.5 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-[#F3F4F6] leading-tight">
                Medios
              </p>
              <p className="text-base text-[#9CA3AF] truncate">
                Pósters planos en tu escena
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Cerrar Medios"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*,.heic,.heif,.png,.jpg,.jpeg,.webp,.avif"
            className="hidden"
            onChange={(e) => void handlePhotoChange(e)}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*,.mp4,.mov,.m4v,.webm"
            className="hidden"
            onChange={(e) => void handleVideoChange(e)}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onClearError();
                photoInputRef.current?.click();
              }}
              className="min-h-[80px] rounded-xl bg-[#1C2230] border border-white/10 px-3 py-2.5 flex flex-col items-center justify-center gap-1.5 text-center text-[#F3F4F6] hover:bg-[#242C3D] hover:border-violet-400/50 forma-press disabled:opacity-50 cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-400/30 flex items-center justify-center">
                <ImageIcon className="w-4 h-4 text-violet-300" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold leading-tight">Delka 2D</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onClearError();
                videoInputRef.current?.click();
              }}
              className="min-h-[80px] rounded-xl bg-[#1C2230] border border-white/10 px-3 py-2.5 flex flex-col items-center justify-center gap-1.5 text-center text-[#F3F4F6] hover:bg-[#242C3D] hover:border-sky-400/50 forma-press disabled:opacity-50 cursor-pointer"
            >
              <span className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
                <Film className="w-4 h-4 text-sky-300" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold leading-tight">Delka 3D</span>
            </button>
          </div>

          {busy && (
            <div className="rounded-xl bg-[#0F131D] border border-white/10 px-3 py-2 flex items-center gap-2 text-base text-sky-300">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>Preparando Delka para la escena…</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-400/35 px-3 py-2 text-base text-rose-200 flex items-start justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={onClearError}
                aria-label="Ocultar aviso"
                className="text-rose-200/80 hover:text-white shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
