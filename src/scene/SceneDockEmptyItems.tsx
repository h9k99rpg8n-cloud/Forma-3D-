import {
  Camera,
  CheckSquare,
  CloudSun,
  Download,
  Images,
  PlusSquare,
  Share,
  SlidersHorizontal,
  Sun,
  Type,
  Volume2,
} from 'lucide-react';
import {SkyPresetKind} from '../types/forma';
import type {ContextualPanelId} from './BottomContextualBar';

interface SceneDockEmptyItemsProps {
  activePanel: ContextualPanelId;
  skyPreset: SkyPresetKind;
  dockButtonBase: string;
  onOpenAdd: () => void;
  onOpenMedios: () => void;
  onAddText3d: () => void;
  onAddCamera: () => void;
  onEnterMultiSelect: () => void;
  onOpenSky: () => void;
  onOpenAddLight: () => void;
  onOpenImport: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

export function SceneDockEmptyItems(props: SceneDockEmptyItemsProps) {
  const {
    activePanel, skyPreset, dockButtonBase,
    onOpenAdd, onOpenMedios, onAddText3d, onAddCamera, onEnterMultiSelect,
    onOpenSky, onOpenAddLight, onOpenImport, onOpenExport, onOpenSettings,
  } = props;

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button" onClick={onOpenAdd} aria-label="Agregar objeto" aria-pressed={activePanel === 'add'}
        className={`${dockButtonBase} ${activePanel === 'add' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8'}`}
      >
        <PlusSquare className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Agregar objeto</span>
      </button>

      <button
        type="button" onClick={onOpenMedios} aria-label="Medios" aria-pressed={activePanel === 'medios'}
        className={`${dockButtonBase} ${activePanel === 'medios' ? 'bg-white/12 text-violet-300' : 'text-white hover:bg-white/8'}`}
      >
        <Images className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Medios</span>
      </button>

      <button type="button" onClick={onAddText3d} aria-label="Texto 3D" className={`${dockButtonBase} text-white hover:bg-white/8`}>
        <Type className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Texto 3D</span>
      </button>

      <button type="button" onClick={onAddCamera} aria-label="Cámara" className={`${dockButtonBase} text-white hover:bg-white/8`}>
        <Camera className="w-[20px] h-[20px] text-sky-300" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cámara</span>
      </button>

      <button
        type="button" disabled aria-disabled="true" title="Audio · Próximamente"
        className="min-w-[60px] sm:min-w-[66px] min-h-[54px] px-1.5 py-1 rounded-xl bg-transparent text-white/35 flex flex-col items-center justify-center gap-0.5 cursor-not-allowed shrink-0 select-none"
      >
        <Volume2 className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Audio</span>
        <span className="text-[8.5px] leading-none text-white/35 whitespace-nowrap">Próximamente</span>
      </button>

      <button type="button" onClick={onEnterMultiSelect} aria-label="Multiselección" className={`${dockButtonBase} text-white hover:bg-white/8`}>
        <CheckSquare className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Multiselección</span>
      </button>

      <button
        type="button" onClick={onOpenSky} aria-label="Cielo" aria-pressed={activePanel === 'sky'}
        className={`${dockButtonBase} relative ${activePanel === 'sky' ? 'bg-white/12 text-sky-300' : 'text-white hover:bg-white/8'}`}
      >
        <CloudSun className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Cielo</span>
        {skyPreset !== 'none' && (
          <span className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-sky-400" aria-hidden="true" />
        )}
      </button>

      <button
        type="button" onClick={onOpenAddLight} aria-label="Luz" aria-pressed={activePanel === 'add_light'}
        className={`${dockButtonBase} ${activePanel === 'add_light' ? 'bg-white/12 text-amber-300' : 'text-white hover:bg-white/8'}`}
      >
        <Sun className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Luz</span>
      </button>

      <button
        type="button" onClick={onOpenImport} aria-label="Importación" aria-pressed={activePanel === 'import'}
        className={`${dockButtonBase} ${activePanel === 'import' ? 'bg-white/12 text-emerald-300' : 'text-white hover:bg-white/8'}`}
      >
        <Download className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Importación</span>
      </button>

      <button
        type="button" onClick={onOpenExport} aria-label="Exportación" aria-pressed={activePanel === 'export'}
        className={`${dockButtonBase} ${activePanel === 'export' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8'}`}
      >
        <Share className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Exportación</span>
      </button>

      <button
        type="button" onClick={onOpenSettings} aria-label="Ajustes del editor" aria-pressed={activePanel === 'settings'}
        className={`${dockButtonBase} ${activePanel === 'settings' ? 'bg-white/12 text-blue-300' : 'text-white hover:bg-white/8'}`}
      >
        <SlidersHorizontal className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">Ajustes</span>
      </button>
    </div>
  );
}
