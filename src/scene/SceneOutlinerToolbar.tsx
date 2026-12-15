import {Box, Boxes, CheckSquare, FolderPlus, X} from 'lucide-react';

interface SceneOutlinerToolbarProps {
  panelSize: number;
  multiSelectActive: boolean;
  selectedCount: number;
  onPanelSizeChange: (nextSize: number) => void;
  onCreateFolder: () => void;
  onToggleMultiSelect: () => void;
  onCreateGroupFromSelection: () => void;
  onCreateModelFromSelection: () => void;
}

export function SceneOutlinerToolbar({
  panelSize,
  multiSelectActive,
  selectedCount,
  onPanelSizeChange,
  onCreateFolder,
  onToggleMultiSelect,
  onCreateGroupFromSelection,
  onCreateModelFromSelection,
}: SceneOutlinerToolbarProps) {
  return (
    <div className="px-3.5 py-2.5 border-b border-white/10 space-y-2.5 shrink-0 bg-[#11151E]">
      <div className="flex items-center gap-2.5">
        <span className="text-[11px] font-semibold text-[#9CA3AF] shrink-0">Tamaño</span>
        <span className="text-[10px] text-[#6B7280] shrink-0">Chico</span>
        <input
          type="range"
          min={36}
          max={84}
          step={2}
          value={panelSize}
          aria-label="Tamaño del menú de Escena"
          onChange={(e) => onPanelSizeChange(Number(e.target.value))}
          className="flex-1 accent-blue-500 h-2 cursor-pointer"
        />
        <span className="text-[10px] text-[#6B7280] shrink-0">Grande</span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onCreateFolder}
          className="min-h-[38px] px-3 rounded-xl bg-[#181E2B] border border-white/12 hover:border-amber-400/45 text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 cursor-pointer forma-press"
        >
          <FolderPlus className="w-4 h-4 text-amber-300" aria-hidden="true" />
          <span>Nueva carpeta</span>
        </button>

        <button
          type="button"
          onClick={onToggleMultiSelect}
          aria-pressed={multiSelectActive}
          className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer forma-press ${
            multiSelectActive
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
              : 'bg-[#181E2B] border-white/12 hover:border-white/25 text-[#F3F4F6]'
          }`}
        >
          {multiSelectActive ? (
            <X className="w-4 h-4" aria-hidden="true" />
          ) : (
            <CheckSquare className="w-4 h-4 text-blue-400" aria-hidden="true" />
          )}
          <span>{multiSelectActive ? 'Salir multiselección' : 'Seleccionar varios'}</span>
        </button>

        {multiSelectActive && (
          <>
            <button
              type="button"
              disabled={selectedCount < 1}
              onClick={onCreateGroupFromSelection}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer forma-press ${
                selectedCount >= 1
                  ? 'bg-blue-600 border-blue-400/50 text-white hover:bg-blue-500'
                  : 'bg-[#12161F] border-white/8 text-white/35 cursor-not-allowed'
              }`}
            >
              <Boxes className="w-4 h-4" aria-hidden="true" />
              <span>Crear grupo ({selectedCount})</span>
            </button>

            <button
              type="button"
              disabled={selectedCount < 2}
              onClick={onCreateModelFromSelection}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer forma-press ${
                selectedCount >= 2
                  ? 'bg-violet-600 border-violet-400/50 text-white hover:bg-violet-500'
                  : 'bg-[#12161F] border-white/8 text-white/35 cursor-not-allowed'
              }`}
            >
              <Box className="w-4 h-4" aria-hidden="true" />
              <span>Crear modelo ({selectedCount})</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
