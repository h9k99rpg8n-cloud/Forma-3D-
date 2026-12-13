import {Sunrise, Thermometer, Zap} from 'lucide-react';

interface LightDockExtraItemsProps {
  activePanel: string | null;
  disabled?: boolean;
  dockButtonBase: string;
  onOpenLightTemp: () => void;
  onOpenLightIntensity: () => void;
  onOpenLightShadows: () => void;
}

export function LightDockExtraItems({
  activePanel,
  disabled = false,
  dockButtonBase,
  onOpenLightTemp,
  onOpenLightIntensity,
  onOpenLightShadows,
}: LightDockExtraItemsProps) {
  const lockedCls = disabled ? 'opacity-40 cursor-not-allowed' : '';
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={onOpenLightTemp}
        aria-label="Temperatura de luz"
        aria-pressed={activePanel === 'light_temp'}
        className={`${dockButtonBase} ${lockedCls} ${
          activePanel === 'light_temp' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Thermometer className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Temperatura</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onOpenLightIntensity}
        aria-label="Intensidad y óptica"
        aria-pressed={activePanel === 'light_intensity'}
        className={`${dockButtonBase} ${lockedCls} ${
          activePanel === 'light_intensity' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Zap className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Intensidad</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onOpenLightShadows}
        aria-label="Sombras y ángulo"
        aria-pressed={activePanel === 'light_shadows'}
        className={`${dockButtonBase} ${lockedCls} ${
          activePanel === 'light_shadows' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8 active:scale-[0.95]'
        }`}
      >
        <Sunrise className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Sombras</span>
      </button>
    </>
  );
}
