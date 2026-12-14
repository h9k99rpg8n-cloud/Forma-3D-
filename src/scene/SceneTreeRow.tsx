import {
  Boxes, Check, ChevronDown, ChevronRight, Copy, Eye, EyeOff, Folder,
  FolderInput, FolderOpen, FolderPlus, GripVertical, Lock, LockOpen,
  MoreVertical, Pencil, Trash2, X,
} from 'lucide-react';
import {FormEvent, PointerEvent as ReactPointerEvent, useEffect, useRef, useState} from 'react';
import {SceneObjectKind} from '../types/forma';
import {PrimitiveIcon} from './PrimitiveIcon';

interface SceneTreeRowProps {
  nodeType: 'object' | 'folder' | 'group';
  nodeId: string;
  name: string;
  subtitle: string;
  depth: number;
  kind?: SceneObjectKind;
  swatchHex?: string;
  selected: boolean;
  isOpenedGroup?: boolean;
  isDropTarget?: boolean;
  isBeingDragged?: boolean;
  effectiveVisible: boolean;
  effectiveLocked: boolean;
  ownVisible: boolean;
  ownLocked: boolean;
  collapsed?: boolean;
  hasChildren?: boolean;
  editing: boolean;
  menuOpen: boolean;
  multiSelectMode: boolean;
  multiChecked: boolean;
  onToggleMultiCheck: () => void;
  onSelect: () => void;
  onToggleCollapse?: () => void;
  onOpenGroup?: () => void;
  onCreateSubfolder?: () => void;
  onStartObjectDrag?: (e: ReactPointerEvent<HTMLElement>) => void;
  onStartEdit: () => void;
  onCommitRename: (nextName: string) => void;
  onCancelEdit: () => void;
  onToggleMenu: () => void;
  onDuplicate: () => void;
  onRequestMove: () => void;
  onRequestDelete: () => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
}

export function SceneTreeRow(props: SceneTreeRowProps) {
  const {
    nodeType, nodeId, name, subtitle, depth, kind, swatchHex, selected, isOpenedGroup,
    isDropTarget, isBeingDragged, effectiveVisible, effectiveLocked, ownVisible, ownLocked,
    collapsed, hasChildren, editing, menuOpen, multiSelectMode, multiChecked,
    onToggleMultiCheck, onSelect, onToggleCollapse, onOpenGroup, onCreateSubfolder,
    onStartObjectDrag, onStartEdit, onCommitRename, onCancelEdit, onToggleMenu,
    onDuplicate, onRequestMove, onRequestDelete, onToggleVisibility, onToggleLock,
  } = props;

  const [draft, setDraft] = useState(name);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) return;
    setDraft(name);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [editing, name]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onCommitRename(cleaned);
  };

  const containerState = isDropTarget
    ? 'bg-amber-500/20 border-amber-400 ring-2 ring-amber-400/70'
    : isBeingDragged
      ? 'bg-[#1D273B]/60 border-dashed border-amber-400/60 opacity-50'
      : selected && effectiveVisible
        ? 'bg-[#1D273B] border-orange-400/80 shadow-md'
        : !effectiveVisible
          ? 'bg-[#12161F] border-white/8 opacity-55'
          : nodeType === 'folder'
            ? 'bg-[#161C28] border-amber-400/20 hover:border-amber-400/40'
            : nodeType === 'group'
              ? 'bg-[#161F2D] border-sky-400/25 hover:border-sky-400/45'
              : 'bg-[#181E2B] border-white/10 hover:border-white/20';

  const padLeft = Math.min(4, depth) * 14;
  const showDragHandle = selected && nodeType === 'object' && !editing && !multiSelectMode && !menuOpen;

  return (
    <div
      data-folder-drop-id={nodeType === 'folder' ? nodeId : undefined}
      data-folder-drop-name={nodeType === 'folder' ? name : undefined}
      style={{marginLeft: `${padLeft}px`}}
      className={`rounded-2xl border p-2 transition-colors ${containerState}`}
    >
      {editing ? (
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onCancelEdit(); } }}
            maxLength={48}
            enterKeyHint="done"
            className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-[#0F131D] border border-blue-500 px-3 text-base font-medium text-[#F3F4F6] focus:outline-none"
          />
          <button type="submit" aria-label="Guardar nombre" className="min-w-[40px] min-h-[40px] rounded-xl bg-blue-600 text-white flex items-center justify-center cursor-pointer">
            <Check className="w-4 h-4" />
          </button>
          <button type="button" onClick={onCancelEdit} aria-label="Cancelar" className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0F131D] border border-white/10 text-[#9CA3AF] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <>
          <div className="flex items-center gap-1">
            {nodeType !== 'object' ? (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expandir' : 'Contraer'}
                className="w-7 h-9 rounded-lg flex items-center justify-center text-[#9CA3AF] hover:text-white shrink-0 cursor-pointer"
              >
                {hasChildren ? (collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : <span className="w-2" />}
              </button>
            ) : multiSelectMode ? (
              <input
                type="checkbox"
                checked={multiChecked}
                onChange={onToggleMultiCheck}
                aria-label={`Seleccionar ${name}`}
                className="w-5 h-5 mx-1.5 accent-blue-500 rounded cursor-pointer shrink-0"
              />
            ) : null}

            <button
              type="button"
              onClick={multiSelectMode && nodeType === 'object' ? onToggleMultiCheck : onSelect}
              className="flex-1 min-w-0 min-h-[44px] px-1 rounded-xl flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="w-9 h-9 rounded-xl bg-[#0F131D] border border-white/10 flex items-center justify-center shrink-0">
                {nodeType === 'folder' ? (
                  collapsed ? <Folder className="w-5 h-5 text-amber-300" /> : <FolderOpen className="w-5 h-5 text-amber-300" />
                ) : nodeType === 'group' ? (
                  <Boxes className="w-5 h-5 text-sky-300" />
                ) : kind ? (
                  <PrimitiveIcon kind={kind} className="w-5 h-5 text-blue-300" />
                ) : null}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-base font-semibold text-[#F3F4F6] truncate leading-tight">{name}</p>
                  {effectiveLocked && (
                    <span className="shrink-0 inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    </span>
                  )}
                  {isOpenedGroup && (
                    <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/30">
                      Abierto
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9CA3AF] flex items-center gap-1.5 truncate">
                  {swatchHex && (
                    <span className="w-2 h-2 rounded-full border border-white/30 shrink-0" style={{backgroundColor: swatchHex}} />
                  )}
                  <span className="truncate">{isDropTarget ? 'Soltar aquí dentro' : subtitle}</span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleLock}
              aria-label={ownLocked ? `Desbloquear ${name}` : `Bloquear ${name}`}
              aria-pressed={ownLocked}
              className={`min-w-[36px] min-h-[38px] rounded-xl flex items-center justify-center cursor-pointer ${
                ownLocked ? 'text-amber-300 bg-amber-500/15' : 'text-[#9CA3AF] hover:text-white hover:bg-white/10'
              }`}
            >
              {ownLocked ? <Lock className="w-4 h-4" /> : <LockOpen className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleVisibility}
              aria-label={ownVisible ? `Ocultar ${name}` : `Mostrar ${name}`}
              aria-pressed={!ownVisible}
              className={`min-w-[36px] min-h-[38px] rounded-xl flex items-center justify-center cursor-pointer ${
                ownVisible ? 'text-[#D1D5DB] hover:text-white hover:bg-white/10' : 'text-amber-300 bg-amber-500/10'
              }`}
            >
              {ownVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleMenu}
              aria-label={`Más acciones para ${name}`}
              aria-expanded={menuOpen}
              className={`min-w-[36px] min-h-[38px] rounded-xl flex items-center justify-center cursor-pointer ${
                menuOpen ? 'bg-blue-600/25 text-blue-300' : 'text-[#9CA3AF] hover:text-white hover:bg-white/10'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>

          {showDragHandle && onStartObjectDrag && (
            <div
              role="button"
              tabIndex={0}
              aria-label={`Arrastrar ${name} con el dedo a una carpeta`}
              onPointerDown={onStartObjectDrag}
              className="mt-2 px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/35 text-amber-200 flex items-center justify-between gap-2 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <span className="flex items-center gap-2 text-base font-medium leading-tight">
                <FolderInput className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span>Arrastrar a una carpeta</span>
              </span>
              <GripVertical className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            </div>
          )}

          {menuOpen && (
            <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
              <ActionChip icon={Pencil} label="Renombrar" onClick={onStartEdit} />
              <ActionChip icon={Copy} label="Duplicar" onClick={onDuplicate} />
              {nodeType !== 'object' && (
                <ActionChip icon={FolderInput} label="Mover a…" onClick={onRequestMove} />
              )}
              {nodeType === 'folder' && onCreateSubfolder && (
                <ActionChip icon={FolderPlus} label="Subcarpeta" onClick={onCreateSubfolder} />
              )}
              {nodeType === 'group' && onOpenGroup && (
                <ActionChip icon={FolderOpen} label="Abrir grupo" onClick={onOpenGroup} />
              )}
              <ActionChip icon={Trash2} label="Eliminar" danger onClick={onRequestDelete} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ActionChip({
  icon: Icon, label, danger = false, onClick,
}: {
  icon: typeof Pencil; label: string; danger?: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[38px] px-3 rounded-lg border text-base font-medium flex items-center gap-1.5 cursor-pointer ${
        danger
          ? 'bg-rose-500/12 border-rose-400/30 text-rose-300 hover:bg-rose-500/20'
          : 'bg-[#0F131D] border-white/10 text-[#E5E7EB] hover:bg-white/10'
      }`}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
