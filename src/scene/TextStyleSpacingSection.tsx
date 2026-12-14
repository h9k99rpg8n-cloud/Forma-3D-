import {Bold, RotateCcw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {TextFontWeight} from '../types/forma';
import {
  MAX_TEXT_LETTER_SPACING,
  MIN_TEXT_LETTER_SPACING,
  TEXT_3D_DEFINITION,
  TextPropsPatch,
} from './textCatalog';
import {clampNumber, parseAxisNumber} from './transformMath';

interface TextStyleSpacingSectionProps {
  objectId: string;
  textFontWeight: TextFontWeight;
  textLetterSpacing: number;
  onPreviewTextProps: (objectId: string, patch: TextPropsPatch) => void;
  onCommitTextProps: (objectId: string, patch: TextPropsPatch) => void;
}

export function TextStyleSpacingSection({
  objectId,
  textFontWeight,
  textLetterSpacing,
  onPreviewTextProps,
  onCommitTextProps,
}: TextStyleSpacingSectionProps) {
  const [spacingDraft, setSpacingDraft] = useState(textLetterSpacing.toFixed(2));
  const editingSpacingRef = useRef(false);

  useEffect(() => {
    if (!editingSpacingRef.current) {
      setSpacingDraft(textLetterSpacing.toFixed(2));
    }
  }, [objectId, textLetterSpacing]);

  const commitSpacing = () => {
    editingSpacingRef.current = false;
    const parsed = parseAxisNumber(spacingDraft);
    if (parsed === null) {
      setSpacingDraft(textLetterSpacing.toFixed(2));
      onPreviewTextProps(objectId, {textLetterSpacing});
      return;
    }
    const next = clampNumber(parsed, MIN_TEXT_LETTER_SPACING, MAX_TEXT_LETTER_SPACING, 2);
    setSpacingDraft(next.toFixed(2));
    onCommitTextProps(objectId, {textLetterSpacing: next});
  };

  return (
    <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
      <div className="space-y-1.5">
        <span className="block text-base font-medium text-[#D1D5DB]">Estilo</span>
        <div
          role="group"
          aria-label="Estilo de letra"
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0F131D] border border-white/12 p-1"
        >
          <button
            type="button"
            aria-pressed={textFontWeight === 'normal'}
            onClick={() => onCommitTextProps(objectId, {textFontWeight: 'normal'})}
            className={`min-h-[44px] rounded-lg px-3 text-base font-medium transition-colors cursor-pointer forma-press ${
              textFontWeight === 'normal'
                ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                : 'text-[#D1D5DB] hover:bg-white/5'
            }`}
          >
            Normal
          </button>
          <button
            type="button"
            aria-pressed={textFontWeight === 'bold'}
            onClick={() => onCommitTextProps(objectId, {textFontWeight: 'bold'})}
            className={`min-h-[44px] rounded-lg px-3 text-base font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer forma-press ${
              textFontWeight === 'bold'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-[#D1D5DB] hover:bg-white/5'
            }`}
          >
            <Bold className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Negritas</span>
          </button>
        </div>
      </div>

      <div className="space-y-2 pt-0.5 border-t border-white/10">
        <div className="flex items-center justify-between gap-2 pt-1.5">
          <label htmlFor="forma-text-spacing-input" className="text-base font-medium text-[#D1D5DB]">
            Espaciado
          </label>
          <button
            type="button"
            onClick={() => {
              const resetVal = TEXT_3D_DEFINITION.defaultLetterSpacing;
              setSpacingDraft(resetVal.toFixed(2));
              onCommitTextProps(objectId, {textLetterSpacing: resetVal});
            }}
            className="min-h-[36px] px-2 rounded-lg text-base font-medium text-sky-300 hover:text-sky-200 hover:bg-white/5 inline-flex items-center gap-1 cursor-pointer forma-press"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Restablecer</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="range"
            min={MIN_TEXT_LETTER_SPACING}
            max={MAX_TEXT_LETTER_SPACING}
            step={0.01}
            value={textLetterSpacing}
            aria-label="Deslizador de espaciado entre letras"
            onChange={(e) => {
              const next = clampNumber(
                Number(e.target.value),
                MIN_TEXT_LETTER_SPACING,
                MAX_TEXT_LETTER_SPACING,
                2
              );
              setSpacingDraft(next.toFixed(2));
              onPreviewTextProps(objectId, {textLetterSpacing: next});
            }}
            onPointerUp={(e) => {
              const next = clampNumber(
                Number((e.currentTarget as HTMLInputElement).value),
                MIN_TEXT_LETTER_SPACING,
                MAX_TEXT_LETTER_SPACING,
                2
              );
              onCommitTextProps(objectId, {textLetterSpacing: next});
            }}
            onKeyUp={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                const next = clampNumber(
                  Number((e.currentTarget as HTMLInputElement).value),
                  MIN_TEXT_LETTER_SPACING,
                  MAX_TEXT_LETTER_SPACING,
                  2
                );
                onCommitTextProps(objectId, {textLetterSpacing: next});
              }
            }}
            className="flex-1 h-2 accent-sky-400 cursor-pointer"
          />

          <input
            id="forma-text-spacing-input"
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-label="Espaciado entre letras por número"
            value={spacingDraft}
            onFocus={(e) => {
              editingSpacingRef.current = true;
              e.currentTarget.select();
            }}
            onChange={(e) => {
              setSpacingDraft(e.target.value);
              const parsed = parseAxisNumber(e.target.value);
              if (parsed !== null) {
                onPreviewTextProps(objectId, {
                  textLetterSpacing: clampNumber(
                    parsed,
                    MIN_TEXT_LETTER_SPACING,
                    MAX_TEXT_LETTER_SPACING,
                    2
                  ),
                });
              }
            }}
            onBlur={commitSpacing}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                editingSpacingRef.current = false;
                setSpacingDraft(textLetterSpacing.toFixed(2));
                onPreviewTextProps(objectId, {textLetterSpacing});
                e.currentTarget.blur();
              }
            }}
            className="w-[82px] min-h-[44px] px-2.5 rounded-xl bg-[#0F131D] border border-white/15 font-mono-tabular text-base font-bold text-[#F3F4F6] text-center focus:outline-none focus:border-sky-400"
          />
        </div>
      </div>
    </div>
  );
}
