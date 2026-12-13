import {ArrowUpCircle} from 'lucide-react';
import {UpdateReleaseInfo} from '../types/forma';

interface UpdateEventBannerProps {
  release: UpdateReleaseInfo;
  onView: () => void;
}

export function UpdateEventBanner({release, onView}: UpdateEventBannerProps) {
  return (
    <section
      aria-live="polite"
      className="rounded-2xl border border-amber-500/30 bg-[#171C28] px-4 py-3.5 flex items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3 min-w-0">
        <ArrowUpCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-base font-semibold text-[#F3F4F6] truncate">
            Nueva versión {release.version} lista
          </p>
          <p className="text-base text-[#9CA3AF] truncate leading-snug">
            {release.summary}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onView}
        className="min-h-[44px] px-4 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-400/30 text-base font-semibold hover:bg-amber-500/25 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
      >
        Ver novedades
      </button>
    </section>
  );
}
