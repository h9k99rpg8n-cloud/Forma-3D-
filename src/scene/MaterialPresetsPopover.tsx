import {Check, Search, Sparkles, X} from 'lucide-react';
import {CSSProperties, useEffect, useMemo, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {MaterialPresetId, SceneObjectRecord} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {
  MATERIAL_PRESETS,
  normalizeMaterialSearchText,
} from './materialPresets';
import {
  getCachedMaterialSphereUrls,
  renderThreeMaterialSpherePreviews,
} from './materialSpherePreviewRenderer';
import {stopSceneEventBleed} from './usePopoverHost';

interface MaterialPresetsPopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onTogglePreset: (objectId: string, presetId: MaterialPresetId | undefined) => void;
}

export function MaterialPresetsPopover({
  open,
  selectedObject,
  onClose,
  onTogglePreset,
}: MaterialPresetsPopoverProps) {
  const [query, setQuery] = useState('');
  const [sphereUrls, setSphereUrls] = useState<Map<MaterialPresetId, string>>(
    () => new Map(getCachedMaterialSphereUrls())
  );

  const isOpen = Boolean(open && selectedObject && !isDelkaKind(selectedObject.kind));
  const {mounted, closing, latestData: activeObj} = useAnimatedPresence(isOpen, selectedObject, 150);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    if (sphereUrls.size < MATERIAL_PRESETS.length) {
      void renderThreeMaterialSpherePreviews()
        .then((urls) => {
          if (!cancelled) setSphereUrls(urls);
        })
        .catch(() => {});
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, sphereUrls.size]);

  useEffect(() => {
    if (!mounted) setQuery('');
  }, [mounted]);

  const filteredPresets = useMemo(() => {
    const clean = normalizeMaterialSearchText(query);
    if (!clean) return MATERIAL_PRESETS;
    return MATERIAL_PRESETS.filter((preset) => {
      const hay = normalizeMaterialSearchText(
        `${preset.name} ${preset.threeLabel} ${preset.searchKeywords}`
      );
      return hay.includes(clean);
    });
  }, [query]);

  if (!mounted || !activeObj) return null;

  const activePreset = activeObj.materialPreset;

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-transparent touch-none ${closing ? 'pointer-events-none' : ''}`}
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`Materiales de ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{'--popover-max': '440px'} as CSSProperties}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                Materiales · {activeObj.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar materiales"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Buscador */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar material…"
              aria-label="Buscar material"
              className="w-full min-h-[44px] rounded-xl bg-[#0F131D] border border-white/12 pl-9 pr-9 text-base text-[#F3F4F6] placeholder-[#6B7280] focus:border-blue-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Lista horizontal de esferas */}
          {filteredPresets.length === 0 ? (
            <p className="py-5 text-center text-base text-[#9CA3AF]">
              Sin materiales para «{query}».
            </p>
          ) : (
            <div
              className="flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar"
              role="list"
              aria-label="Materiales disponibles"
            >
              {filteredPresets.map((preset) => {
                const isSelected = activePreset === preset.id;
                const sphereUrl = sphereUrls.get(preset.id) ?? '';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    aria-label={`${preset.name}: ${isSelected ? 'aplicado' : 'sin aplicar'}`}
                    onClick={() =>
                      onTogglePreset(
                        activeObj.id,
                        isSelected ? undefined : preset.id
                      )
                    }
                    className={`relative min-w-[100px] rounded-xl p-2.5 border flex flex-col items-center gap-1.5 transition-all cursor-pointer touch-manipulation shrink-0 ${
                      isSelected
                        ? 'bg-blue-600/18 border-blue-400/75 shadow-md'
                        : 'bg-[#181E2B] border-white/10 hover:bg-[#1E2536] active:scale-[0.97]'
                    }`}
                  >
                    {/* Cuadrito para marcar y desmarcar */}
                    <span
                      aria-hidden="true"
                      className={`self-end w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-blue-500 border-blue-400 text-white'
                          : 'bg-[#0F131D] border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>

                    <div className="w-12 h-12 rounded-full bg-[#0B0E15] border border-white/10 flex items-center justify-center overflow-hidden shadow-inner">
                      {sphereUrl && (
                        <img
                          src={sphereUrl}
                          alt=""
                          width={48}
                          height={48}
                          className="w-12 h-12 object-contain pointer-events-none select-none"
                          draggable={false}
                        />
                      )}
                    </div>

                    <span className="text-base font-semibold text-[#F3F4F6] whitespace-nowrap leading-tight">
                      {preset.name}
                    </span>
                    <span className="text-base text-[#9CA3AF] whitespace-nowrap leading-tight">
                      {preset.threeLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
