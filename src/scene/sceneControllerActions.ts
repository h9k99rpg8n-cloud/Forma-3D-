import type * as THREE from 'three';
import {
  DelkaFilterId,
  EditableMeshData,
  MaterialPresetId,
  PrimitiveKind,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {CutPlaneController} from './cutPlaneController';
import {DelkaMeshPool} from './delkaFactory';
import {LightRigPool} from './lightsFactory';
import {captureSceneThumbnail, exportSceneToModel, ModelExportFormat} from './modelExporter';
import {PrimitiveMeshPool} from './primitivesFactory';
import {applyHierarchyMetadataOnly} from './sceneHierarchySync';
import {applyMeshTransformValues, syncSceneMeshSnapshot} from './sceneMeshSync';
import {LightPropsPatch, MaterialSurfacePatch} from './sceneObjectUpdates';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';

export function createSceneControllerActions(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  primitivePool: PrimitiveMeshPool;
  lightPool: LightRigPool;
  delkaPool: DelkaMeshPool;
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
  groupMap: Map<string, THREE.Group>;
  getHierarchyState: () => {folders: SceneFolderRecord[]; groups: SceneGroupRecord[]};
  setHierarchyState: (folders: SceneFolderRecord[], groups: SceneGroupRecord[]) => void;
  selectionController: SelectionController;
  subElementController: SubElementController;
  cutPlaneController: CutPlaneController;
  setActiveToolAndSync: (tool: 'select' | 'move' | 'rotate' | 'scale') => void;
  syncTransformAttachment: () => void;
  syncEnvironmentLighting: () => void;
  onSelectObject: (objectId: string | null) => void;
  onRequestRender: () => void;
  isDisposed: () => boolean;
}) {
  const {
    three, scene, camera, renderer, primitivePool, lightPool, delkaPool,
    meshMap, meshList, groupMap, getHierarchyState, setHierarchyState,
    selectionController, subElementController, cutPlaneController,
    setActiveToolAndSync, syncTransformAttachment, syncEnvironmentLighting,
    onSelectObject, onRequestRender, isDisposed,
  } = params;

  const setSubMeshSafe = (node: THREE.Object3D | null) => {
    const mesh = node && !node.userData.isGroup ? (node as THREE.Mesh) : null;
    subElementController.setActiveMesh(mesh);
  };

  return {
    selectObjectById(objectId: string | null) {
      if (isDisposed()) return;
      selectionController.selectById(objectId);
      setSubMeshSafe(selectionController.getSelectedMesh());
      syncTransformAttachment();
    },
    setOpenedGroupId(groupId: string | null) {
      if (isDisposed()) return;
      selectionController.setOpenedGroupId(groupId);
    },
    setMultiSelectMode(active: boolean) {
      if (isDisposed()) return;
      selectionController.setMultiSelectMode(active);
      if (active) {
        selectionController.selectById(null);
        setSubMeshSafe(null);
        syncTransformAttachment();
      }
    },
    setMultiSelectedIds(ids: string[]) {
      if (!isDisposed()) selectionController.setMultiSelectedIds(ids);
    },
    syncHierarchyMetadata(
      objects: SceneObjectRecord[],
      folders: SceneFolderRecord[],
      groups: SceneGroupRecord[]
    ) {
      if (isDisposed()) return;
      setHierarchyState(folders, groups);
      applyHierarchyMetadataOnly({
        three, scene, meshMap, groupMap, delkaPool, lightPool, objects, folders, groups,
      });
      selectionController.syncOutline();
      syncTransformAttachment();
      onRequestRender();
    },
    previewObjectMeshData(objectId: string, meshData: EditableMeshData) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isDelka) return;
      primitivePool.updateMeshGeometry(mesh, {
        id: objectId, name: mesh.name,
        kind: (mesh.userData.kind as PrimitiveKind) || 'cube',
        position: [mesh.position.x, mesh.position.y, mesh.position.z],
        createdAt: 0, meshData,
      });
      if (selectionController.getSelectedId() === objectId) {
        selectionController.syncOutline();
        subElementController.syncAfterMeshMutation();
      }
      onRequestRender();
    },
    setCutPlaneMode(active: boolean, tool: 'move' | 'rotate' = 'move') {
      if (isDisposed()) return;
      if (active) {
        const selected = selectionController.getSelectedMesh();
        if (!selected || selected.userData.isGroup || selected.userData.isLight || selected.userData.isDelka) return;
        selectionController.setEnabled(false);
        subElementController.setEnabled(false);
        cutPlaneController.activateForMesh(selected as THREE.Mesh);
        setActiveToolAndSync(tool);
      } else {
        cutPlaneController.deactivate();
        selectionController.setEnabled(true);
        subElementController.setEnabled(true);
        syncTransformAttachment();
      }
    },
    getCutPlaneLocalData(objectId: string) {
      if (isDisposed()) return null;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isDelka) return null;
      return cutPlaneController.getLocalCutPlane(mesh);
    },
    addPrimitiveMesh(record: SceneObjectRecord, autoSelect = false) {
      if (isDisposed()) return;
      const mesh = primitivePool.createMesh(record);
      const parent = record.groupId ? (groupMap.get(record.groupId) ?? scene) : scene;
      parent.add(mesh);
      meshMap.set(record.id, mesh);
      meshList.push(mesh);
      if (autoSelect) {
        selectionController.selectById(record.id);
        setSubMeshSafe(selectionController.getSelectedMesh());
        syncTransformAttachment();
        onSelectObject(record.id);
      }
      onRequestRender();
    },
    addLightRig(record: SceneObjectRecord, autoSelect = false) {
      if (isDisposed()) return;
      const mesh = lightPool.createRig(record);
      const parent = record.groupId ? (groupMap.get(record.groupId) ?? scene) : scene;
      parent.add(mesh);
      meshMap.set(record.id, mesh);
      meshList.push(mesh);
      syncEnvironmentLighting();
      if (autoSelect) {
        selectionController.selectById(record.id);
        syncTransformAttachment();
        onSelectObject(record.id);
      }
      onRequestRender();
    },
    addDelkaMesh(record: SceneObjectRecord, autoSelect = false) {
      if (isDisposed()) return;
      const mesh = delkaPool.createMesh(record);
      const parent = record.groupId ? (groupMap.get(record.groupId) ?? scene) : scene;
      parent.add(mesh);
      meshMap.set(record.id, mesh);
      meshList.push(mesh);
      if (autoSelect) {
        selectionController.selectById(record.id);
        setSubMeshSafe(selectionController.getSelectedMesh());
        syncTransformAttachment();
        onSelectObject(record.id);
      }
      onRequestRender();
    },
    setDelkaPlayback(objectId: string, patch: {playing?: boolean; muted?: boolean}) {
      if (!isDisposed()) delkaPool.setPlayback(objectId, patch);
    },
    setDelkaFilter(objectId: string, filter: DelkaFilterId) {
      if (!isDisposed()) delkaPool.setFilter(objectId, filter);
    },
    renameObjectMesh(objectId: string, nextName: string) {
      if (isDisposed()) return;
      const node = meshMap.get(objectId) ?? groupMap.get(objectId);
      if (node) node.name = nextName;
    },
    setObjectVisibility(objectId: string, visible: boolean) {
      if (isDisposed()) return;
      const node = meshMap.get(objectId) ?? groupMap.get(objectId);
      if (!node) return;
      node.visible = visible;
      if (node.userData.isLight) lightPool.refreshShadowBudgets();
      if (node.userData.isDelka) delkaPool.syncVisibility(node as THREE.Mesh, visible);
      if (!visible && selectionController.getSelectedId() === objectId) {
        selectionController.selectById(null);
        setSubMeshSafe(null);
        syncTransformAttachment();
        onSelectObject(null);
      }
      onRequestRender();
    },
    previewObjectTransform(
      objectId: string,
      position: [number, number, number],
      rotation: [number, number, number],
      scale: [number, number, number]
    ) {
      if (isDisposed()) return;
      const node = meshMap.get(objectId) ?? groupMap.get(objectId);
      if (!node) return;
      applyMeshTransformValues(node, position, rotation, scale);
      if (node.userData.isLight) lightPool.updateRigScaleVisuals(objectId);
      if (selectionController.getSelectedId() === objectId) {
        selectionController.syncOutline();
        if (!node.userData.isGroup) subElementController.syncAfterMeshMutation();
      }
      onRequestRender();
    },
    setObjectColor(objectId: string, colorHex: string) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isDelka) return;
      if (mesh.userData.isLight) lightPool.setRigColor(objectId, colorHex);
      else primitivePool.setMeshColor(mesh, colorHex);
      onRequestRender();
    },
    setObjectSurfaceProps(objectId: string, patch: MaterialSurfacePatch) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isDelka) return;
      primitivePool.setMeshSurfaceProps(mesh, patch);
    },
    setObjectMaterialPreset(objectId: string, presetId: MaterialPresetId | undefined) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isDelka) return;
      primitivePool.setMeshMaterialPreset(mesh, presetId);
    },
    async setObjectTexture(objectId: string, textureAssetId: string | undefined) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isDelka) return;
      await primitivePool.setMeshTexture(mesh, textureAssetId);
      onRequestRender();
    },
    setLightProps(objectId: string, patch: LightPropsPatch) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || !mesh.userData.isLight) return;
      lightPool.updateRigLiveProps(objectId, patch);
      onRequestRender();
    },
    syncObjectsSnapshot(
      records: SceneObjectRecord[],
      preferredSelectedId?: string | null,
      folders?: SceneFolderRecord[],
      groups?: SceneGroupRecord[]
    ): string | null {
      if (isDisposed()) return null;
      const current = getHierarchyState();
      const nextFolders = folders ?? current.folders;
      const nextGroups = groups ?? current.groups;
      setHierarchyState(nextFolders, nextGroups);
      return syncSceneMeshSnapshot({
        three, scene, primitivePool, lightPool, delkaPool, meshMap, meshList, groupMap,
        selectionController, subElementController, syncTransformAttachment,
        syncEnvironmentLighting, onSelectObject, onRequestRender,
        records, folders: nextFolders, groups: nextGroups, preferredSelectedId,
      });
    },
    captureThumbnail() {
      return isDisposed() ? null : captureSceneThumbnail({scene, camera, renderer, meshMap});
    },
    async exportSceneModel(format: ModelExportFormat, projectName: string) {
      if (isDisposed()) return null;
      return exportSceneToModel({three, scene, camera, renderer, meshMap, projectName, format});
    },
  };
}
