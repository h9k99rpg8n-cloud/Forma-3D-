import type * as THREE from 'three';
import type {BoneSceneController} from '../bones/boneSceneController';
import {
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {CameraRigPool} from './cameraRigFactory';
import {isDelkaKind} from './delkaCatalog';
import {DelkaMeshPool} from './delkaFactory';
import {
  isGroupEffectivelyVisible,
  isObjectEffectivelyVisible,
} from './hierarchyMath';
import {isLightKind} from './lightCatalog';
import {LightRigPool} from './lightsFactory';
import {syncMeshMirrorUserData} from './mirrorCatalog';
import {MirrorController} from './mirrorController';
import {PrimitiveMeshPool} from './primitivesFactory';
import {isCameraKind} from './sceneCameraCatalog';
import type {SceneEngineController} from './sceneEngineTypes';
import {
  applyRecordParentAndFlags,
  buildAllMeshesIntoScene,
  syncGroupsInScene,
} from './sceneHierarchySync';
import {SelectionController} from './selectionController';
import {createNoopSceneController} from './sceneNoopController';
import {SubElementController} from './subElementController';
import {isTextKind} from './textCatalog';

export {createNoopSceneController};

export function getEditableSubMesh(node: THREE.Object3D | null): THREE.Mesh | null {
  return node &&
    !node.userData.isGroup &&
    !node.userData.isLight &&
    !node.userData.isCamera &&
    !node.userData.isDelka &&
    !node.userData.isText
    ? (node as THREE.Mesh)
    : null;
}

export {
  bindSceneViewportEvents,
  createSceneRenderer,
  getSafeScenePixelRatio,
} from './sceneViewportSetup';

export function applyMeshTransformValues(
  mesh: THREE.Object3D,
  position: [number, number, number],
  rotation: [number, number, number],
  scale: [number, number, number]
): void {
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
}

export function syncSceneMeshSnapshot(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  primitivePool: PrimitiveMeshPool;
  lightPool: LightRigPool;
  cameraPool: CameraRigPool;
  delkaPool: DelkaMeshPool;
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
  groupMap: Map<string, THREE.Group>;
  selectionController: SelectionController;
  subElementController?: SubElementController;
  mirrorController?: MirrorController;
  boneController?: BoneSceneController;
  syncTransformAttachment: () => void;
  syncEnvironmentLighting: () => void;
  onSelectObject: (objectId: string | null) => void;
  onRequestRender: () => void;
  records: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  preferredSelectedId?: string | null;
}): string | null {
  const {
    three, scene, primitivePool, lightPool, cameraPool, delkaPool, meshMap, meshList, groupMap,
    selectionController, subElementController, mirrorController, boneController,
    syncTransformAttachment, syncEnvironmentLighting, onSelectObject, onRequestRender,
    records, folders, groups, preferredSelectedId,
  } = params;

  const nextIds = new Set(records.map((item) => item.id));
  const nextGroupIds = new Set(groups.map((item) => item.id));
  const previousSelectedId = selectionController.getSelectedId();

  if (previousSelectedId && !nextIds.has(previousSelectedId) && !nextGroupIds.has(previousSelectedId)) {
    selectionController.selectById(null);
    syncTransformAttachment();
  }

  syncGroupsInScene({three, scene, groupMap, groups, folders});

  for (const [id, mesh] of Array.from(meshMap.entries())) {
    if (!nextIds.has(id)) {
      mesh.parent?.remove(mesh);
      if (mesh.userData.isLight) lightPool.disposeRig(mesh);
      else if (mesh.userData.isCamera) cameraPool.disposeRig(mesh);
      else if (mesh.userData.isDelka) delkaPool.disposeMesh(mesh);
      else primitivePool.disposeMesh(mesh);
      meshMap.delete(id);
    }
  }

  meshList.length = 0;

  for (const record of records) {
    let mesh = meshMap.get(record.id);
    if (!mesh) {
      mesh = isLightKind(record.kind)
        ? lightPool.createRig(record)
        : isCameraKind(record.kind)
          ? cameraPool.createRig(record)
          : isDelkaKind(record.kind)
            ? delkaPool.createMesh(record)
            : primitivePool.createMesh(record);
      meshMap.set(record.id, mesh);
    } else if (isLightKind(record.kind)) {
      lightPool.updateRigFromRecord(record);
    } else if (isCameraKind(record.kind)) {
      cameraPool.updateRigFromRecord(record);
    } else if (isDelkaKind(record.kind)) {
      delkaPool.updateMeshFromRecord(mesh, record);
    } else {
      mesh.name = record.name;
      applyMeshTransformValues(
        mesh,
        record.position,
        record.rotation ?? [0, 0, 0],
        record.scale ?? [1, 1, 1]
      );
      syncMeshMirrorUserData(mesh, record);
      primitivePool.updateMeshGeometry(mesh, record);
      primitivePool.setMeshColor(mesh, record.color);
      primitivePool.setMeshMaterialPreset(mesh, record.materialPreset);
      primitivePool.setMeshSurfaceProps(mesh, {
        roughness: record.roughness,
        opacity: record.opacity,
        emissiveIntensity: record.emissiveIntensity,
        emissiveColor: record.emissiveColor,
      });
      void primitivePool.setMeshTexture(mesh, record.textureAssetId);
    }
    applyRecordParentAndFlags({scene, groupMap, mesh, record, folders, groups, delkaPool});
    meshList.push(mesh);
  }

  const canSelectId = (candidateId: string | null | undefined): string | null => {
    if (!candidateId) return null;
    const obj = records.find((item) => item.id === candidateId);
    if (obj) return isObjectEffectivelyVisible(obj, folders, groups) ? obj.id : null;
    const grp = groups.find((item) => item.id === candidateId);
    if (grp) return isGroupEffectivelyVisible(grp, folders) ? grp.id : null;
    return null;
  };

  const resolvedSelectedId = canSelectId(preferredSelectedId) ?? canSelectId(previousSelectedId);

  selectionController.selectById(resolvedSelectedId);
  selectionController.syncOutline();
  subElementController?.setActiveMesh(getEditableSubMesh(selectionController.getSelectedMesh()));
  subElementController?.syncAfterMeshMutation();
  mirrorController?.syncActiveMirrors(records, meshMap);
  boneController?.syncRecords(records);
  primitivePool.pruneUnusedPresets?.();
  syncTransformAttachment();
  syncEnvironmentLighting();
  onSelectObject(resolvedSelectedId);
  onRequestRender();

  return resolvedSelectedId;
}

export function populateInitialMeshes(
  three: typeof THREE,
  scene: THREE.Scene,
  primitivePool: PrimitiveMeshPool,
  lightPool: LightRigPool,
  cameraPool: CameraRigPool,
  delkaPool: DelkaMeshPool,
  initialObjects: SceneObjectRecord[],
  initialFolders: SceneFolderRecord[] = [],
  initialGroups: SceneGroupRecord[] = []
): {meshMap: Map<string, THREE.Mesh>; meshList: THREE.Mesh[]; groupMap: Map<string, THREE.Group>} {
  return buildAllMeshesIntoScene({
    three,
    scene,
    primitivePool,
    lightPool,
    cameraPool,
    delkaPool,
    objects: initialObjects,
    folders: initialFolders,
    groups: initialGroups,
    isLightKindFn: isLightKind,
    isCameraKindFn: isCameraKind,
    isDelkaKindFn: isDelkaKind,
  });
}

export function disposeCancelledSceneSetup(params: {
  container: HTMLElement;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  skyDispose: () => void;
  delkaPool: DelkaMeshPool;
  cameraPool: CameraRigPool;
  lightPool: LightRigPool;
  primitivePool: PrimitiveMeshPool;
  envDisposables: Array<{dispose: () => void}>;
  meshMap: Map<string, THREE.Mesh>;
  groupMap: Map<string, THREE.Group>;
  meshList: THREE.Mesh[];
}): SceneEngineController {
  const {
    container, scene, renderer, skyDispose, delkaPool, cameraPool, lightPool,
    primitivePool, envDisposables, meshMap, groupMap, meshList,
  } = params;
  skyDispose();
  delkaPool.dispose();
  cameraPool.dispose();
  lightPool.dispose();
  primitivePool.dispose();
  envDisposables.forEach((res) => res.dispose());
  scene.clear();
  meshMap.clear();
  groupMap.clear();
  meshList.length = 0;
  renderer.renderLists.dispose();
  renderer.dispose();
  renderer.domElement.width = 0;
  renderer.domElement.height = 0;
  if (renderer.domElement.parentNode === container) {
    container.removeChild(renderer.domElement);
  }
  return createNoopSceneController();
}

