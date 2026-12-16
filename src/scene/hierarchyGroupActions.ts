import {cloneBonesWithFreshIds} from '../bones/boneTypes';
import {generateProjectId} from '../projects/projectService';
import {SceneFolderRecord, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import type {SceneHierarchySnapshot} from './hierarchyActions';
import {cloneMirrorPlane} from './mirrorCatalog';
import {
  computeCentroid,
  generateUniqueBlenderName,
  isFolderDescendant,
  localToWorldTransform,
  toSimpleTransform,
  worldToLocalTransform,
} from './hierarchyMath';

export function getObjectWorldTransform(obj: SceneObjectRecord, groups: SceneGroupRecord[]) {
  const localT = toSimpleTransform(obj);
  if (!obj.groupId) return localT;
  const grp = groups.find((g) => g.id === obj.groupId);
  return grp ? localToWorldTransform(localT, toSimpleTransform(grp)) : localT;
}

export function cloneSingleObjectRecord(
  source: SceneObjectRecord,
  existingNames: string[],
  overrides?: Partial<SceneObjectRecord>
): SceneObjectRecord {
  const name = generateUniqueBlenderName(source.name, existingNames);
  existingNames.push(name);
  return {
    ...source,
    ...overrides,
    id: generateProjectId(),
    name,
    position: [source.position[0], source.position[1], source.position[2]],
    rotation: source.rotation ? [source.rotation[0], source.rotation[1], source.rotation[2]] : [0, 0, 0],
    scale: source.scale ? [source.scale[0], source.scale[1], source.scale[2]] : [1, 1, 1],
    visible: overrides?.visible ?? true,
    locked: overrides?.locked ?? false,
    createdAt: Date.now(),
    meshData: source.meshData ? cloneEditableMeshData(source.meshData) : undefined,
    mirrorPlane: cloneMirrorPlane(overrides?.mirrorPlane ?? source.mirrorPlane),
    bones: cloneBonesWithFreshIds(source.bones),
  };
}

export function createGroupFromSelection(
  state: SceneHierarchySnapshot,
  selectedIds: string[],
  rawName?: string
) {
  const idSet = new Set(selectedIds);
  const targets = state.objects.filter((o) => idSet.has(o.id));
  if (targets.length === 0) return null;

  const worldTransforms = new Map(
    targets.map((o) => [o.id, getObjectWorldTransform(o, state.groups)])
  );
  const centroid = computeCentroid(targets.map((o) => worldTransforms.get(o.id)!.position));
  const groupTransform = {
    position: centroid,
    rotation: [0, 0, 0] as [number, number, number],
    scale: [1, 1, 1] as [number, number, number],
  };

  const firstFolder = targets.find((o) => o.folderId)?.folderId ?? null;
  const allSameFolder = targets.every((o) => (o.folderId ?? null) === firstFolder);
  const groupName = generateUniqueBlenderName(
    rawName?.trim() || 'Grupo',
    state.groups.map((g) => g.name)
  );
  const newGroup: SceneGroupRecord = {
    id: generateProjectId(),
    name: groupName,
    folderId: allSameFolder ? firstFolder : null,
    position: centroid,
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    visible: true,
    locked: false,
    collapsed: false,
    createdAt: Date.now(),
  };

  const nextObjects = state.objects.map((obj) => {
    const worldT = worldTransforms.get(obj.id);
    if (!worldT) return obj;
    const localT = worldToLocalTransform(worldT, groupTransform);
    return {
      ...obj,
      groupId: newGroup.id,
      folderId: null,
      position: localT.position,
      rotation: localT.rotation,
      scale: localT.scale,
    };
  });

  return {
    objects: nextObjects,
    folders: state.folders,
    groups: [...state.groups, newGroup],
    createdGroup: newGroup,
  };
}

export function duplicateGroupInScene(state: SceneHierarchySnapshot, groupId: string) {
  const source = state.groups.find((g) => g.id === groupId);
  if (!source) return null;
  const groupName = generateUniqueBlenderName(source.name, state.groups.map((g) => g.name));
  const nextGroup: SceneGroupRecord = {
    ...source,
    id: generateProjectId(),
    name: groupName,
    position: [...source.position] as [number, number, number],
    rotation: source.rotation ? ([...source.rotation] as [number, number, number]) : [0, 0, 0],
    scale: source.scale ? ([...source.scale] as [number, number, number]) : [1, 1, 1],
    visible: true,
    locked: false,
    createdAt: Date.now(),
  };
  const existingObjNames = state.objects.map((o) => o.name);
  const childrenCopies = state.objects
    .filter((o) => o.groupId === groupId)
    .map((o) => cloneSingleObjectRecord(o, existingObjNames, {groupId: nextGroup.id, folderId: null}));
  return {
    objects: [...state.objects, ...childrenCopies],
    folders: state.folders,
    groups: [...state.groups, nextGroup],
    createdGroup: nextGroup,
  };
}

export function deleteGroupInScene(
  state: SceneHierarchySnapshot,
  groupId: string,
  mode: 'ungroup' | 'delete_all'
) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return null;
  if (mode === 'delete_all') {
    return {
      folders: state.folders,
      groups: state.groups.filter((g) => g.id !== groupId),
      objects: state.objects.filter((o) => o.groupId !== groupId),
      deletedName: group.name,
    };
  }
  const groupT = toSimpleTransform(group);
  return {
    folders: state.folders,
    groups: state.groups.filter((g) => g.id !== groupId),
    objects: state.objects.map((o) => {
      if (o.groupId !== groupId) return o;
      const worldT = localToWorldTransform(toSimpleTransform(o), groupT);
      return {
        ...o,
        groupId: null,
        folderId: group.folderId ?? null,
        position: worldT.position,
        rotation: worldT.rotation,
        scale: worldT.scale,
      };
    }),
    deletedName: group.name,
  };
}

export function moveHierarchyNode(
  state: SceneHierarchySnapshot,
  nodeType: 'object' | 'folder' | 'group',
  nodeId: string,
  target: {folderId?: string | null; groupId?: string | null}
): {next: SceneHierarchySnapshot; movedName: string} | null {
  if (nodeType === 'folder') {
    const folder = state.folders.find((f) => f.id === nodeId);
    const destFolderId = target.folderId ?? null;
    if (!folder || isFolderDescendant(nodeId, destFolderId, state.folders)) return null;
    if ((folder.parentFolderId ?? null) === destFolderId) return null;
    return {
      movedName: folder.name,
      next: {
        ...state,
        folders: state.folders.map((f: SceneFolderRecord) =>
          f.id === nodeId ? {...f, parentFolderId: destFolderId} : f
        ),
      },
    };
  }

  if (nodeType === 'group') {
    const group = state.groups.find((g) => g.id === nodeId);
    const destFolderId = target.folderId ?? null;
    if (!group || (group.folderId ?? null) === destFolderId) return null;
    return {
      movedName: group.name,
      next: {
        ...state,
        groups: state.groups.map((g) => (g.id === nodeId ? {...g, folderId: destFolderId} : g)),
      },
    };
  }

  const obj = state.objects.find((o) => o.id === nodeId);
  if (!obj) return null;
  const destGroupId = target.groupId ?? null;
  const destFolderId = destGroupId ? null : (target.folderId ?? null);
  if ((obj.groupId ?? null) === destGroupId && (obj.folderId ?? null) === destFolderId) {
    return null;
  }

  const worldT = getObjectWorldTransform(obj, state.groups);
  const destGroup = destGroupId ? state.groups.find((g) => g.id === destGroupId) : null;
  const finalT = destGroup ? worldToLocalTransform(worldT, toSimpleTransform(destGroup)) : worldT;

  return {
    movedName: obj.name,
    next: {
      ...state,
      objects: state.objects.map((o) =>
        o.id === nodeId
          ? {
              ...o,
              groupId: destGroup ? destGroup.id : null,
              folderId: destFolderId,
              position: finalT.position,
              rotation: finalT.rotation,
              scale: finalT.scale,
            }
          : o
      ),
    },
  };
}
