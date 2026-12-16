import {ArrowLeft, Image as ImageIcon, Palette, Sparkle, Sparkles} from 'lucide-react';
import {SceneObjectRecord} from '../types/forma';
import {PrimitiveIcon} from './PrimitiveIcon';

interface MaterialDockItemsProps {
  selectedObject: SceneObjectRecord;
  activePanel: string | null;
  dockButtonBase: string;
  onExitMaterial: () => void;
  onOpenMaterialPresets: () => void;
  onOpenColor: () => void;
  onOpenTexture: () => void;
  onOpenSurface: () => void;
  onOpenSceneList: () => void;
}

export function MaterialDockItems({
  selectedObject,
  activePanel,
  dockButtonBase,
  onExitMaterial,
  onOpenMaterialPresets,
  onOpenColor,
  onOpenTexture,
  onOpenSurface,
  onOpenSceneList,
}: MaterialDockItemsProps) {
  const hasTexture = Boolean(selectedObject.textureAssetId);
  const hasPreset = Boolean(selectedObject.materialPreset);
  const hasCustomSurface =
    (selectedObject.emissiveIntensity ?? 0) > 0.001 ||
    (selectedObject.opacity ?? 1) < 0.999 ||
    typeof selectedObject.roughness === 'number' ||
    typeof selectedObject.metalness === 'number' ||
    typeof selectedObject.clearcoat === 'number';

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-max">
      <button
        type="button"
        onClick={onExitMaterial}
        aria-label="Volver de Material"
        className={`${dockButtonBase} text-blue-300 hover:bg-white/8`}
      >
        <ArrowLeft className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Volver
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenMaterialPresets}
        aria-label="Materiales en esferas"
        aria-pressed={activePanel === 'material_presets'}
        className={`${dockButtonBase} relative ${
          activePanel === 'material_presets'
            ? 'bg-white/12 text-blue-300'
            : 'text-white hover:bg-white/8'
        }`}
      >
        <Sparkles className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Material
        </span>
        {hasPreset && (
          <span
            className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-blue-400"
            aria-hidden="true"
          />
        )}
      </button>

      <button
        type="button"
        onClick={onOpenColor}
        aria-label="Color del material"
        aria-pressed={activePanel === 'material'}
        className={`${dockButtonBase} ${
          activePanel === 'material'
            ? 'bg-white/12 text-blue-300'
            : 'text-white hover:bg-white/8'
        }`}
      >
        <Palette className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Color
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenSurface}
        aria-label="Brillo, rugosidad y transparencia"
        aria-pressed={activePanel === 'material_surface'}
        className={`${dockButtonBase} relative ${
          activePanel === 'material_surface'
            ? 'bg-white/12 text-amber-300'
            : 'text-white hover:bg-white/8'
        }`}
      >
        <Sparkle className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Brillo
        </span>
        {hasCustomSurface && (
          <span
            className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-amber-400"
            aria-hidden="true"
          />
        )}
      </button>

      <button
        type="button"
        onClick={onOpenTexture}
        aria-label="Textura del material"
        aria-pressed={activePanel === 'material_texture'}
        className={`${dockButtonBase} relative ${
          activePanel === 'material_texture'
            ? 'bg-white/12 text-emerald-300'
            : 'text-white hover:bg-white/8'
        }`}
      >
        <ImageIcon className="w-[20px] h-[20px]" strokeWidth={1.85} aria-hidden="true" />
        <span className="text-[10px] font-medium leading-tight whitespace-nowrap">
          Textura
        </span>
        {hasTexture && (
          <span
            className="absolute top-1.5 right-2.5 w-1.5 h-1.5 rounded-full bg-emerald-400"
            aria-hidden="true"
          />
        )}
      </button>

      <button
        type="button"
        onClick={onOpenSceneList}
        aria-label={`Objeto seleccionado: ${selectedObject.name}`}
        className={`${dockButtonBase} max-w-[96px] border-l border-white/12 pl-2.5 ml-0.5 text-white hover:bg-white/8`}
      >
        <PrimitiveIcon kind={selectedObject.kind} className="w-[20px] h-[20px] text-white" />
        <span className="text-[10px] font-semibold leading-tight truncate max-w-[78px]">
          {selectedObject.name}
        </span>
      </button>
    </div>
  );
}
