import {Check, Eye, EyeOff, Pencil, X} from 'lucide-react';
import {FormEvent, useEffect, useMemo, useRef, useState} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {combineLightColorAndTempHex} from './colorTemperature';
import {createDefaultEditableMesh} from './editableMeshData';
import {getLightDefinition, isLightKind} from './lightCatalog';
import {getPrimitiveDefinition} from './primitiveCatalog';
import {PrimitiveIcon} from './PrimitiveIcon';
import {normalizeHexColor} from './transformMath';

interface SceneObjectCardProps {
  object: SceneObjectRecord;
  selected: boolean;
  editing: boolean;
  onSelect: (objectId: string) => void;
  onStartEdit: (objectId: string) => void;
  onCommitRename: (objectId: string, nextName: string) => void;
  onCancelEdit: () => void;
  onToggleVisibility: (objectId: string) => void;
}

export function SceneObjectCard({
  object,
  selected,
  editing,
  onSelect,
  onStartEdit,
  onCommitRename,
  onCancelEdit,
  onToggleVisibility,
}: SceneObjectCardProps) {
  const [draft, setDraft] = useState(object.name);
  const [emptyError, setEmptyError] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isVisible = object.visible !== false;
  const isLight = isLightKind(object.kind);
  const isCutPart = !isLight && /\sparte\s+\d+$/i.test(object.name);
  const typeLabel = isLightKind(object.kind)
    ? `Luz ${getLightDefinition(object.kind).label.toLowerCase()}`
    : getPrimitiveDefinition(object.kind).label;
  const baseHex = normalizeHexColor(object.color);
  const swatchHex = isLight
    ? combineLightColorAndTempHex(baseHex, object.colorTemperatureK)
    : baseHex;

  const meshStats = useMemo(() => {
    if (isLightKind(object.kind)) return null;
    const mesh = object.meshData ?? createDefaultEditableMesh(object.kind);
    return {
      vertices: Math.floor(mesh.vertices.length / 3),
      faces: mesh.faces.length,
    };
  }, [object.kind, object.meshData]);

  useEffect(() => {
    if (!editing) return;
    setDraft(object.name);
    setEmptyError(false);
    const frame = window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.select();
      window.setTimeout(() => {
        el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      }, 120);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [editing, object.name]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) {
      setEmptyError(true);
      inputRef.current?.focus();
      return;
    }
    onCommitRename(object.id, cleaned);
  };

  const containerStateClass =
    selected && isVisible
      ? 'bg-[#1D273B] border-orange-400/80 shadow-md'
      : !isVisible
        ? 'bg-[#12161F] border-white/8 opacity-55'
        : 'bg-[#181E2B] border-white/10 hover:border-white/20';

  return (
    <div className={`rounded-2xl border p-2.5 transition-colors ${containerStateClass}`}>
      {editing ? (
        <form onSubmit={handleSubmit} className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (emptyError && e.target.value.trim()) setEmptyError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  onCancelEdit();
                }
              }}
              maxLength={48}
              enterKeyHint="done"
              autoComplete="off"
              autoCorrect="off"
              aria-label={`Nuevo nombre para ${object.name}`}
              placeholder={isLight ? 'Nombre de la luz' : 'Nombre de la figura'}
              className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0F131D] border border-blue-500 px-3 text-base font-medium text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none"
            />
            <button
              type="submit"
              onPointerDown={(e) => e.preventDefault()}
              aria-label="Guardar nombre"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-500 active:scale-[0.96] shrink-0 cursor-pointer"
            >
              <Check className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={onCancelEdit}
              aria-label="Cancelar"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0F131D] border border-white/10 text-[#9CA3AF] flex items-center justify-center hover:text-white active:scale-[0.96] shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          {emptyError && (
            <p className="text-xs text-rose-400 px-1">El nombre no puede quedar vacío.</p>
          )}
        </form>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelect(object.id)}
            aria-pressed={selected && isVisible}
            aria-disabled={!isVisible}
            className="flex-1 min-w-0 min-h-[48px] px-1.5 rounded-xl flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
          >
            <span
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                selected && isVisible
                  ? isLight
                    ? 'bg-transparent border-orange-400/70'
                    : 'bg-orange-500/15 border-orange-400/50 text-orange-300'
                  : isLight
                    ? 'bg-transparent border-white/15'
                    : 'bg-[#0F131D] border-white/10 text-blue-400'
              }`}
            >
              <PrimitiveIcon kind={object.kind} className="w-6 h-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-base font-semibold text-[#F3F4F6] truncate">{object.name}</p>
                {isCutPart && (
                  <span className="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-400/25">
                    Parte
                  </span>
                )}
              </div>
              <p className="text-sm text-[#9CA3AF] flex items-center gap-1.5 truncate">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                  style={{backgroundColor: swatchHex}}
                  aria-hidden="true"
                />
                <span className="truncate">{typeLabel}</span>
                {isLight && typeof object.colorTemperatureK === 'number' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-amber-300/90 shrink-0">
                      {object.colorTemperatureK}K
                    </span>
                  </>
                )}
                {meshStats && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular shrink-0">
                      {meshStats.vertices}v {meshStats.faces}c
                    </span>
                  </>
                )}
                {!isVisible && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300/90 shrink-0">
                      {isLight ? 'Apagada' : 'Oculto'}
                    </span>
                  </>
                )}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartEdit(object.id)}
            aria-label={`Renombrar ${object.name}`}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 active:scale-[0.95] transition-colors shrink-0 cursor-pointer"
          >
            <Pencil className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onToggleVisibility(object.id)}
            aria-label={isVisible ? `Ocultar ${object.name}` : `Mostrar ${object.name}`}
            aria-pressed={!isVisible}
            className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center active:scale-[0.95] transition-colors shrink-0 cursor-pointer ${
              isVisible
                ? 'text-[#D1D5DB] hover:text-white hover:bg-white/10'
                : 'text-amber-300 bg-amber-500/10 hover:bg-amber-500/20'
            }`}
          >
            {isVisible ? (
              <Eye className="w-5 h-5" aria-hidden="true" />
            ) : (
              <EyeOff className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
