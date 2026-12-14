import {RotateCcw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {
  MAX_TEXT_DEPTH,
  MAX_TEXT_SIZE,
  MIN_TEXT_DEPTH,
  MIN_TEXT_SIZE,
  TEXT_3D_DEFINITION,
  TextPropsPatch,
} from './textCatalog';
import {clampNumber, parseAxisNumber} from './transformMath';

interface TextSizeFieldsProps {
  objectId: string;
  textSize: number;
  textDepth: number;
  onPreviewTextProps: (objectId: string, patch: TextPropsPatch) => void;
  onCommitTextProps: (objectId: string, patch: TextPropsPatch) => void;
}

export function TextSizeFields({
  objectId,
  textSize,
  textDepth,
  onPreviewTextProps,
  onCommitTextProps,
}: TextSizeFieldsProps) {
  const [sizeDraft, setSizeDraft] = useState(String(textSize));
  const [depthDraft, setDepthDraft] = useState(String(textDepth));
  const editingSizeRef = useRef(false);
  const editingDepthRef = useRef(false);

  useEffect(() => {
    if (!editingSizeRef.current) setSizeDraft(String(textSize));
  }, [objectId, textSize]);

  useEffect(() => {
    if (!editingDepthRef.current) setDepthDraft(String(textDepth));
  }, [objectId, textDepth]);

  const commitSize = () => {
    editingSizeRef.current = false;
    const parsed = parseAxisNumber(sizeDraft);
    if (parsed === null) {
      setSizeDraft(String(textSize));
      onPreviewTextProps(objectId, {textSize});
      return;
    }
    const next = clampNumber(parsed, MIN_TEXT_SIZE, MAX_TEXT_SIZE, 2);
    setSizeDraft(String(next));
    onCommitTextProps(objectId, {textSize: next});
  };

  const commitDepth = () => {
    editingDepthRef.current = false;
    const parsed = parseAxisNumber(depthDraft);
    if (parsed === null) {
      setDepthDraft(String(textDepth));
      onPreviewTextProps(objectId, {textDepth});
      return;
    }
    const next = clampNumber(parsed, MIN_TEXT_DEPTH, MAX_TEXT_DEPTH, 2);
    setDepthDraft(String(next));
    onCommitTextProps(objectId, {textDepth: next});
  };

  return (
    <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#F3F4F6]">Tamaño y altura</span>
        <button
          type="button"
          onClick={() => {
            setSizeDraft(String(TEXT_3D_DEFINITION.defaultSize));
            setDepthDraft(String(TEXT_3D_DEFINITION.defaultDepth));
            onCommitTextProps(objectId, {
              textSize: TEXT_3D_DEFINITION.defaultSize,
              textDepth: TEXT_3D_DEFINITION.defaultDepth,
            });
          }}
          className="text-xs font-medium text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Restablecer</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="rounded-xl bg-[#0F131D] border border-white/12 px-3 py-2 space-y-1 focus-within:border-sky-400">
          <span className="block text-xs font-semibold text-[#D1D5DB]">Tamaño</span>
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-label="Tamaño del texto"
            value={sizeDraft}
            onFocus={(e) => {
              editingSizeRef.current = true;
              e.currentTarget.select();
            }}
            onChange={(e) => {
              setSizeDraft(e.target.value);
              const parsed = parseAxisNumber(e.target.value);
              if (parsed !== null) {
                onPreviewTextProps(objectId, {
                  textSize: clampNumber(parsed, MIN_TEXT_SIZE, MAX_TEXT_SIZE, 2),
                });
              }
            }}
            onBlur={commitSize}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              else if (e.key === 'Escape') {
                editingSizeRef.current = false;
                setSizeDraft(String(textSize));
                onPreviewTextProps(objectId, {textSize});
                e.currentTarget.blur();
              }
            }}
            className="w-full bg-transparent font-mono-tabular text-base font-bold text-[#F3F4F6] focus:outline-none"
          />
          <span className="block text-[11px] text-[#9CA3AF]">
            {MIN_TEXT_SIZE} – {MAX_TEXT_SIZE}
          </span>
        </label>

        <label className="rounded-xl bg-[#0F131D] border border-white/12 px-3 py-2 space-y-1 focus-within:border-sky-400">
          <span className="block text-xs font-semibold text-[#D1D5DB]">Altura</span>
          <input
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-label="Altura o relieve del texto"
            value={depthDraft}
            onFocus={(e) => {
              editingDepthRef.current = true;
              e.currentTarget.select();
            }}
            onChange={(e) => {
              setDepthDraft(e.target.value);
              const parsed = parseAxisNumber(e.target.value);
              if (parsed !== null) {
                onPreviewTextProps(objectId, {
                  textDepth: clampNumber(parsed, MIN_TEXT_DEPTH, MAX_TEXT_DEPTH, 2),
                });
              }
            }}
            onBlur={commitDepth}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              else if (e.key === 'Escape') {
                editingDepthRef.current = false;
                setDepthDraft(String(textDepth));
                onPreviewTextProps(objectId, {textDepth});
                e.currentTarget.blur();
              }
            }}
            className="w-full bg-transparent font-mono-tabular text-base font-bold text-[#F3F4F6] focus:outline-none"
          />
          <span className="block text-[11px] text-[#9CA3AF]">
            {MIN_TEXT_DEPTH} – {MAX_TEXT_DEPTH}
          </span>
        </label>
      </div>
    </div>
  );
}
