import {MutableRefObject, RefObject, useCallback, useRef, useState} from 'react';
import {SceneFolderRecord, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {createGroupFromSelection} from './hierarchyActions';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';

export function useSceneMultiSelect(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  foldersRef: MutableRefObject<SceneFolderRecord[]>;
  groupsRef: MutableRefObject<SceneGroupRecord[]>;
  controllerRef: RefObject<SceneEngineController | null>;
  clearLiveEdits: () => void;
  clearModelingSessions: () => void;
  commitFullState: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    nextSelectedId: string | null
  ) => void;
  applyAndSyncSnapshot: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    preferredId: string | null,
    actionType?: Exclude<HistoryActionType, 'base'>,
    labelName?: string
  ) => void;
}) {
  const {
    objectsRef, foldersRef, groupsRef, controllerRef,
    clearLiveEdits, clearModelingSessions, commitFullState, applyAndSyncSnapshot,
  } = params;

  const [openedGroupId, setOpenedGroupId] = useState<string | null>(null);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const openedGroupIdRef = useRef<string | null>(openedGroupId);
  openedGroupIdRef.current = openedGroupId;

  const openGroupForEdit = useCallback(
    (groupId: string | null) => {
      openedGroupIdRef.current = groupId;
      setOpenedGroupId(groupId);
      controllerRef.current?.setOpenedGroupId(groupId);
      if (groupId) {
        const firstChild = objectsRef.current.find((o) => o.groupId === groupId && o.visible !== false);
        const nextSel = firstChild ? firstChild.id : null;
        clearLiveEdits();
        commitFullState(objectsRef.current, foldersRef.current, groupsRef.current, nextSel);
        controllerRef.current?.selectObjectById(nextSel);
      }
    },
    [clearLiveEdits, commitFullState, controllerRef, foldersRef, groupsRef, objectsRef]
  );

  const closeOpenedGroup = useCallback(() => {
    const prevId = openedGroupIdRef.current;
    openedGroupIdRef.current = null;
    setOpenedGroupId(null);
    controllerRef.current?.setOpenedGroupId(null);
    if (prevId && groupsRef.current.some((g) => g.id === prevId && g.visible !== false)) {
      clearLiveEdits();
      commitFullState(objectsRef.current, foldersRef.current, groupsRef.current, prevId);
      controllerRef.current?.selectObjectById(prevId);
    }
  }, [clearLiveEdits, commitFullState, controllerRef, foldersRef, groupsRef, objectsRef]);

  const enterMultiSelectMode = useCallback(() => {
    clearLiveEdits();
    clearModelingSessions();
    setMultiSelectMode(true);
    setMultiSelectedIds([]);
    controllerRef.current?.setMultiSelectMode(true);
    controllerRef.current?.setMultiSelectedIds([]);
    commitFullState(objectsRef.current, foldersRef.current, groupsRef.current, null);
  }, [clearLiveEdits, clearModelingSessions, commitFullState, controllerRef, foldersRef, groupsRef, objectsRef]);

  const exitMultiSelectMode = useCallback(() => {
    setMultiSelectMode(false);
    setMultiSelectedIds([]);
    controllerRef.current?.setMultiSelectMode(false);
  }, [controllerRef]);

  const toggleMultiSelectId = useCallback(
    (id: string) => {
      if (!objectsRef.current.some((o) => o.id === id)) return;
      setMultiSelectedIds((prev) => {
        const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
        controllerRef.current?.setMultiSelectedIds(next);
        return next;
      });
    },
    [controllerRef, objectsRef]
  );

  const createGroup = useCallback(
    (selectedIds: string[], name?: string) => {
      const res = createGroupFromSelection(
        {objects: objectsRef.current, folders: foldersRef.current, groups: groupsRef.current},
        selectedIds,
        name
      );
      if (!res) return false;
      setMultiSelectMode(false);
      setMultiSelectedIds([]);
      controllerRef.current?.setMultiSelectMode(false);
      applyAndSyncSnapshot(
        res.objects, res.folders, res.groups, res.createdGroup.id, 'group_create', res.createdGroup.name
      );
      return true;
    },
    [applyAndSyncSnapshot, controllerRef, foldersRef, groupsRef, objectsRef]
  );

  return {
    openedGroupId, openedGroupIdRef, setOpenedGroupId,
    multiSelectMode, multiSelectedIds,
    openGroupForEdit, closeOpenedGroup,
    enterMultiSelectMode, exitMultiSelectMode, toggleMultiSelectId, createGroup,
  };
}
