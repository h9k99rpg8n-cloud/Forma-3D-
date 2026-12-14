import {FolderPlus, Layers, X} from 'lucide-react';
import {CSSProperties, useEffect, useMemo, useState} from 'react';
import {
  EditorSettings,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {DEFAULT_SCENE_PANEL_SIZE} from '../storage/editorSettingsStore';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {isTextKind} from './textCatalog';
import {MoveTargetNode, SceneOutlinerMoveSheet} from './SceneOutlinerMoveSheet';
import {SceneOutlinerToolbar} from './SceneOutlinerToolbar';
import {buildOutlinerRows} from './sceneOutlinerTree';
import {SceneTreeRow} from './SceneTreeRow';
import {useSwipeDrawer} from './useSwipeDrawer';

interface SceneListSheetProps {
  open: boolean;
  objects: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  selectedObjectId: string | null;
  openedGroupId: string | null;
  multiSelectMode: boolean;
  multiSelectedIds: string[];
  editorSettings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
  onClose: () => void;
  onSelectObject: (id: string) => void;
  onOpenGroup: (groupId: string) => void;
  onCreateFolder: (name?: string, parentFolderId?: string | null) => void;
  onRenameNode: (nodeType: 'object' | 'folder' | 'group', id: string, nextName: string) => void;
  onDuplicateNode: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onRequestDeleteNode: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onMoveNode: (
    nodeType: 'object' | 'folder' | 'group',
    id: string,
    dest: {folderId?: string | null; groupId?: string | null}
  ) => void;
  onToggleVisibility: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onToggleLock: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onToggleCollapsed: (nodeType: 'folder' | 'group', id: string) => void;
  onEnterMultiSelect: () => void;
  onExitMultiSelect: () => void;
  onToggleMultiSelectId: (id: string) => void;
  onCreateGroupFromSelection: () => void;
}

export function SceneListSheet(props: SceneListSheetProps) {
  const {
    open, objects, folders, groups, selectedObjectId, openedGroupId,
    multiSelectMode, multiSelectedIds, editorSettings, onChangeSettings, onClose,
    onSelectObject, onOpenGroup, onCreateFolder, onRenameNode, onDuplicateNode,
    onRequestDeleteNode, onMoveNode, onToggleVisibility, onToggleLock, onToggleCollapsed,
    onEnterMultiSelect, onExitMultiSelect, onToggleMultiSelectId, onCreateGroupFromSelection,
  } = props;

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<MoveTargetNode | null>(null);

  const {
    sheetRef, kbMaxHeight, stopCanvasBleed,
    handleHeaderPointerDown, handleHeaderPointerMove, finishHeaderDrag,
  } = useSwipeDrawer(open && !editingKey && !moveTarget, onClose);

  useEffect(() => {
    if (!open) {
      setEditingKey(null);
      setMenuKey(null);
      setMoveTarget(null);
    }
  }, [open]);

  const rows = useMemo(
    () => (open ? buildOutlinerRows(objects, folders, groups) : []),
    [open, objects, folders, groups]
  );

  if (!open) return null;

  const lightCount = objects.filter((item) => isLightKind(item.kind)).length;
  const delkaCount = objects.filter((item) => isDelkaKind(item.kind)).length;
  const textCount = objects.filter((item) => isTextKind(item.kind)).length;
  const meshCount = objects.length - lightCount - delkaCount - textCount;
  const panelSize = editorSettings.scenePanelSize ?? DEFAULT_SCENE_PANEL_SIZE;
  const desktopWidth = Math.round(296 + (panelSize - 36) * 4);

  const sheetStyle: CSSProperties & Record<string, string | number | undefined> = {
    '--scene-h': `${panelSize}dvh`,
    '--scene-w': `${desktopWidth}px`,
    maxHeight: kbMaxHeight ? `${kbMaxHeight}px` : undefined,
    paddingTop: 'env(safe-area-inset-top, 0px)',
    paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
    paddingRight: 'env(safe-area-inset-right, 0px)',
  };

  const handlePanelSizeChange = (nextSize: number) => {
    onChangeSettings({...editorSettings, scenePanelSize: nextSize});
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end bg-black/35 touch-none animate-forma-fade"
        role="dialog"
        aria-modal="true"
        aria-label="Jerarquía de Escena"
        onPointerDown={stopCanvasBleed}
        onTouchStart={stopCanvasBleed}
        onClick={onClose}
      >
        <div
          ref={sheetRef}
          className="w-full md:w-[var(--scene-w)] max-h-[var(--scene-h)] md:max-h-none md:h-full rounded-t-3xl md:rounded-l-3xl md:rounded-tr-none bg-[#141821] border-t md:border-t-0 md:border-l border-white/15 shadow-2xl flex flex-col transition-[width,max-height] duration-150 touch-pan-y animate-forma-sheet"
          style={sheetStyle}
          onPointerDown={stopCanvasBleed}
          onTouchStart={stopCanvasBleed}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="px-4 pt-2.5 pb-3 border-b border-white/10 shrink-0 touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={handleHeaderPointerDown}
            onPointerMove={handleHeaderPointerMove}
            onPointerUp={(e) => finishHeaderDrag(e, false)}
            onPointerCancel={(e) => finishHeaderDrag(e, true)}
          >
            <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5 md:hidden" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Layers className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
                    Escena
                  </h2>
                  <p className="text-xs font-mono-tabular text-[#9CA3AF] truncate">
                    {objects.length} {objects.length === 1 ? 'objeto' : 'objetos'} · {meshCount} mallas · {lightCount} luces
                    {textCount > 0 ? ` · ${textCount} ${textCount === 1 ? 'texto' : 'textos'}` : ''}
                    {delkaCount > 0 ? ` · ${delkaCount} ${delkaCount === 1 ? 'Delka' : 'Delkas'}` : ''}
                    {groups.length > 0 ? ` · ${groups.length} grupos` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar Escena"
                className="min-w-[44px] min-h-[44px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 active:scale-[0.95] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <SceneOutlinerToolbar
            panelSize={panelSize}
            multiSelectActive={multiSelectMode}
            selectedCount={multiSelectedIds.length}
            onPanelSizeChange={handlePanelSizeChange}
            onCreateFolder={() => onCreateFolder()}
            onToggleMultiSelect={() => (multiSelectMode ? onExitMultiSelect() : onEnterMultiSelect())}
            onCreateGroupFromSelection={onCreateGroupFromSelection}
          />

          <div className="flex-1 min-h-0 overflow-y-auto scroll-anchored px-3 py-3 space-y-2 touch-pan-y">
            {rows.length === 0 ? (
              <div className="rounded-2xl bg-[#181E2B] border border-white/10 px-4 py-7 text-center space-y-3">
                <p className="text-sm font-medium text-[#D1D5DB]">
                  Todavía no hay elementos. Agrega un objeto, luz, Delka o crea una carpeta.
                </p>
                <button
                  type="button"
                  onClick={() => onCreateFolder()}
                  className="min-h-[42px] px-4 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Nueva carpeta</span>
                </button>
              </div>
            ) : (
              rows.map((row) => (
                <SceneTreeRow
                  key={row.key}
                  nodeType={row.nodeType}
                  nodeId={row.nodeId}
                  name={row.name}
                  subtitle={row.subtitle}
                  depth={row.depth}
                  kind={row.kind}
                  swatchHex={row.swatchHex}
                  selected={row.nodeType !== 'folder' && selectedObjectId === row.nodeId}
                  isOpenedGroup={row.nodeType === 'group' && openedGroupId === row.nodeId}
                  effectiveVisible={row.effectiveVisible}
                  effectiveLocked={row.effectiveLocked}
                  ownVisible={row.ownVisible}
                  ownLocked={row.ownLocked}
                  collapsed={row.collapsed}
                  hasChildren={row.hasChildren}
                  editing={editingKey === row.key}
                  menuOpen={menuKey === row.key}
                  multiSelectMode={multiSelectMode}
                  multiChecked={row.nodeType === 'object' && multiSelectedIds.includes(row.nodeId)}
                  onToggleMultiCheck={() => onToggleMultiSelectId(row.nodeId)}
                  onSelect={() => {
                    if (row.nodeType === 'folder') onToggleCollapsed('folder', row.nodeId);
                    else onSelectObject(row.nodeId);
                  }}
                  onToggleCollapse={
                    row.nodeType === 'object'
                      ? undefined
                      : () => onToggleCollapsed(row.nodeType as 'folder' | 'group', row.nodeId)
                  }
                  onOpenGroup={
                    row.nodeType === 'group'
                      ? () => {
                          onOpenGroup(row.nodeId);
                          onClose();
                        }
                      : undefined
                  }
                  onCreateSubfolder={
                    row.nodeType === 'folder'
                      ? () => {
                          setMenuKey(null);
                          onCreateFolder(undefined, row.nodeId);
                        }
                      : undefined
                  }
                  onStartEdit={() => {
                    setMenuKey(null);
                    setEditingKey(row.key);
                  }}
                  onCommitRename={(nextName) => {
                    onRenameNode(row.nodeType, row.nodeId, nextName);
                    setEditingKey(null);
                  }}
                  onCancelEdit={() => setEditingKey(null)}
                  onToggleMenu={() => setMenuKey((prev) => (prev === row.key ? null : row.key))}
                  onDuplicate={() => {
                    setMenuKey(null);
                    onDuplicateNode(row.nodeType, row.nodeId);
                  }}
                  onRequestMove={() => {
                    setMenuKey(null);
                    setMoveTarget({
                      nodeType: row.nodeType,
                      nodeId: row.nodeId,
                      name: row.name,
                      currentFolderId: row.currentFolderId,
                      currentGroupId: row.currentGroupId,
                    });
                  }}
                  onRequestDelete={() => {
                    setMenuKey(null);
                    onRequestDeleteNode(row.nodeType, row.nodeId);
                  }}
                  onToggleVisibility={() => onToggleVisibility(row.nodeType, row.nodeId)}
                  onToggleLock={() => onToggleLock(row.nodeType, row.nodeId)}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <SceneOutlinerMoveSheet
        target={moveTarget}
        folders={folders}
        groups={groups}
        onClose={() => setMoveTarget(null)}
        onMove={onMoveNode}
      />
    </>
  );
}
