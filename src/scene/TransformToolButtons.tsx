import {Maximize2, Move, RotateCw} from 'lucide-react';
import {TransformToolMode} from '../types/forma';

interface TransformToolButtonsProps {
  activeTool: TransformToolMode;
  disabled: boolean;
  dockButtonBase: string;
  isLight: boolean;
  lightSupportsRadius: boolean;
  radiusAriaLabel?: string;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
}

export function TransformToolButtons({
  activeTool,
  disabled,
  dockButtonBase,
  isLight,
  lightSupportsRadius,
  radiusAriaLabel = 'Radio de luz',
  onSelectTransformGroup,
}: TransformToolButtonsProps) {
  const lockedCls = disabled ? 'opacity-35 cursor-not-allowed' : '';

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelectTransformGroup('move')}
        aria-label="Mover"
        aria-pressed={activeTool === 'move'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'move'
            ? 'bg-white/12 text-blue-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Move className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Mover</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelectTransformGroup('rotate')}
        aria-label="Rotar"
        aria-pressed={activeTool === 'rotate'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'rotate'
            ? 'bg-white/12 text-blue-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Rotar</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelectTransformGroup('scale')}
        aria-label={isLight ? radiusAriaLabel : 'Escalar'}
        aria-pressed={activeTool === 'scale'}
        className={`${dockButtonBase} ${lockedCls} ${
          activeTool === 'scale'
            ? 'bg-white/12 text-blue-300'
            : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Maximize2 className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          {isLight ? 'Radio' : 'Escalar'}
        </span>
      </button>
    </>
  );
}
