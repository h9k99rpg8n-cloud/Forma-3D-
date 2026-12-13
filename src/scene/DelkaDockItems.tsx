import {
  ArrowLeft,
  Copy,
  LockOpen,
  Maximize2,
  Move,
  Pause,
  Play,
  RotateCw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {SceneObjectRecord, TransformToolMode} from '../types/forma';
import {normalizeDelkaFilterId} from './delkaCatalog';
import {PrimitiveIcon} from './PrimitiveIcon';

interface DelkaDockItemsProps {
  selectedObject: SceneObjectRecord;
  isLocked: boolean;
  activePanel: string | null;
  activeTool: TransformToolMode;
  dockButtonBase: string;
  onDeselect: () => void;
  onUnlockObject: (objectId: string) => void;
  onDuplicateObject: (objectId: string) => void;
  onRequestDeleteObject: (objectId: string) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onOpenFilters: () => void;
  onTogglePlaying: (objectId: string) => void;
  onToggleMuted: (objectId: string) => void;
  onOpenSceneList: () => void;
}

export function DelkaDockItems({
  selectedObject,
  isLocked,
  activePanel,
  activeTool,
  dockButtonBase,
  onDeselect,
  onUnlockObject,
  onDuplicateObject,
  onRequestDeleteObject,
  onSelectTransformGroup,
  onOpenFilters,
  onTogglePlaying,
  onToggleMuted,
  onOpenSceneList,
}: DelkaDockItemsProps) {
  const isVideo = selectedObject.kind === 'delka_3d';
  const isPlaying = selectedObject.delkaPlaying !== false;
  const isMuted = selectedObject.delkaMuted !== false;
  const activeFilter = normalizeDelkaFilterId(selectedObject.delkaFilter);
  const filtersOpen = activePanel === 'delka_filters';
  const lockedCls = isLocked ? 'opacity-35 cursor-not-allowed' : '';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onDeselect}
        aria-label="Volver y quitar selección"
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Volver</span>
      </button>

      {isLocked && (
        <button
          type="button"
          onClick={() => onUnlockObject(selectedObject.id)}
          aria-label={`Desbloquear ${selectedObject.name}`}
          className={`${dockButtonBase} bg-amber-500/15 text-amber-300 hover:bg-amber-500/25`}
        >
          <LockOpen className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">Desbloquear</span>
        </button>
      )}

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onSelectTransformGroup('move')}
        aria-label="Mover"
        aria-pressed={activeTool === 'move'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'move' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onSelectTransformGroup('rotate')}
        aria-label="Rotar"
        aria-pressed={activeTool === 'rotate'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'rotate' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onSelectTransformGroup('scale')}
        aria-label="Escalar"
        aria-pressed={activeTool === 'scale'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'scale' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Escalar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={onOpenFilters}
        aria-label="Filtros del Delka"
        aria-pressed={filtersOpen}
        className={`${dockButtonBase} relative ${lockedCls} ${
          filtersOpen
            ? 'bg-white/12 text-violet-300'
            : activeFilter !== 'none'
              ? 'bg-violet-500/15 text-violet-200 hover:bg-violet-500/22'
              : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Sparkles className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Filtros</span>
        {activeFilter !== 'none' && (
          <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-violet-400" aria-hidden="true" />
        )}
      </button>

      {isVideo && (
        <>
          <button
            type="button"
            onClick={() => onTogglePlaying(selectedObject.id)}
            aria-label={isPlaying ? 'Pausar video' : 'Reproducir video'}
            aria-pressed={isPlaying}
            className={`${dockButtonBase} ${
              isPlaying ? 'bg-white/10 text-sky-300' : 'text-white hover:bg-white/8'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <Play className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            )}
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
              {isPlaying ? 'Pausar' : 'Reproducir'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleMuted(selectedObject.id)}
            aria-label={isMuted ? 'Activar sonido' : 'Silenciar video'}
            aria-pressed={!isMuted}
            className={`${dockButtonBase} ${
              !isMuted ? 'bg-white/10 text-emerald-300' : 'text-white/80 hover:bg-white/8'
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <Volume2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            )}
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
              {isMuted ? 'Silencio' : 'Sonido'}
            </span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => onDuplicateObject(selectedObject.id)}
        aria-label={`Duplicar ${selectedObject.name}`}
        className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <Copy className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Duplicar</span>
      </button>

      <button
        type="button"
        disabled={isLocked}
        onClick={() => onRequestDeleteObject(selectedObject.id)}
        aria-label={`Eliminar ${selectedObject.name}`}
        className={`${dockButtonBase} ${lockedCls} text-rose-300 hover:bg-rose-500/15 active:scale-[0.95]`}
      >
        <Trash2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Eliminar</span>
      </button>

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label={`Objeto seleccionado: ${selectedObject.name}`}
        className={`${dockButtonBase} max-w-[96px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8 active:scale-[0.95]`}
      >
        <PrimitiveIcon kind={selectedObject.kind} className="w-[20px] h-[20px] text-white" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[78px]">
          {selectedObject.name}
        </span>
      </button>
    </div>
  );
}
