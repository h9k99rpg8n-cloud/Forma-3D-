import {ModalSheet} from '../components/ModalSheet';
import {UpdateReleaseInfo} from '../types/forma';

interface UpdateDetailsModalProps {
  release: UpdateReleaseInfo | null;
  open: boolean;
  mode?: 'pending' | 'installed';
  onUpdateNow: () => void;
  onLater: () => void;
}

export function UpdateDetailsModal({
  release,
  open,
  mode = 'pending',
  onUpdateNow,
  onLater,
}: UpdateDetailsModalProps) {
  if (!release) return null;

  const isInstalledNotice = mode === 'installed';

  return (
    <ModalSheet
      open={open}
      title={isInstalledNotice ? 'Actualización completada' : 'Nueva versión lista'}
      subtitle={`Versión ${release.version}`}
      onClose={onLater}
    >
      <div className="space-y-4">
        <p className="text-base text-[#D1D5DB] leading-relaxed">{release.summary}</p>

        {release.highlights.length > 0 && (
          <div className="rounded-2xl bg-[#0F131C] border border-white/10 p-4 space-y-2">
            <p className="text-base font-semibold text-[#9CA3AF]">Novedades</p>
            <ul className="space-y-2 text-base text-[#E5E7EB]">
              {release.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-blue-400 mt-1 text-xs" aria-hidden="true">
                    •
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isInstalledNotice ? (
          <button
            type="button"
            onClick={onLater}
            className="w-full min-h-[48px] px-4 rounded-xl bg-blue-600 text-white text-base font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer touch-manipulation"
          >
            Entendido
          </button>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onLater}
              className="min-h-[48px] px-4 rounded-xl border border-white/15 bg-[#1C2230] text-[#E5E7EB] text-base font-semibold hover:bg-[#232B3C] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer touch-manipulation"
            >
              Después
            </button>
            <button
              type="button"
              onClick={onUpdateNow}
              className="min-h-[48px] px-4 rounded-xl bg-blue-600 text-white text-base font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer touch-manipulation"
            >
              Actualizar ahora
            </button>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
