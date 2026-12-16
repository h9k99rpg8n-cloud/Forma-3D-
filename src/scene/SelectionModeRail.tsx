import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {SelectionSubMode} from '../types/forma';
import {stopSceneEventBleed} from './usePopoverHost';

interface SelectionModeRailProps {
  visible: boolean;
  subMode: SelectionSubMode;
  onSelectSubMode: (mode: SelectionSubMode) => void;
}

function ObjectCubeIcon({active}: {active: boolean}) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M12 3.2L19.5 7.5V16.5L12 20.8L4.5 16.5V7.5L12 3.2Z"
        stroke={active ? '#F59E0B' : 'rgba(255,255,255,0.82)'}
        strokeWidth={active ? 1.9 : 1.5}
        strokeLinejoin="round"
      />
      <path
        d="M4.5 7.5L12 11.8L19.5 7.5M12 11.8V20.8"
        stroke={active ? '#F59E0B' : 'rgba(255,255,255,0.72)'}
        strokeWidth={active ? 1.6 : 1.3}
        strokeLinejoin="round"
      />
    </svg>
  );
}

const MODES: Array<{
  id: SelectionSubMode;
  label: string;
  iconSrc?: string;
}> = [
  {id: 'object', label: 'Objeto'},
  {id: 'face', label: 'Cara', iconSrc: '/icono-cara.png'},
  {id: 'edge', label: 'Arista', iconSrc: '/icono-arista.png'},
  {id: 'vertex', label: 'Vértice', iconSrc: '/icono-vertice.png'},
];

export function SelectionModeRail({
  visible,
  subMode,
  onSelectSubMode,
}: SelectionModeRailProps) {
  const {mounted, closing} = useAnimatedPresence(visible, true, 145);
  if (!mounted) return null;

  return (
    <aside
      aria-label="Modo de selección"
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      style={{
        left: 'calc(max(env(safe-area-inset-left, 0px), 4px) + 0.55rem)',
        maxHeight:
          'calc(100dvh - 9rem - max(env(safe-area-inset-top, 0px), 8px) - max(env(safe-area-inset-bottom, 0px), 8px))',
      }}
      className={`fixed top-1/2 -translate-y-1/2 z-20 rounded-2xl bg-[#141821]/90 border border-white/15 shadow-xl p-1 flex flex-col gap-0.5 w-[60px] overflow-y-auto no-scrollbar select-none ${
        closing ? 'pointer-events-none animate-forma-fade-out' : 'pointer-events-auto animate-forma-fade'
      }`}
    >
      {MODES.map(({id, label, iconSrc}) => {
        const active = subMode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectSubMode(id)}
            aria-pressed={active}
            aria-label={`Modo ${label}`}
            title={label}
            className={`w-full min-h-[44px] px-1 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer touch-manipulation ${
              active
                ? 'bg-amber-500/18 border border-amber-400/60 text-[#F3F4F6]'
                : 'bg-transparent border border-transparent text-white/75 hover:bg-white/8 hover:text-white active:scale-[0.95]'
            }`}
          >
            {iconSrc ? (
              <img
                src={iconSrc}
                alt=""
                draggable={false}
                className={`w-5 h-5 object-contain bg-transparent pointer-events-none select-none transition-opacity ${
                  active ? 'opacity-100' : 'opacity-80'
                }`}
              />
            ) : (
              <ObjectCubeIcon active={active} />
            )}
            <span className="text-[9.5px] font-semibold leading-none">{label}</span>
          </button>
        );
      })}
    </aside>
  );
}
