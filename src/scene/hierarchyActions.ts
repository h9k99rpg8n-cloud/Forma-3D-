import {generateProjectId} from '../projects/projectService';
import {SceneFolderRecord, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {cloneSingleObjectRecord} from './hierarchyGroupActions';
import {collectFolderDescendantIds, generateUniqueBlenderName} from './hierarchyMath';

export interface SceneHierarchySnapshot {
  objects: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
}

export {
  createGroupFromSelection,
  deleteGroupInScene,
  duplicateGroupInScene,
  moveHierarchyNode,
} from './hierarchyGroupActions';

export function duplicateObjectInScene(state: SceneHierarchySnapshot, objectId: string) {
  const source = state.objects.find((o) => o.id === objectId);
  if (!source) return null;
  const existingNames = state.objects.map((o) => o.name);
  const copy = cloneSingleObjectRecord(source, existingNames);
  return {
    ...state,
    objects: [...state.objects, copy],
    createdId: copy.id,
    createdName: copy.name,
  };
}

export function deleteObjectInScene(state: SceneHierarchySnapshot, objectId: string) {
  const target = state.objects.find((o) => o.id === objectId);
  if (!target) return null;
  return {
    ...state,
    objects: state.objects.filter((o) => o.id !== objectId),
    deletedName: target.name,
  };
}

export function createFolderInScene(
  state: SceneHierarchySnapshot,
  rawName?: string,
  parentFolderId: string | null = null
) {
  const name = generateUniqueBlenderName(rawName?.trim() || 'Carpeta', state.folders.map((f) => f.name));
  const folder: SceneFolderRecord = {
    id: generateProjectId(),
    name,
    parentFolderId,
    visible: true,
    locked: false,
    collapsed: false,
    createdAt: Date.now(),
  };
  return {
    ...state,
    folders: [...state.folders, folder],
    createdFolder: folder,
  };
}

export function duplicateFolderInScene(state: SceneHierarchySnapshot, folderId: string) {
  const rootFolder = state.folders.find((f) => f.id === folderId);
  if (!rootFolder) return null;

  const subIds = collectFolderDescendantIds(folderId, state.folders);
  const folderMap = new Map<string, string>();
  const groupMap = new Map<string, string>();
  const folderNames = state.folders.map((f) => f.name);
  const groupNames = state.groups.map((g) => g.name);
  const objNames = state.objects.map((o) => o.name);

  for (const id of subIds) folderMap.set(id, generateProjectId());

  const clonedFolders: SceneFolderRecord[] = state.folders
    .filter((f) => subIds.has(f.id))
    .map((f) => {
      const name = generateUniqueBlenderName(f.name, folderNames);
      folderNames.push(name);
      return {
        ...f,
        id: folderMap.get(f.id)!,
        name,
        parentFolderId: f.id === folderId ? (f.parentFolderId ?? null) : (folderMap.get(f.parentFolderId ?? '') ?? null),
        locked: false,
        createdAt: Date.now(),
      };
    });

  const clonedGroups: SceneGroupRecord[] = state.groups
    .filter((g) => g.folderId && subIds.has(g.folderId))
    .map((g) => {
      const nextId = generateProjectId();
      groupMap.set(g.id, nextId);
      const name = generateUniqueBlenderName(g.name, groupNames);
      groupNames.push(name);
      return {
        ...g,
        id: nextId,
        name,
        folderId: folderMap.get(g.folderId!) ?? null,
        position: [...g.position] as [number, number, number],
        rotation: g.rotation ? ([...g.rotation] as [number, number, number]) : [0, 0, 0],
        scale: g.scale ? ([...g.scale] as [number, number, number]) : [1, 1, 1],
        locked: false,
        createdAt: Date.now(),
      };
    });

  const clonedObjects: SceneObjectRecord[] = state.objects
    .filter((o) => (o.folderId && subIds.has(o.folderId)) || (o.groupId && groupMap.has(o.groupId)))
    .map((o) =>
      cloneSingleObjectRecord(o, objNames, {
        folderId: o.folderId ? (folderMap.get(o.folderId) ?? null) : null,
        groupId: o.groupId ? (groupMap.get(o.groupId) ?? null) : null,
      })
    );

  const rootCopy = clonedFolders.find((f) => f.id === folderMap.get(folderId));
  return {
    objects: [...state.objects, ...clonedObjects],
    folders: [...state.folders, ...clonedFolders],
    groups: [...state.groups, ...clonedGroups],
    createdId: rootCopy?.id ?? null,
    createdName: rootCopy?.name ?? rootFolder.name,
  };
}

export function deleteFolderInScene(
  state: SceneHierarchySnapshot,
  folderId: string,
  mode: 'keep_children' | 'delete_all'
) {
  const folder = state.folders.find((f) => f.id === folderId);
  if (!folder) return null;

  if (mode === 'keep_children') {
    const parentId = folder.parentFolderId ?? null;
    return {
      folders: state.folders
        .filter((f) => f.id !== folderId)
        .map((f) => (f.parentFolderId === folderId ? {...f, parentFolderId: parentId} : f)),
      groups: state.groups.map((g) => (g.folderId === folderId ? {...g, folderId: parentId} : g)),
      objects: state.objects.map((o) => (o.folderId === folderId ? {...o, folderId: parentId} : o)),
      deletedName: folder.name,
    };
  }

  const removeFolderIds = collectFolderDescendantIds(folderId, state.folders);
  const removeGroupIds = new Set(
    state.groups.filter((g) => g.folderId && removeFolderIds.has(g.folderId)).map((g) => g.id)
  );
  return {
    folders: state.folders.filter((f) => !removeFolderIds.has(f.id)),
    groups: state.groups.filter((g) => !removeGroupIds.has(g.id)),
    objects: state.objects.filter(
      (o) =>
        !(o.folderId && removeFolderIds.has(o.folderId)) &&
        !(o.groupId && removeGroupIds.has(o.groupId))
    ),
    deletedName: folder.name,
  };
}
