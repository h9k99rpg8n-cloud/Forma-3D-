import {FolderPlus, Home} from 'lucide-react';
import {PointerEvent as ReactPointerEvent, RefObject} from 'react';
import {MoveTargetNode} from './SceneOutlinerMoveSheet';
import {OutlinerTreeItem} from './sceneOutlinerTree';
import {SceneTreeRow} from './SceneTreeRow';
import {OutlinerDragState} from './useOutlinerDragDrop';

interface SceneOutlinerBodyProps {
  listScrollRef: RefObject<HTMLDivElement | null>;
  rows: OutlinerTreeItem[];
  dragState: OutlinerDragState | null;
  selectedObjectId: string | null;
  openedGroupId: string | null;
  editingKey: string | null;
  menuKey: string | null;
  multiSelectMode: boolean;
  multiSelectedIds: string[];
  onCreateFolder: (name?: string, parentFolderId?: string | null) => void;
  onSelectObject: (id: string) => void;
  onOpenGroup: (groupId: string) => void;
  onCloseSheet: () => void;
  onToggleCollapsed: (nodeType: 'folder' | 'group', id: string) => void;
  onToggleMultiSelectId: (id: string) => void;
  onStartObjectDrag: (
    e: ReactPointerEvent<HTMLElement>,
    payload: {
      objectId: string;
      objectName: string;
      currentFolderId: string | null;
      currentGroupId: string | null;
    }
  ) => void;
  onSetEditingKey: (key: string | null) => void;
  onSetMenuKey: (updater: (prev: string | null) => string | null) => void;
  onSetMoveTarget: (target: MoveTargetNode | null) => void;
  onRenameNode: (nodeType: 'object' | 'folder' | 'group', id: string, nextName: string) => void;
  onDuplicateNode: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onRequestDeleteNode: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onToggleVisibility: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onToggleLock: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
}

export function SceneOutlinerBody({
  listScrollRef,
  rows,
  dragState,
  selectedObjectId,
  openedGroupId,
  editingKey,
  menuKey,
  multiSelectMode,
  multiSelectedIds,
  onCreateFolder,
  onSelectObject,
  onOpenGroup,
  onCloseSheet,
  onToggleCollapsed,
  onToggleMultiSelectId,
  onStartObjectDrag,
  onSetEditingKey,
  onSetMenuKey,
  onSetMoveTarget,
  onRenameNode,
  onDuplicateNode,
  onRequestDeleteNode,
  onToggleVisibility,
  onToggleLock,
}: SceneOutlinerBodyProps) {
  const showRootDropZone = Boolean(
    dragState && (dragState.currentFolderId || dragState.currentGroupId)
  );

  return (
    <div
      ref={listScrollRef}
      className="flex-1 min-h-0 overflow-y-auto scroll-anchored px-3 py-3 space-y-2 touch-pan-y"
    >
      {showRootDropZone && (
        <div
          data-folder-drop-id="__root__"
          data-folder-drop-name="Escena (raíz)"
          className={`rounded-2xl border-2 border-dashed px-3.5 py-2.5 flex items-center gap-2 text-base font-medium transition-colors ${
            dragState?.hoverDropId === '__root__'
              ? 'border-blue-400 bg-blue-500/20 text-blue-100'
              : 'border-white/20 bg-[#181E2B] text-[#D1D5DB]'
          }`}
        >
          <Home className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <span>Soltar aquí para sacar a Escena</span>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-[#181E2B] border border-white/10 px-4 py-7 text-center space-y-3">
          <p className="text-base font-medium text-[#D1D5DB]">
            Todavía no hay elementos. Agrega un objeto, luz, Delka o crea una carpeta.
          </p>
          <button
            type="button"
            onClick={() => onCreateFolder()}
            className="min-h-[42px] px-4 rounded-xl bg-amber-500/15 border border-amber-400/35 text-base font-semibold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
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
            isDropTarget={row.nodeType === 'folder' && dragState?.hoverDropId === row.nodeId}
            isBeingDragged={row.nodeType === 'object' && dragState?.objectId === row.nodeId}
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
                    onCloseSheet();
                  }
                : undefined
            }
            onCreateSubfolder={
              row.nodeType === 'folder'
                ? () => {
                    onSetMenuKey(() => null);
                    onCreateFolder(undefined, row.nodeId);
                  }
                : undefined
            }
            onStartObjectDrag={
              row.nodeType === 'object'
                ? (e) =>
                    onStartObjectDrag(e, {
                      objectId: row.nodeId,
                      objectName: row.name,
                      currentFolderId: row.currentFolderId ?? null,
                      currentGroupId: row.currentGroupId ?? null,
                    })
                : undefined
            }
            onStartEdit={() => {
              onSetMenuKey(() => null);
              onSetEditingKey(row.key);
            }}
            onCommitRename={(nextName) => {
              onRenameNode(row.nodeType, row.nodeId, nextName);
              onSetEditingKey(null);
            }}
            onCancelEdit={() => onSetEditingKey(null)}
            onToggleMenu={() => onSetMenuKey((prev) => (prev === row.key ? null : row.key))}
            onDuplicate={() => {
              onSetMenuKey(() => null);
              onDuplicateNode(row.nodeType, row.nodeId);
            }}
            onRequestMove={() => {
              onSetMenuKey(() => null);
              onSetMoveTarget({
                nodeType: row.nodeType,
                nodeId: row.nodeId,
                name: row.name,
                currentFolderId: row.currentFolderId,
                currentGroupId: row.currentGroupId,
              });
            }}
            onRequestDelete={() => {
              onSetMenuKey(() => null);
              onRequestDeleteNode(row.nodeType, row.nodeId);
            }}
            onToggleVisibility={() => onToggleVisibility(row.nodeType, row.nodeId)}
            onToggleLock={() => onToggleLock(row.nodeType, row.nodeId)}
          />
        ))
      )}
    </div>
  );
}
