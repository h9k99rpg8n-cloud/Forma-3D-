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
    <div className="w-full flex justify-center">
      <aside
        aria-label="Modo de selección"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        className={`rounded-2xl bg-[#141821]/92 border border-white/15 shadow-xl p-1 inline-flex items-center gap-1 max-w-full overflow-x-auto no-scrollbar select-none ${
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
              className={`min-h-[44px] px-2 sm:px-3 py-1.5 rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer touch-manipulation ${
                active
                  ? 'bg-amber-500/20 border border-amber-400/65 text-[#F3F4F6]'
                  : 'bg-transparent border border-transparent text-white/80 hover:bg-white/8 hover:text-white active:scale-[0.95]'
              }`}
            >
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt=""
                  draggable={false}
                  className={`w-4 h-4 object-contain bg-transparent pointer-events-none select-none transition-opacity shrink-0 ${
                    active ? 'opacity-100' : 'opacity-80'
                  }`}
                />
              ) : (
                <ObjectCubeIcon active={active} />
              )}
              <span className="text-base font-medium leading-none">{label}</span>
            </button>
          );
        })}
      </aside>
    </div>
  );
}
