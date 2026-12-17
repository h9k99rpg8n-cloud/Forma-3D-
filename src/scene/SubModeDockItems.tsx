import {
  ArrowLeftRight,
  ArrowUpFromLine,
  Box,
  Columns2,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  Maximize2,
  Move,
  PaintBucket,
  RotateCw,
  ScissorsLineDashed,
  ShieldCheck,
  Spline,
  SquareDot,
} from 'lucide-react';
import {SelectionSubMode, SubElementTarget, TransformToolMode} from '../types/forma';
import {SubToolControls} from './useSubToolActions';

export function SubModeDockItems(props: {
  subMode: Exclude<SelectionSubMode, 'object'>;
  activeTool: TransformToolMode;
  subTarget: SubElementTarget | null;
  extrudeActive: boolean;
  mergeActive: boolean;
  bevelActive: boolean;
  subTools: SubToolControls;
  dockButtonBase: string;
  onSelectSubMode: (mode: SelectionSubMode) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onStartExtrude: () => void;
  onStartMerge: () => void;
  onStartBevel: () => void;
}) {
  const {
    subMode, activeTool, subTarget, extrudeActive, mergeActive, bevelActive, subTools, dockButtonBase,
    onSelectSubMode, onSelectTransformGroup, onStartExtrude, onStartMerge, onStartBevel,
  } = props;

  const isVertex = subMode === 'vertex';
  const isFace = subMode === 'face';
  const isEdge = subMode === 'edge';
  const activeKind = subTools.sliderSession?.kind ?? subTools.pickSession?.kind ?? null;

  const btnCls = (enabled: boolean, active: boolean) =>
    `${dockButtonBase} ${
      !enabled ? 'text-white/35 cursor-not-allowed' : active ? 'bg-amber-500/20 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
    }`;

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button type="button" onClick={() => onSelectSubMode('object')} aria-label="Volver a modo Objeto" className={`${dockButtonBase} text-amber-300 hover:bg-white/8 active:scale-[0.95]`}>
        <Box className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Objeto</span>
      </button>

      <button type="button" onClick={() => onSelectTransformGroup('move')} aria-label="Mover" aria-pressed={activeTool === 'move'} className={`${dockButtonBase} ${activeTool === 'move' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'}`}>
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      {!isVertex && (
        <>
          <button type="button" onClick={() => onSelectTransformGroup('rotate')} aria-label="Rotar" aria-pressed={activeTool === 'rotate'} className={`${dockButtonBase} ${activeTool === 'rotate' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'}`}>
            <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
          </button>
          <button type="button" onClick={() => onSelectTransformGroup('scale')} aria-label="Escalar" aria-pressed={activeTool === 'scale'} className={`${dockButtonBase} ${activeTool === 'scale' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'}`}>
            <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Escalar</span>
          </button>
        </>
      )}

      {isFace && (
        <>
          <button type="button" onClick={onStartExtrude} disabled={subTarget?.type !== 'face'} aria-label="Extruir cara" aria-pressed={extrudeActive} className={btnCls(subTarget?.type === 'face', extrudeActive)}>
            <ArrowUpFromLine className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Extruir</span>
          </button>
          <button type="button" onClick={subTools.onStartInset} disabled={subTarget?.type !== 'face'} aria-label="Insertar cara" aria-pressed={activeKind === 'inset'} className={btnCls(subTarget?.type === 'face', activeKind === 'inset')}>
            <SquareDot className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Insertar cara</span>
          </button>
          <button type="button" onClick={subTools.onStartBridgeFace} disabled={subTarget?.type !== 'face'} aria-label="Puente de caras" aria-pressed={activeKind === 'bridgeFace'} className={btnCls(subTarget?.type === 'face', activeKind === 'bridgeFace')}>
            <Columns2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Puente</span>
          </button>
          <button type="button" onClick={subTools.onFillHoles} aria-label="Rellenar huecos" className={`${dockButtonBase} text-white hover:bg-white/8 active:scale-[0.95]`}>
            <PaintBucket className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rellenar</span>
          </button>
        </>
      )}

      {isEdge && (
        <>
          <button type="button" onClick={onStartBevel} disabled={subTarget?.type !== 'edge'} aria-label="Biselar arista" aria-pressed={bevelActive} className={btnCls(subTarget?.type === 'edge', bevelActive)}>
            <Spline className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Biselar</span>
          </button>
          <button type="button" onClick={subTools.onStartLoopCut} disabled={subTarget?.type !== 'edge'} aria-label="Corte en bucle" aria-pressed={activeKind === 'loopCut'} className={btnCls(subTarget?.type === 'edge', activeKind === 'loopCut')}>
            <ScissorsLineDashed className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Corte bucle</span>
          </button>
          <button type="button" onClick={subTools.onStartSlideEdge} disabled={subTarget?.type !== 'edge'} aria-label="Deslizar arista" aria-pressed={activeKind === 'slideEdge'} className={btnCls(subTarget?.type === 'edge', activeKind === 'slideEdge')}>
            <ArrowLeftRight className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Deslizar</span>
          </button>
          <button type="button" onClick={subTools.onStartBridgeEdge} disabled={subTarget?.type !== 'edge'} aria-label="Puente de aristas" aria-pressed={activeKind === 'bridgeEdge'} className={btnCls(subTarget?.type === 'edge', activeKind === 'bridgeEdge')}>
            <GitBranch className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Puente</span>
          </button>
          <button type="button" onClick={subTools.onStartCreaseEdge} disabled={subTarget?.type !== 'edge'} aria-label="Pliegue de arista" aria-pressed={activeKind === 'crease'} className={btnCls(subTarget?.type === 'edge', activeKind === 'crease')}>
            <ShieldCheck className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Pliegue</span>
          </button>
        </>
      )}

      {isVertex && (
        <>
          <button type="button" onClick={onStartMerge} disabled={subTarget?.type !== 'vertex'} aria-label="Fusionar vértices" aria-pressed={mergeActive} className={btnCls(subTarget?.type === 'vertex', mergeActive)}>
            <GitMerge className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Fusionar</span>
          </button>
          <button type="button" onClick={subTools.onStartConnectVertex} disabled={subTarget?.type !== 'vertex'} aria-label="Conectar vértices" aria-pressed={activeKind === 'connectVertex'} className={btnCls(subTarget?.type === 'vertex', activeKind === 'connectVertex')}>
            <GitCommitHorizontal className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Conectar</span>
          </button>
          <button type="button" onClick={subTools.onStartSlideVertex} disabled={subTarget?.type !== 'vertex'} aria-label="Deslizar vértice" aria-pressed={activeKind === 'slideVertex'} className={btnCls(subTarget?.type === 'vertex', activeKind === 'slideVertex')}>
            <ArrowLeftRight className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Deslizar</span>
          </button>
        </>
      )}
    </div>
  );
}
