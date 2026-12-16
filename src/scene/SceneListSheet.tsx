import {CSSProperties, useEffect, useMemo, useRef, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {
  EditorSettings,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {DEFAULT_SCENE_PANEL_SIZE} from '../storage/editorSettingsStore';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {OutlinerDragOverlay} from './OutlinerDragOverlay';
import {SceneListHeader} from './SceneListHeader';
import {SceneOutlinerBody} from './SceneOutlinerBody';
import {MoveTargetNode, SceneOutlinerMoveSheet} from './SceneOutlinerMoveSheet';
import {SceneOutlinerToolbar} from './SceneOutlinerToolbar';
import {isCameraKind} from './sceneCameraCatalog';
import {buildOutlinerRows} from './sceneOutlinerTree';
import {isTextKind} from './textCatalog';
import {useOutlinerDragDrop} from './useOutlinerDragDrop';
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
  onCreateModelFromSelection: () => void;
}

export function SceneListSheet(props: SceneListSheetProps) {
  const {
    open, objects, folders, groups, selectedObjectId, openedGroupId,
    multiSelectMode, multiSelectedIds, editorSettings, onChangeSettings, onClose,
    onSelectObject, onOpenGroup, onCreateFolder, onRenameNode, onDuplicateNode,
    onRequestDeleteNode, onMoveNode, onToggleVisibility, onToggleLock, onToggleCollapsed,
    onEnterMultiSelect, onExitMultiSelect, onToggleMultiSelectId, onCreateGroupFromSelection,
    onCreateModelFromSelection,
  } = props;

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<MoveTargetNode | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const {dragState, startObjectDrag} = useOutlinerDragDrop({
    open,
    scrollContainerRef: listScrollRef,
    onMoveObjectToFolder: (objectId, folderId) =>
      onMoveNode('object', objectId, {folderId, groupId: null}),
  });

  const {
    sheetRef, kbMaxHeight, stopCanvasBleed,
    handleHeaderPointerDown, handleHeaderPointerMove, finishHeaderDrag,
  } = useSwipeDrawer(open && !editingKey && !moveTarget && !dragState, onClose);

  useEffect(() => {
    if (!open) {
      setEditingKey(null);
      setMenuKey(null);
      setMoveTarget(null);
    }
  }, [open]);

  const {mounted, closing} = useAnimatedPresence(open, true, 150);

  const rows = useMemo(
    () => (mounted ? buildOutlinerRows(objects, folders, groups) : []),
    [mounted, objects, folders, groups]
  );

  if (!mounted) return null;

  const lightCount = objects.filter((item) => isLightKind(item.kind)).length;
  const cameraCount = objects.filter((item) => isCameraKind(item.kind)).length;
  const delkaCount = objects.filter((item) => isDelkaKind(item.kind)).length;
  const textCount = objects.filter((item) => isTextKind(item.kind)).length;
  const meshCount = objects.length - lightCount - cameraCount - delkaCount - textCount;
  const panelSize = editorSettings.scenePanelSize ?? DEFAULT_SCENE_PANEL_SIZE;
  const desktopWidth = Math.round(296 + (panelSize - 36) * 4);

  const sheetStyle: CSSProperties & Record<string, string | number | undefined> = {
    '--scene-h': `${panelSize}dvh`,
    '--scene-w': `min(${desktopWidth}px, calc(100vw - env(safe-area-inset-left, 0px) - 0.75rem))`,
    maxHeight: kbMaxHeight ? `${kbMaxHeight}px` : undefined,
    paddingTop: 'max(env(safe-area-inset-top, 0px), 4px)',
    paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
    paddingLeft: 'env(safe-area-inset-left, 0px)',
    paddingRight: 'env(safe-area-inset-right, 0px)',
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end bg-black/35 touch-none ${
          closing ? 'pointer-events-none animate-forma-fade-out' : 'animate-forma-fade'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Jerarquía de Escena"
        onPointerDown={stopCanvasBleed}
        onTouchStart={stopCanvasBleed}
        onClick={onClose}
      >
        <div
          ref={sheetRef}
          className={`w-full md:w-[var(--scene-w)] max-h-[var(--scene-h)] md:max-h-none md:h-full rounded-t-3xl md:rounded-l-3xl md:rounded-tr-none bg-[#141821] border-t md:border-t-0 md:border-l border-white/15 shadow-2xl flex flex-col transition-[width,max-height] duration-150 touch-pan-y ${
            closing ? 'animate-forma-sheet-out' : 'animate-forma-sheet'
          }`}
          style={sheetStyle}
          onPointerDown={stopCanvasBleed}
          onTouchStart={stopCanvasBleed}
          onClick={(e) => e.stopPropagation()}
        >
          <SceneListHeader
            objectCount={objects.length}
            meshCount={meshCount}
            lightCount={lightCount}
            cameraCount={cameraCount}
            textCount={textCount}
            delkaCount={delkaCount}
            groupCount={groups.length}
            onClose={onClose}
            onPointerDown={handleHeaderPointerDown}
            onPointerMove={handleHeaderPointerMove}
            onPointerUp={(e) => finishHeaderDrag(e, false)}
            onPointerCancel={(e) => finishHeaderDrag(e, true)}
          />

          <SceneOutlinerToolbar
            panelSize={panelSize}
            multiSelectActive={multiSelectMode}
            selectedCount={multiSelectedIds.length}
            onPanelSizeChange={(nextSize) =>
              onChangeSettings({...editorSettings, scenePanelSize: nextSize})
            }
            onCreateFolder={() => onCreateFolder()}
            onToggleMultiSelect={() => (multiSelectMode ? onExitMultiSelect() : onEnterMultiSelect())}
            onCreateGroupFromSelection={onCreateGroupFromSelection}
            onCreateModelFromSelection={onCreateModelFromSelection}
          />

          <SceneOutlinerBody
            listScrollRef={listScrollRef}
            rows={rows}
            dragState={dragState}
            selectedObjectId={selectedObjectId}
            openedGroupId={openedGroupId}
            editingKey={editingKey}
            menuKey={menuKey}
            multiSelectMode={multiSelectMode}
            multiSelectedIds={multiSelectedIds}
            onCreateFolder={onCreateFolder}
            onSelectObject={onSelectObject}
            onOpenGroup={onOpenGroup}
            onCloseSheet={onClose}
            onToggleCollapsed={onToggleCollapsed}
            onToggleMultiSelectId={onToggleMultiSelectId}
            onStartObjectDrag={startObjectDrag}
            onSetEditingKey={setEditingKey}
            onSetMenuKey={setMenuKey}
            onSetMoveTarget={setMoveTarget}
            onRenameNode={onRenameNode}
            onDuplicateNode={onDuplicateNode}
            onRequestDeleteNode={onRequestDeleteNode}
            onToggleVisibility={onToggleVisibility}
            onToggleLock={onToggleLock}
          />
        </div>
      </div>

      <OutlinerDragOverlay drag={dragState} />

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
