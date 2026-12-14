import {
  ArrowUpFromLine,
  Box,
  GitMerge,
  Maximize2,
  Move,
  RotateCw,
  Spline,
} from 'lucide-react';
import {
  SelectionSubMode,
  SubElementTarget,
  TransformToolMode,
} from '../types/forma';

export function SubModeDockItems(props: {
  subMode: Exclude<SelectionSubMode, 'object'>;
  activeTool: TransformToolMode;
  subTarget: SubElementTarget | null;
  extrudeActive: boolean;
  mergeActive: boolean;
  bevelActive: boolean;
  dockButtonBase: string;
  onSelectSubMode: (mode: SelectionSubMode) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onStartExtrude: () => void;
  onStartMerge: () => void;
  onStartBevel: () => void;
}) {
  const {
    subMode,
    activeTool,
    subTarget,
    extrudeActive,
    mergeActive,
    bevelActive,
    dockButtonBase,
    onSelectSubMode,
    onSelectTransformGroup,
    onStartExtrude,
    onStartMerge,
    onStartBevel,
  } = props;

  const isVertex = subMode === 'vertex';
  const isFace = subMode === 'face';
  const isEdge = subMode === 'edge';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={() => onSelectSubMode('object')}
        aria-label="Volver a modo Objeto"
        className={`${dockButtonBase} text-amber-300 hover:bg-white/8 active:scale-[0.95]`}
      >
        <Box className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Objeto</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTransformGroup('move')}
        aria-label="Mover"
        aria-pressed={activeTool === 'move'}
        className={`${dockButtonBase} ${
          activeTool === 'move' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      {!isVertex && (
        <>
          <button
            type="button"
            onClick={() => onSelectTransformGroup('rotate')}
            aria-label="Rotar"
            aria-pressed={activeTool === 'rotate'}
            className={`${dockButtonBase} ${
              activeTool === 'rotate' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTransformGroup('scale')}
            aria-label="Escalar"
            aria-pressed={activeTool === 'scale'}
            className={`${dockButtonBase} ${
              activeTool === 'scale' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
            }`}
          >
            <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Escalar</span>
          </button>
        </>
      )}

      {isFace && (
        <button
          type="button"
          onClick={onStartExtrude}
          disabled={subTarget?.type !== 'face'}
          aria-label="Extruir cara"
          aria-pressed={extrudeActive}
          className={`${dockButtonBase} ${
            subTarget?.type !== 'face'
              ? 'text-white/35 cursor-not-allowed'
              : extrudeActive
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
          }`}
        >
          <ArrowUpFromLine className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Extruir</span>
        </button>
      )}

      {isEdge && (
        <button
          type="button"
          onClick={onStartBevel}
          disabled={subTarget?.type !== 'edge'}
          aria-label="Biselar arista"
          aria-pressed={bevelActive}
          className={`${dockButtonBase} ${
            subTarget?.type !== 'edge'
              ? 'text-white/35 cursor-not-allowed'
              : bevelActive
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
          }`}
        >
          <Spline className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Biselar</span>
        </button>
      )}

      {isVertex && (
        <button
          type="button"
          onClick={onStartMerge}
          disabled={subTarget?.type !== 'vertex'}
          aria-label="Fusionar vértices"
          aria-pressed={mergeActive}
          className={`${dockButtonBase} ${
            subTarget?.type !== 'vertex'
              ? 'text-white/35 cursor-not-allowed'
              : mergeActive
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-white hover:bg-white/8 active:scale-[0.95]'
          }`}
        >
          <GitMerge className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Fusionar</span>
        </button>
      )}
    </div>
  );
}
