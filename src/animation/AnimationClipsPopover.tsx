import {Check, Film, Pencil, Plus, Trash2} from 'lucide-react';
import {useState} from 'react';
import {ModalSheet} from '../components/ModalSheet';
import {AnimationClipRecord} from '../types/forma';

interface AnimationClipsPopoverProps {
  open: boolean;
  animations: AnimationClipRecord[];
  activeAnimationId: string | null;
  onClose: () => void;
  onSelect: (clipId: string) => void;
  onOpenCreate: () => void;
  onEditClip: (clip: AnimationClipRecord) => void;
  onDeleteClip: (clipId: string) => void;
}

export function AnimationClipsPopover({
  open,
  animations,
  activeAnimationId,
  onClose,
  onSelect,
  onOpenCreate,
  onEditClip,
  onDeleteClip,
}: AnimationClipsPopoverProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const countClipKeyframes = (clip: AnimationClipRecord): number => {
    let total = 0;
    for (const list of Object.values(clip.tracks)) total += list.length;
    return total;
  };

  return (
    <ModalSheet
      open={open}
      title="Animaciones del proyecto"
      subtitle="Cambia entre clips o agrega uno nuevo"
      onClose={() => {
        setConfirmDeleteId(null);
        onClose();
      }}
    >
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            setConfirmDeleteId(null);
            onClose();
            onOpenCreate();
          }}
          className="w-full min-h-[48px] px-4 rounded-xl bg-blue-600 text-white text-base font-semibold flex items-center justify-center gap-2 hover:bg-blue-500 active:scale-[0.98] transition-all cursor-pointer touch-manipulation"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Nueva animación</span>
        </button>

        {animations.length === 0 ? (
          <div className="rounded-2xl bg-[#0F131C] border border-white/10 p-5 text-center space-y-1">
            <p className="text-base font-semibold text-[#E5E7EB]">
              Aún no hay animaciones
            </p>
            <p className="text-base text-[#9CA3AF]">
              Toca «Nueva animación» para empezar.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[45dvh] overflow-y-auto no-scrollbar">
            {animations.map((clip) => {
              const active = clip.id === activeAnimationId;
              const kfCount = countClipKeyframes(clip);
              const confirming = confirmDeleteId === clip.id;

              return (
                <div
                  key={clip.id}
                  className={`rounded-2xl border p-3 transition-colors ${
                    active
                      ? 'bg-blue-600/18 border-blue-400/60'
                      : 'bg-[#0F131C] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        onSelect(clip.id);
                        onClose();
                      }}
                      className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer touch-manipulation"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          active ? 'bg-blue-600 text-white' : 'bg-white/6 text-[#9CA3AF]'
                        }`}
                      >
                        {active ? <Check className="w-4 h-4" /> : <Film className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#F3F4F6] truncate">
                          {clip.name}
                        </p>
                        <p className="text-base text-[#9CA3AF] font-mono-tabular truncate">
                          {clip.duration}s · {kfCount} {kfCount === 1 ? 'keyframe' : 'keyframes'}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onClose();
                          onEditClip(clip);
                        }}
                        aria-label={`Editar ${clip.name}`}
                        className="w-10 h-10 rounded-xl bg-white/6 text-[#D1D5DB] hover:bg-white/12 flex items-center justify-center cursor-pointer touch-manipulation"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(confirming ? null : clip.id)}
                        aria-label={`Eliminar ${clip.name}`}
                        className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-300 hover:bg-rose-500/22 flex items-center justify-center cursor-pointer touch-manipulation"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {confirming && (
                    <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className="text-base text-rose-200">¿Eliminar clip?</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[40px] px-3 rounded-xl bg-white/8 text-base font-medium text-[#E5E7EB] cursor-pointer"
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteClip(clip.id);
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-rose-600 text-base font-semibold text-white cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
