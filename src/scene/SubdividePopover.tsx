import {ArrowLeft, Grid2x2Plus, X} from 'lucide-react';
import {CSSProperties, useEffect, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {SceneObjectRecord} from '../types/forma';
import {
  getDefaultSubdivideAmount,
  SubdivideLevel,
  SubdivideMode,
} from './meshSubdivide';
import {isNonMeshSceneKind} from './sceneCameraCatalog';
import {SubdivideAmountStep} from './SubdivideAmountStep';
import {
  getCachedSubdividePreviewUrls,
  renderSingleSubdivideCubitoPreview,
  renderSubdivideCubitoPreviews,
  SUBDIVIDE_PREVIEW_COUNT,
  SubdividePreviewKey,
} from './subdividePreviewRenderer';
import {stopSceneEventBleed} from './usePopoverHost';

interface SubdividePopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onApplySubdivide: (
    mode: SubdivideMode,
    level: SubdivideLevel,
    amount?: number
  ) => boolean;
}

const LEVELS: Array<{level: SubdivideLevel; label: string}> = [
  {level: 1, label: 'Nivel 1'},
  {level: 2, label: 'Nivel 2'},
  {level: 3, label: 'Nivel 3'},
];

const MODES: Array<{mode: SubdivideMode; title: string; subtitle: string}> = [
  {mode: 'simple', title: 'Simple', subtitle: 'Divide caras'},
  {mode: 'rounded', title: 'Redondeada', subtitle: 'Suaviza todo'},
  {mode: 'blender', title: 'Suave Blender', subtitle: 'Cubo editable'},
];

const MODE_LABELS: Record<SubdivideMode, string> = {
  simple: 'Simple',
  rounded: 'Redondeada',
  blender: 'Suave Blender',
};

export function SubdividePopover({
  open,
  selectedObject,
  onClose,
  onApplySubdivide,
}: SubdividePopoverProps) {
  const [selectedMode, setSelectedMode] = useState<SubdivideMode | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<SubdivideLevel | null>(null);
  const [amount, setAmount] = useState<number>(100);
  const [customCubitoUrl, setCustomCubitoUrl] = useState<string | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<SubdividePreviewKey, string>>(
    () => new Map(getCachedSubdividePreviewUrls())
  );

  const isOpen = Boolean(
    open && selectedObject && !isNonMeshSceneKind(selectedObject.kind)
  );
  const {mounted, closing, latestData: activeObj} = useAnimatedPresence(isOpen, selectedObject, 150);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    if (previewUrls.size < SUBDIVIDE_PREVIEW_COUNT) {
      void renderSubdivideCubitoPreviews()
        .then((urls) => {
          if (!cancelled) setPreviewUrls(urls);
        })
        .catch(() => {});
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedLevel) setSelectedLevel(null);
      else if (selectedMode) setSelectedMode(null);
      else onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, previewUrls.size, selectedLevel, selectedMode]);

  useEffect(() => {
    if (!mounted) {
      setSelectedMode(null);
      setSelectedLevel(null);
      setCustomCubitoUrl(null);
    }
  }, [mounted]);

  useEffect(() => {
    if (!isOpen || !selectedMode || !selectedLevel) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void renderSingleSubdivideCubitoPreview(selectedMode, selectedLevel, amount)
        .then((url) => {
          if (!cancelled && url) setCustomCubitoUrl(url);
        })
        .catch(() => {});
    }, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [amount, isOpen, selectedLevel, selectedMode]);

  if (!mounted || !activeObj) return null;

  const fallbackLevelUrl =
    selectedMode && selectedLevel
      ? previewUrls.get(`${selectedMode}_${selectedLevel}` as SubdividePreviewKey) ?? ''
      : '';
  const step3CubitoUrl = customCubitoUrl || fallbackLevelUrl;
  const headerTitle =
    selectedMode && selectedLevel
      ? `${MODE_LABELS[selectedMode]} · Nivel ${selectedLevel}`
      : selectedMode
        ? `${MODE_LABELS[selectedMode]} · ${activeObj.name}`
        : `Subdividir · ${activeObj.name}`;

  const handleBack = () => {
    if (selectedLevel) {
      setSelectedLevel(null);
      setCustomCubitoUrl(null);
    } else if (selectedMode) {
      setSelectedMode(null);
    }
  };

  const handlePickLevel = (level: SubdivideLevel) => {
    if (!selectedMode) return;
    setSelectedLevel(level);
    setAmount(getDefaultSubdivideAmount(selectedMode, level));
    setCustomCubitoUrl(
      previewUrls.get(`${selectedMode}_${level}` as SubdividePreviewKey) ?? null
    );
  };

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
        aria-label={`Subdividir ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={
          {
            '--popover-max': '460px',
            '--popover-max-landscape': '540px',
          } as CSSProperties
        }
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3 landscape:p-2.5 space-y-2.5 landscape:space-y-2 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {selectedMode ? (
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label={selectedLevel ? 'Volver a niveles' : 'Volver a tipos'}
                  className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-white/10 cursor-pointer shrink-0 touch-manipulation"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              ) : (
                <Grid2x2Plus className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
              )}
              <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                {headerTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar subdivisión"
              className="min-w-[44px] min-h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer shrink-0 touch-manipulation"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {!selectedMode ? (
            <div className="grid grid-cols-3 gap-2" role="list" aria-label="Tipos de subdivisión">
              {MODES.map((item) => {
                const imgUrl = previewUrls.get(item.mode) ?? '';
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => setSelectedMode(item.mode)}
                    aria-label={`${item.title}: ${item.subtitle}`}
                    className="min-h-[108px] landscape:min-h-[72px] rounded-2xl p-2 border border-white/12 bg-[#181E2B] hover:bg-[#1E2536] hover:border-blue-400/55 active:scale-[0.97] flex flex-col landscape:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation"
                  >
                    <div className="w-12 h-12 landscape:w-10 landscape:h-10 rounded-xl bg-[#0B0E15] border border-white/10 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                      {imgUrl && (
                        <img
                          src={imgUrl}
                          alt=""
                          width={48}
                          height={48}
                          className="w-12 h-12 landscape:w-10 landscape:h-10 object-contain pointer-events-none select-none"
                          draggable={false}
                        />
                      )}
                    </div>
                    <div className="text-center landscape:text-left leading-tight min-w-0">
                      <span className="block text-base font-semibold text-[#F3F4F6] truncate">
                        {item.title}
                      </span>
                      <span className="hidden sm:block text-base text-[#9CA3AF] truncate">
                        {item.subtitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : !selectedLevel ? (
            <div className="grid grid-cols-3 gap-2" role="list" aria-label="Niveles de subdivisión">
              {LEVELS.map(({level, label}) => {
                const key: SubdividePreviewKey = `${selectedMode}_${level}`;
                const imgUrl = previewUrls.get(key) ?? '';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handlePickLevel(level)}
                    aria-label={`Elegir ${MODE_LABELS[selectedMode]} ${label}`}
                    className="min-h-[100px] landscape:min-h-[68px] rounded-2xl p-2 border border-white/12 bg-[#181E2B] hover:bg-blue-600/18 hover:border-blue-400/70 active:scale-[0.97] flex flex-col landscape:flex-row items-center justify-center gap-2 transition-all cursor-pointer touch-manipulation"
                  >
                    <div className="w-12 h-12 landscape:w-10 landscape:h-10 rounded-xl bg-[#0B0E15] border border-white/10 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                      {imgUrl && (
                        <img
                          src={imgUrl}
                          alt=""
                          width={48}
                          height={48}
                          className="w-12 h-12 landscape:w-10 landscape:h-10 object-contain pointer-events-none select-none"
                          draggable={false}
                        />
                      )}
                    </div>
                    <span className="text-base font-semibold text-[#F3F4F6] whitespace-nowrap leading-tight">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <SubdivideAmountStep
              mode={selectedMode}
              level={selectedLevel}
              amount={amount}
              cubitoUrl={step3CubitoUrl}
              onChangeAmount={setAmount}
              onApply={() => {
                const applied = onApplySubdivide(selectedMode, selectedLevel, amount);
                if (applied) onClose();
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}
