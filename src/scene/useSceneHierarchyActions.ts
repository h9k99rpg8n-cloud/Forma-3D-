import {MutableRefObject, RefObject, useCallback, useRef, useState} from 'react';
import {SceneFolderRecord, SceneGroupRecord, SceneObjectRecord, SkySettings} from '../types/forma';
import {
  createFolderInScene,
  deleteFolderInScene,
  deleteGroupInScene,
  deleteObjectInScene,
  duplicateFolderInScene,
  duplicateGroupInScene,
  duplicateObjectInScene,
  moveHierarchyNode,
} from './hierarchyActions';
import {isGroupEffectivelyLocked, isObjectEffectivelyLocked} from './hierarchyMath';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';
import {ObjectTransformPayload} from './transformController';
import {useSceneMultiSelect} from './useSceneMultiSelect';

export function mergeLiveGroupState(
  groups: SceneGroupRecord[],
  selectedId: string | null,
  liveTransform: ObjectTransformPayload | null
): SceneGroupRecord | null {
  if (!selectedId) return null;
  const grp = groups.find((g) => g.id === selectedId) ?? null;
  if (!grp) return null;
  if (liveTransform && liveTransform.id === grp.id) {
    return {...grp, position: liveTransform.position, rotation: liveTransform.rotation, scale: liveTransform.scale};
  }
  return grp;
}

export function useSceneHierarchyActions(params: {
  initialFolders: SceneFolderRecord[];
  initialGroups: SceneGroupRecord[];
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  clearLiveEdits: () => void;
  clearModelingSessions: () => void;
  onDuplicateSelectMoveRef?: MutableRefObject<(() => void) | null>;
  commitFullState: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    nextSelectedId: string | null
  ) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    folders?: SceneFolderRecord[];
    groups?: SceneGroupRecord[];
    targetId: string | null;
    sky?: SkySettings;
  }) => void;
}) {
  const {
    initialFolders, initialGroups, objectsRef, selectedIdRef, controllerRef,
    clearLiveEdits, clearModelingSessions, onDuplicateSelectMoveRef, commitFullState, recordStep,
  } = params;

  const [folders, setFolders] = useState<SceneFolderRecord[]>(initialFolders);
  const [groups, setGroups] = useState<SceneGroupRecord[]>(initialGroups);
  const foldersRef = useRef<SceneFolderRecord[]>(initialFolders);
  foldersRef.current = folders;
  const groupsRef = useRef<SceneGroupRecord[]>(initialGroups);
  groupsRef.current = groups;

  const applyAndSyncSnapshot = useCallback(
    (
      nextObjects: SceneObjectRecord[],
      nextFolders: SceneFolderRecord[],
      nextGroups: SceneGroupRecord[],
      preferredId: string | null,
      actionType?: Exclude<HistoryActionType, 'base'>,
      labelName?: string
    ) => {
      clearLiveEdits();
      clearModelingSessions();
      foldersRef.current = nextFolders;
      groupsRef.current = nextGroups;
      setFolders(nextFolders);
      setGroups(nextGroups);
      const resolvedId =
        controllerRef.current?.syncObjectsSnapshot(nextObjects, preferredId, nextFolders, nextGroups) ?? preferredId;
      commitFullState(nextObjects, nextFolders, nextGroups, resolvedId);
      if (actionType && labelName) {
        recordStep({actionType, objectName: labelName, objects: nextObjects, folders: nextFolders, groups: nextGroups, targetId: resolvedId});
      }
    },
    [clearLiveEdits, clearModelingSessions, commitFullState, controllerRef, recordStep]
  );

  const syncMetadataOnly = useCallback(
    (
      nextObjects: SceneObjectRecord[],
      nextFolders: SceneFolderRecord[],
      nextGroups: SceneGroupRecord[],
      nextSelectedId: string | null,
      actionType?: Exclude<HistoryActionType, 'base'>,
      labelName?: string
    ) => {
      foldersRef.current = nextFolders;
      groupsRef.current = nextGroups;
      setFolders(nextFolders);
      setGroups(nextGroups);
      commitFullState(nextObjects, nextFolders, nextGroups, nextSelectedId);
      controllerRef.current?.syncHierarchyMetadata(nextObjects, nextFolders, nextGroups);
      controllerRef.current?.selectObjectById(nextSelectedId);
      if (actionType && labelName) {
        recordStep({actionType, objectName: labelName, objects: nextObjects, folders: nextFolders, groups: nextGroups, targetId: nextSelectedId});
      }
    },
    [commitFullState, controllerRef, recordStep]
  );

  const multi = useSceneMultiSelect({
    objectsRef, foldersRef, groupsRef, controllerRef,
    clearLiveEdits, clearModelingSessions, commitFullState, applyAndSyncSnapshot,
  });

  const createFolder = useCallback(
    (name?: string, parentFolderId: string | null = null) => {
      const res = createFolderInScene({objects: objectsRef.current, folders: foldersRef.current, groups: groupsRef.current}, name, parentFolderId);
      syncMetadataOnly(res.objects, res.folders, res.groups, selectedIdRef.current, 'folder_create', res.createdFolder.name);
      return res.createdFolder.id;
    },
    [objectsRef, selectedIdRef, syncMetadataOnly]
  );

  const renameNode = useCallback(
    (nodeType: 'object' | 'folder' | 'group', nodeId: string, nextName: string) => {
      const cleaned = nextName.trim();
      if (!cleaned) return;
      if (nodeType === 'folder') {
        const cur = foldersRef.current.find((f) => f.id === nodeId);
        if (!cur || cur.name === cleaned) return;
        const nextFolders = foldersRef.current.map((f) => (f.id === nodeId ? {...f, name: cleaned} : f));
        syncMetadataOnly(objectsRef.current, nextFolders, groupsRef.current, selectedIdRef.current, 'folder_rename', `${cur.name} → ${cleaned}`);
      } else if (nodeType === 'group') {
        const cur = groupsRef.current.find((g) => g.id === nodeId);
        if (!cur || cur.name === cleaned) return;
        controllerRef.current?.renameObjectMesh(nodeId, cleaned);
        const nextGroups = groupsRef.current.map((g) => (g.id === nodeId ? {...g, name: cleaned} : g));
        syncMetadataOnly(objectsRef.current, foldersRef.current, nextGroups, selectedIdRef.current, 'rename', `${cur.name} → ${cleaned}`);
      } else {
        const cur = objectsRef.current.find((o) => o.id === nodeId);
        if (!cur || cur.name === cleaned) return;
        controllerRef.current?.renameObjectMesh(nodeId, cleaned);
        const nextObjects = objectsRef.current.map((o) => (o.id === nodeId ? {...o, name: cleaned} : o));
        syncMetadataOnly(nextObjects, foldersRef.current, groupsRef.current, selectedIdRef.current, 'rename', `${cur.name} → ${cleaned}`);
      }
    },
    [controllerRef, objectsRef, selectedIdRef, syncMetadataOnly]
  );

  const duplicateNode = useCallback(
    (nodeType: 'object' | 'folder' | 'group', nodeId: string) => {
      const snap = {objects: objectsRef.current, folders: foldersRef.current, groups: groupsRef.current};
      if (nodeType === 'object') {
        const res = duplicateObjectInScene(snap, nodeId);
        if (res) {
          applyAndSyncSnapshot(res.objects, res.folders, res.groups, res.createdId, 'duplicate', res.createdName);
          onDuplicateSelectMoveRef?.current?.();
        }
      } else if (nodeType === 'group') {
        const res = duplicateGroupInScene(snap, nodeId);
        if (res) {
          applyAndSyncSnapshot(res.objects, res.folders, res.groups, res.createdGroup.id, 'duplicate', res.createdGroup.name);
          onDuplicateSelectMoveRef?.current?.();
        }
      } else {
        const res = duplicateFolderInScene(snap, nodeId);
        if (res) applyAndSyncSnapshot(res.objects, res.folders, res.groups, selectedIdRef.current, 'duplicate', res.createdName);
      }
    },
    [applyAndSyncSnapshot, objectsRef, onDuplicateSelectMoveRef, selectedIdRef]
  );

  const deleteNode = useCallback(
    (nodeType: 'object' | 'folder' | 'group', nodeId: string, mode: 'keep_children' | 'delete_all' | 'ungroup' = 'delete_all') => {
      const snap = {objects: objectsRef.current, folders: foldersRef.current, groups: groupsRef.current};
      if (nodeType === 'object') {
        const res = deleteObjectInScene(snap, nodeId);
        if (res) applyAndSyncSnapshot(res.objects, res.folders, res.groups, selectedIdRef.current === nodeId ? null : selectedIdRef.current, 'delete', res.deletedName);
      } else if (nodeType === 'group') {
        const groupMode = mode === 'ungroup' ? 'ungroup' : 'delete_all';
        const res = deleteGroupInScene(snap, nodeId, groupMode);
        if (!res) return;
        if (multi.openedGroupIdRef.current === nodeId) {
          multi.setOpenedGroupId(null);
          controllerRef.current?.setOpenedGroupId(null);
        }
        applyAndSyncSnapshot(
          res.objects, res.folders, res.groups,
          selectedIdRef.current === nodeId ? null : selectedIdRef.current,
          groupMode === 'ungroup' ? 'group_ungroup' : 'delete', res.deletedName
        );
      } else {
        const res = deleteFolderInScene(snap, nodeId, mode === 'keep_children' ? 'keep_children' : 'delete_all');
        if (res) applyAndSyncSnapshot(res.objects, res.folders, res.groups, selectedIdRef.current, 'folder_delete', res.deletedName);
      }
    },
    [applyAndSyncSnapshot, controllerRef, multi, objectsRef, selectedIdRef]
  );

  const moveNode = useCallback(
    (nodeType: 'object' | 'folder' | 'group', nodeId: string, target: {folderId?: string | null; groupId?: string | null}) => {
      const res = moveHierarchyNode({objects: objectsRef.current, folders: foldersRef.current, groups: groupsRef.current}, nodeType, nodeId, target);
      if (res) applyAndSyncSnapshot(res.next.objects, res.next.folders, res.next.groups, selectedIdRef.current, 'folder_move', res.movedName);
    },
    [applyAndSyncSnapshot, objectsRef, selectedIdRef]
  );

  const toggleNodeVisibility = useCallback(
    (nodeType: 'object' | 'folder' | 'group', nodeId: string) => {
      if (nodeType === 'folder') {
        const t = foldersRef.current.find((f) => f.id === nodeId);
        if (!t) return;
        const v = t.visible === false;
        syncMetadataOnly(objectsRef.current, foldersRef.current.map((f) => (f.id === nodeId ? {...f, visible: v} : f)), groupsRef.current, selectedIdRef.current, v ? 'show' : 'hide', t.name);
      } else if (nodeType === 'group') {
        const t = groupsRef.current.find((g) => g.id === nodeId);
        if (!t) return;
        const v = t.visible === false;
        syncMetadataOnly(objectsRef.current, foldersRef.current, groupsRef.current.map((g) => (g.id === nodeId ? {...g, visible: v} : g)), !v && selectedIdRef.current === nodeId ? null : selectedIdRef.current, v ? 'show' : 'hide', t.name);
      } else {
        const t = objectsRef.current.find((o) => o.id === nodeId);
        if (!t) return;
        const v = t.visible === false;
        syncMetadataOnly(objectsRef.current.map((o) => (o.id === nodeId ? {...o, visible: v} : o)), foldersRef.current, groupsRef.current, !v && selectedIdRef.current === nodeId ? null : selectedIdRef.current, v ? 'show' : 'hide', t.name);
      }
    },
    [objectsRef, selectedIdRef, syncMetadataOnly]
  );

  const toggleNodeLock = useCallback(
    (nodeType: 'object' | 'folder' | 'group', nodeId: string) => {
      if (nodeType === 'folder') {
        const t = foldersRef.current.find((f) => f.id === nodeId);
        if (!t) return;
        const l = !t.locked;
        syncMetadataOnly(objectsRef.current, foldersRef.current.map((f) => (f.id === nodeId ? {...f, locked: l} : f)), groupsRef.current, selectedIdRef.current, l ? 'lock' : 'unlock', t.name);
      } else if (nodeType === 'group') {
        const t = groupsRef.current.find((g) => g.id === nodeId);
        if (!t) return;
        const l = !t.locked;
        syncMetadataOnly(objectsRef.current, foldersRef.current, groupsRef.current.map((g) => (g.id === nodeId ? {...g, locked: l} : g)), selectedIdRef.current, l ? 'lock' : 'unlock', t.name);
      } else {
        const t = objectsRef.current.find((o) => o.id === nodeId);
        if (!t) return;
        const l = !t.locked;
        syncMetadataOnly(objectsRef.current.map((o) => (o.id === nodeId ? {...o, locked: l} : o)), foldersRef.current, groupsRef.current, selectedIdRef.current, l ? 'lock' : 'unlock', t.name);
      }
    },
    [objectsRef, selectedIdRef, syncMetadataOnly]
  );

  const toggleNodeCollapsed = useCallback(
    (nodeType: 'folder' | 'group', nodeId: string) => {
      if (nodeType === 'folder') {
        const next = foldersRef.current.map((f) => (f.id === nodeId ? {...f, collapsed: !f.collapsed} : f));
        foldersRef.current = next;
        setFolders(next);
        commitFullState(objectsRef.current, next, groupsRef.current, selectedIdRef.current);
      } else {
        const next = groupsRef.current.map((g) => (g.id === nodeId ? {...g, collapsed: !g.collapsed} : g));
        groupsRef.current = next;
        setGroups(next);
        commitFullState(objectsRef.current, foldersRef.current, next, selectedIdRef.current);
      }
    },
    [commitFullState, objectsRef, selectedIdRef]
  );

  const isSelectedNodeLocked = (selectedId: string | null): boolean => {
    if (!selectedId) return false;
    const obj = objectsRef.current.find((o) => o.id === selectedId);
    if (obj) return isObjectEffectivelyLocked(obj, foldersRef.current, groupsRef.current);
    const grp = groupsRef.current.find((g) => g.id === selectedId);
    return grp ? isGroupEffectivelyLocked(grp, foldersRef.current) : false;
  };

  return {
    folders, groups, foldersRef, groupsRef, setFolders, setGroups,
    applyAndSyncSnapshot,
    ...multi,
    createFolder, renameNode, duplicateNode, deleteNode, moveNode,
    toggleNodeVisibility, toggleNodeLock, toggleNodeCollapsed, isSelectedNodeLocked,
  };
}
