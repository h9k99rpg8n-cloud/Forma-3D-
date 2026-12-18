import {Compass, Ruler, Type, X} from 'lucide-react';
import {CSSProperties, useEffect, useRef, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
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

  const isOpen = Boolean(
    mode && selectedObject && isTextKind(selectedObject.kind) && selectedObject.visible !== false
  );
  const payload = isOpen && mode && selectedObject ? {mode, obj: selectedObject} : null;
  const {mounted, closing, latestData} = useAnimatedPresence(isOpen, payload, 150);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || !latestData) {
    return null;
  }

  const activeMode = latestData.mode;
  const activeObj = latestData.obj;
  const activeId = activeObj.id;
  const activeResolved = resolveTextProps(activeObj);

  const headerTitle =
    activeMode === 'text_edit' ? 'Texto' : activeMode === 'text_size' ? 'Tamaño y altura' : 'Ángulo';
  const HeaderIcon = activeMode === 'text_edit' ? Type : activeMode === 'text_size' ? Ruler : Compass;

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-transparent touch-none ${closing ? 'pointer-events-none' : ''}`}
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          if (activeMode === 'text_edit') commitTextDraftAndClose(true);
          else onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`${headerTitle} de ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={
          {
            '--popover-max': '460px',
            '--popover-max-landscape': '580px',
          } as CSSProperties
        }
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3 landscape:p-2.5 space-y-2.5 landscape:space-y-2 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <HeaderIcon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  {headerTitle} · {activeObj.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  {activeMode === 'text_edit'
                    ? 'Escribe y mira el cambio al momento'
                    : activeMode === 'text_size'
                      ? 'Medidas numéricas del texto y su relieve'
                      : 'Inclinación en grados con control radial'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (activeMode === 'text_edit' ? commitTextDraftAndClose(true) : onClose())}
              aria-label={`Cerrar ${headerTitle}`}
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer forma-press"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {activeMode === 'text_edit' && (
            <div className="grid grid-cols-1 landscape:grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-2">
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
                <div className="flex items-center justify-between gap-2 text-base text-[#9CA3AF]">
                  <span className="truncate">Cambio en escena</span>
                  <span className="font-mono-tabular shrink-0">
                    {textDraft.length}/{MAX_TEXT_CONTENT_LENGTH}
                  </span>
                </div>
              </div>
              <TextStyleSpacingSection
                objectId={activeId}
                textFontWeight={activeResolved.textFontWeight}
                textLetterSpacing={activeResolved.textLetterSpacing}
                onPreviewTextProps={onPreviewTextProps}
                onCommitTextProps={onCommitTextProps}
              />
            </div>
          )}

          {activeMode === 'text_size' && (
            <TextSizeFields
              objectId={activeId}
              textSize={activeResolved.textSize}
              textDepth={activeResolved.textDepth}
              onPreviewTextProps={onPreviewTextProps}
              onCommitTextProps={onCommitTextProps}
            />
          )}

          {activeMode === 'text_angle' && (
            <RadialAngleDial
              value={activeResolved.textAngleDeg}
              title="Ángulo"
              hint="Inclina el texto girando el aro o escribiendo grados."
              ariaLabel="Ángulo de inclinación del Texto 3D"
              inputAriaLabel="Ángulo del texto en grados"
              accentHex="#38BDF8"
              onPreview={(deg) => onPreviewTextProps(activeId, {textAngleDeg: deg})}
              onCommit={(deg) => onCommitTextProps(activeId, {textAngleDeg: deg})}
            />
          )}
        </div>
      </div>
    </>
  );
}
