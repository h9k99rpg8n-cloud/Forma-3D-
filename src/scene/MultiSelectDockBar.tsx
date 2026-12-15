import {Box, Boxes, CheckSquare, Combine, Minimize2, Split, X} from 'lucide-react';

interface MultiSelectDockBarProps {
  selectedCount: number;
  dockButtonBase: string;
  onCreateGroup: () => void;
  onCreateModel: () => void;
  onJoinObjects: () => void;
  onUnifyObjects: () => void;
  onSeparateObject: () => void;
  onOpenSceneList: () => void;
  onCancel: () => void;
}

export function MultiSelectDockBar({
  selectedCount,
  dockButtonBase,
  onCreateGroup,
  onCreateModel,
  onJoinObjects,
  onUnifyObjects,
  onSeparateObject,
  onOpenSceneList,
  onCancel,
}: MultiSelectDockBarProps) {
  return (
    <div className="flex items-center gap-1 min-w-max px-1">
      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-400/30 text-amber-200 shrink-0">
        <CheckSquare className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
        <div className="text-left">
          <p className="text-[11px] font-semibold leading-tight whitespace-nowrap">
            Multiselección ({selectedCount})
          </p>
          <p className="text-[9.5px] text-amber-200/80 leading-tight whitespace-nowrap">
            Toca varios objetos en escena
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={selectedCount < 1}
        onClick={onCreateGroup}
        aria-label="Crear grupo con la selección"
        className={`${dockButtonBase} px-2.5 ${
          selectedCount >= 1
            ? 'bg-blue-600/25 border border-blue-400/40 text-blue-200 hover:bg-blue-600/35'
            : 'text-white/35 cursor-not-allowed'
        }`}
      >
        <Boxes className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">
          Crear grupo
        </span>
      </button>

      <button
        type="button"
        disabled={selectedCount < 1}
        onClick={onCreateModel}
        aria-label="Crear malla o modelo editable con la selección"
        className={`${dockButtonBase} px-2.5 ${
          selectedCount >= 2
            ? 'bg-violet-500/25 border border-violet-400/45 text-violet-200 hover:bg-violet-500/35'
            : selectedCount === 1
              ? 'text-white/55 hover:bg-white/8'
              : 'text-white/35 cursor-not-allowed'
        }`}
      >
        <Box className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">
          Crear modelo
        </span>
      </button>

      <button
        type="button"
        disabled={selectedCount < 1}
        onClick={onJoinObjects}
        aria-label="Unir objetos en uno solo"
        className={`${dockButtonBase} px-2.5 ${
          selectedCount >= 2
            ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30'
            : selectedCount === 1
              ? 'text-white/55 hover:bg-white/8'
              : 'text-white/35 cursor-not-allowed'
        }`}
      >
        <Combine className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Unir</span>
      </button>

      <button
        type="button"
        disabled={selectedCount < 1}
        onClick={onUnifyObjects}
        aria-label="Unificar vértices que se tocan"
        className={`${dockButtonBase} px-2.5 ${
          selectedCount >= 1
            ? 'bg-sky-500/20 border border-sky-400/40 text-sky-200 hover:bg-sky-500/30'
            : 'text-white/35 cursor-not-allowed'
        }`}
      >
        <Minimize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Unificar</span>
      </button>

      <button
        type="button"
        disabled={selectedCount < 1}
        onClick={onSeparateObject}
        aria-label="Separar objeto"
        className={`${dockButtonBase} px-2.5 ${
          selectedCount === 1
            ? 'bg-amber-500/20 border border-amber-400/45 text-amber-200 hover:bg-amber-500/30'
            : selectedCount > 1
              ? 'text-white/55 hover:bg-white/8'
              : 'text-white/35 cursor-not-allowed'
        }`}
      >
        <Split className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Separar</span>
      </button>

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label="Abrir Escena"
        className={`${dockButtonBase} text-white hover:bg-white/8`}
      >
        <span className="text-[11px] font-semibold leading-tight whitespace-nowrap">Escena</span>
      </button>

      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancelar multiselección"
        className={`${dockButtonBase} text-[#D1D5DB] hover:bg-white/10`}
      >
        <X className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cancelar</span>
      </button>
    </div>
  );
}
