import {FolderInput} from 'lucide-react';
import {OutlinerDragState} from './useOutlinerDragDrop';

export function OutlinerDragOverlay({drag}: {drag: OutlinerDragState | null}) {
  if (!drag) return null;

  const hasTarget = Boolean(drag.hoverDropId);

  return (
    <div
      aria-hidden="true"
      className="fixed z-50 pointer-events-none"
      style={{
        left: `${drag.clientX}px`,
        top: `${Math.max(24, drag.clientY - 38)}px`,
        transform: 'translate(-50%, -100%)',
      }}
    >
      <div
        className={`max-w-[260px] rounded-2xl border px-3.5 py-2 shadow-2xl backdrop-blur-md flex items-center gap-2 ${
          hasTarget
            ? 'bg-amber-500/95 border-amber-200 text-[#0B0D12]'
            : 'bg-[#1D2536]/95 border-white/20 text-[#F3F4F6]'
        }`}
      >
        <FolderInput className="w-4 h-4 shrink-0" />
        <div className="min-w-0">
          <p className="text-base font-semibold leading-tight truncate">{drag.objectName}</p>
          <p className="text-xs leading-tight truncate opacity-90">
            {hasTarget ? `Soltar en «${drag.hoverDropLabel}»` : 'Suelta sobre una carpeta'}
          </p>
        </div>
      </div>
    </div>
  );
}
