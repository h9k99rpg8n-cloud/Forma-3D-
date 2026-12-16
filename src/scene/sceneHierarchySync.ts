import type * as THREE from 'three';
import {SceneFolderRecord, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {
  isGroupEffectivelyLocked,
  isGroupEffectivelyVisible,
  isObjectEffectivelyLocked,
  isObjectEffectivelyVisible,
} from './hierarchyMath';
import {CameraRigPool} from './cameraRigFactory';
import {DelkaMeshPool} from './delkaFactory';
import {LightRigPool} from './lightsFactory';
import {PrimitiveMeshPool} from './primitivesFactory';

export function attachChildToTargetParent(
  child: THREE.Object3D,
  targetParent: THREE.Object3D
): void {
  if (child.parent !== targetParent) {
    targetParent.add(child);
  }
}

export function syncGroupsInScene(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  groupMap: Map<string, THREE.Group>;
  groups: SceneGroupRecord[];
  folders: SceneFolderRecord[];
}): void {
  const {three, scene, groupMap, groups, folders} = params;
  const nextGroupIds = new Set(groups.map((g) => g.id));

  for (const [id, grp] of Array.from(groupMap.entries())) {
    if (!nextGroupIds.has(id)) {
      while (grp.children.length > 0) {
        scene.add(grp.children[0]);
      }
      scene.remove(grp);
      groupMap.delete(id);
    }
  }

  for (const record of groups) {
    let grp = groupMap.get(record.id);
    if (!grp) {
      grp = new three.Group();
      scene.add(grp);
      groupMap.set(record.id, grp);
    }
    grp.name = record.name;
    grp.visible = isGroupEffectivelyVisible(record, folders);
    const rot = record.rotation ?? [0, 0, 0];
    const scl = record.scale ?? [1, 1, 1];
    grp.position.set(record.position[0], record.position[1], record.position[2]);
    grp.rotation.set(rot[0], rot[1], rot[2]);
    grp.scale.set(scl[0], scl[1], scl[2]);
    grp.userData.objectId = record.id;
    grp.userData.isGroup = true;
    grp.userData.effectiveLocked = isGroupEffectivelyLocked(record, folders);
  }
}

export function applyRecordParentAndFlags(params: {
  scene: THREE.Scene;
  groupMap: Map<string, THREE.Group>;
  mesh: THREE.Mesh;
  record: SceneObjectRecord;
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  delkaPool: DelkaMeshPool;
}): void {
  const {scene, groupMap, mesh, record, folders, groups, delkaPool} = params;
  const parentGroup = record.groupId ? (groupMap.get(record.groupId) ?? null) : null;
  attachChildToTargetParent(mesh, parentGroup ?? scene);

  const effectiveVisible = isObjectEffectivelyVisible(record, folders, groups);
  const effectiveLocked = isObjectEffectivelyLocked(record, folders, groups);
  mesh.visible = effectiveVisible;
  mesh.userData.groupId = parentGroup ? record.groupId : null;
  mesh.userData.effectiveLocked = effectiveLocked;
  if (mesh.userData.isDelka) {
    delkaPool.syncVisibility(mesh, effectiveVisible);
  }
}

export function applyHierarchyMetadataOnly(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  meshMap: Map<string, THREE.Mesh>;
  groupMap: Map<string, THREE.Group>;
  delkaPool: DelkaMeshPool;
  lightPool: LightRigPool;
  objects: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
}): void {
  const {three, scene, meshMap, groupMap, delkaPool, lightPool, objects, folders, groups} = params;
  syncGroupsInScene({three, scene, groupMap, groups, folders});
  for (const record of objects) {
    const mesh = meshMap.get(record.id);
    if (!mesh) continue;
    applyRecordParentAndFlags({scene, groupMap, mesh, record, folders, groups, delkaPool});
  }
  lightPool.refreshShadowBudgets();
}

export function collectExportWorldPose(
  three: typeof THREE,
  source: THREE.Mesh,
  dest: THREE.Mesh
): void {
  source.updateWorldMatrix(true, false);
  const worldPos = new three.Vector3();
  const worldQuat = new three.Quaternion();
  const worldScale = new three.Vector3();
  source.matrixWorld.decompose(worldPos, worldQuat, worldScale);
  dest.position.copy(worldPos);
  dest.quaternion.copy(worldQuat);
  dest.scale.copy(worldScale);
}

export function buildAllMeshesIntoScene(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  primitivePool: PrimitiveMeshPool;
  lightPool: LightRigPool;
  cameraPool: CameraRigPool;
  delkaPool: DelkaMeshPool;
  objects: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  isLightKindFn: (kind: SceneObjectRecord['kind']) => boolean;
  isCameraKindFn: (kind: SceneObjectRecord['kind']) => boolean;
  isDelkaKindFn: (kind: SceneObjectRecord['kind']) => boolean;
}): {
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
  groupMap: Map<string, THREE.Group>;
} {
  const {
    three, scene, primitivePool, lightPool, cameraPool, delkaPool,
    objects, folders, groups, isLightKindFn, isCameraKindFn, isDelkaKindFn,
  } = params;
  const meshMap = new Map<string, THREE.Mesh>();
  const meshList: THREE.Mesh[] = [];
  const groupMap = new Map<string, THREE.Group>();

  syncGroupsInScene({three, scene, groupMap, groups, folders});
  for (const record of objects) {
    const mesh = isLightKindFn(record.kind)
      ? lightPool.createRig(record)
      : isCameraKindFn(record.kind)
        ? cameraPool.createRig(record)
        : isDelkaKindFn(record.kind)
          ? delkaPool.createMesh(record)
          : primitivePool.createMesh(record);
    meshMap.set(record.id, mesh);
    meshList.push(mesh);
    applyRecordParentAndFlags({scene, groupMap, mesh, record, folders, groups, delkaPool});
  }
  return {meshMap, meshList, groupMap};
}
