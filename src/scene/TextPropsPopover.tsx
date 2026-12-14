import {Compass, Ruler, Type, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {RadialAngleDial} from './RadialAngleDial';
import {
  isTextKind,
  MAX_TEXT_CONTENT_LENGTH,
  resolveTextProps,
  TextPropsPatch,
} from './textCatalog';
import {TextSizeFields} from './TextSizeFields';
import {TextStyleSpacingSection} from './TextStyleSpacingSection';
import {stopSceneEventBleed} from './usePopoverHost';

export type TextPanelMode = 'text_edit' | 'text_size' | 'text_angle' | null;

interface TextPropsPopoverProps {
  mode: TextPanelMode;
  selectedObject: SceneObjectRecord | null;
  onClose: () => void;
  onPreviewTextProps: (objectId: string, patch: TextPropsPatch) => void;
  onCommitTextProps: (objectId: string, patch: TextPropsPatch) => void;
}

export function TextPropsPopover({
  mode,
  selectedObject,
  onClose,
  onPreviewTextProps,
  onCommitTextProps,
}: TextPropsPopoverProps) {
  const resolved = selectedObject ? resolveTextProps(selectedObject) : resolveTextProps({});
  const objectId = selectedObject?.id ?? '';

  const [textDraft, setTextDraft] = useState(resolved.textContent);
  const committedTextRef = useRef(resolved.textContent);

  useEffect(() => {
    if (mode !== 'text_edit') {
      committedTextRef.current = resolved.textContent;
      setTextDraft(resolved.textContent);
    }
  }, [mode, objectId, resolved.textContent]);

  const commitTextDraftAndClose = (closeAfter: boolean) => {
    if (!selectedObject || !isTextKind(selectedObject.kind)) {
      if (closeAfter) onClose();
      return;
    }
    const finalText = textDraft.trim().length > 0 ? textDraft : committedTextRef.current;
    setTextDraft(finalText);
    committedTextRef.current = finalText;
    onCommitTextProps(selectedObject.id, {textContent: finalText});
    if (closeAfter) onClose();
  };

  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClose]);

  if (!mode || !selectedObject || !isTextKind(selectedObject.kind) || selectedObject.visible === false) {
    return null;
  }

  const headerTitle =
    mode === 'text_edit' ? 'Texto' : mode === 'text_size' ? 'Tamaño y altura' : 'Ángulo';
  const HeaderIcon = mode === 'text_edit' ? Type : mode === 'text_size' ? Ruler : Compass;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-transparent touch-none"
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          if (mode === 'text_edit') commitTextDraftAndClose(true);
          else onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`${headerTitle} de ${selectedObject.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        className="fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box animate-forma-sheet"
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <HeaderIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  {headerTitle} · {selectedObject.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  {mode === 'text_edit'
                    ? 'Escribe y mira el cambio al momento'
                    : mode === 'text_size'
                      ? 'Medidas numéricas del texto y su relieve'
                      : 'Inclinación en grados con control radial'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (mode === 'text_edit' ? commitTextDraftAndClose(true) : onClose())}
              aria-label={`Cerrar ${headerTitle}`}
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer forma-press"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {mode === 'text_edit' && (
            <>
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-2.5">
              <label className="block space-y-1.5">
                <span className="text-base font-medium text-[#D1D5DB]">Contenido</span>
                <input
                  type="text"
                  enterKeyHint="done"
                  maxLength={MAX_TEXT_CONTENT_LENGTH}
                  value={textDraft}
                  placeholder="Escribe aquí tu texto…"
                  aria-label="Contenido del Texto 3D"
                  onFocus={(e) => {
                    committedTextRef.current =
                      textDraft.trim().length > 0 ? textDraft : committedTextRef.current;
                    e.currentTarget.select();
                  }}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setTextDraft(nextVal);
                    onPreviewTextProps(objectId, {textContent: nextVal});
                  }}
                  onBlur={() => commitTextDraftAndClose(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    } else if (e.key === 'Escape') {
                      e.stopPropagation();
                      const fallback = committedTextRef.current;
                      setTextDraft(fallback);
                      onPreviewTextProps(objectId, {textContent: fallback});
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-[#0F131D] border border-white/15 text-base font-semibold text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-sky-400"
                />
              </label>
              <div className="flex items-center justify-between text-base text-[#9CA3AF]">
                <span>Actualización instantánea en escena</span>
                <span className="font-mono-tabular">
                  {textDraft.length}/{MAX_TEXT_CONTENT_LENGTH}
                </span>
              </div>
            </div>
            <TextStyleSpacingSection
              objectId={objectId}
              textFontWeight={resolved.textFontWeight}
              textLetterSpacing={resolved.textLetterSpacing}
              onPreviewTextProps={onPreviewTextProps}
              onCommitTextProps={onCommitTextProps}
            />
          </>
          )}

          {mode === 'text_size' && (
            <TextSizeFields
              objectId={objectId}
              textSize={resolved.textSize}
              textDepth={resolved.textDepth}
              onPreviewTextProps={onPreviewTextProps}
              onCommitTextProps={onCommitTextProps}
            />
          )}

          {mode === 'text_angle' && (
            <RadialAngleDial
              value={resolved.textAngleDeg}
              title="Ángulo"
              hint="Inclina el texto girando el aro o escribiendo grados."
              ariaLabel="Ángulo de inclinación del Texto 3D"
              inputAriaLabel="Ángulo del texto en grados"
              accentHex="#38BDF8"
              onPreview={(deg) => onPreviewTextProps(objectId, {textAngleDeg: deg})}
              onCommit={(deg) => onCommitTextProps(objectId, {textAngleDeg: deg})}
            />
          )}
        </div>
      </div>
    </>
  );
}
