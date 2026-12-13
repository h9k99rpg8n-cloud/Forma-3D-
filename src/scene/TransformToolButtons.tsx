import {Maximize2, Move, RotateCw} from 'lucide-react';
import {TransformToolMode} from '../types/forma';

interface TransformToolButtonsProps {
  activeTool: TransformToolMode;
  disabled: boolean;
  dockButtonBase: string;
  isLight: boolean;
  lightSupportsRadius: boolean;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
}

export function TransformToolButtons({
  activeTool,
  disabled,
  dockButtonBase,
  isLight,
  lightSupportsRadius,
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

      {isLight && !lightSupportsRadius ? (
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="La luz Direccional no usa escala de radio"
          className="min-w-[60px] sm:min-w-[66px] min-h-[54px] px-1.5 py-1 rounded-xl bg-transparent text-white/35 flex flex-col items-center justify-center gap-0.5 cursor-not-allowed shrink-0 select-none"
        >
          <Maximize2 className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Radio</span>
          <span className="text-[8.5px] leading-none text-white/35 whitespace-nowrap">Sin radio</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelectTransformGroup('scale')}
          aria-label={isLight ? 'Radio de luz' : 'Escalar'}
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
      )}
    </>
  );
}
