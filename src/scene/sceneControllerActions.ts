import type * as THREE from 'three';
import type {BoneEditMode, BoneSceneController} from '../bones/boneSceneController';
import {
  DelkaFilterId,
  EditableMeshData,
  MaterialPresetId,
  PrimitiveKind,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {CameraRigPool} from './cameraRigFactory';
import {CutPlaneController} from './cutPlaneController';
import {DelkaMeshPool} from './delkaFactory';
import {LightRigPool} from './lightsFactory';
import {MirrorController} from './mirrorController';
import {captureSceneThumbnail, exportSceneToModel, ModelExportFormat} from './modelExporter';
import {PrimitiveMeshPool} from './primitivesFactory';
import {applyHierarchyMetadataOnly} from './sceneHierarchySync';
import {applyMeshTransformValues, syncSceneMeshSnapshot} from './sceneMeshSync';
import {createSceneModeActions} from './sceneModeActions';
import {LightPropsPatch, MaterialSurfacePatch} from './sceneObjectUpdates';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';
import {resolveTextProps, sanitizeTextPropsPatch, TextPropsPatch} from './textCatalog';

export function createSceneControllerActions(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  primitivePool: PrimitiveMeshPool;
  lightPool: LightRigPool;
  cameraPool: CameraRigPool;
  delkaPool: DelkaMeshPool;
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
  groupMap: Map<string, THREE.Group>;
  getHierarchyState: () => {folders: SceneFolderRecord[]; groups: SceneGroupRecord[]};
  setHierarchyState: (folders: SceneFolderRecord[], groups: SceneGroupRecord[]) => void;
  selectionController: SelectionController;
  subElementController: SubElementController;
  cutPlaneController: CutPlaneController;
  mirrorController: MirrorController;
  boneController?: BoneSceneController;
  setActiveToolAndSync: (tool: 'select' | 'move' | 'rotate' | 'scale') => void;
  syncTransformAttachment: () => void;
  syncEnvironmentLighting: () => void;
  onSelectObject: (objectId: string | null) => void;
  onRequestRender: () => void;
  isDisposed: () => boolean;
}) {
  const {
    three, scene, camera, renderer, primitivePool, lightPool, cameraPool, delkaPool,
    meshMap, meshList, groupMap, getHierarchyState, setHierarchyState,
    selectionController, subElementController, cutPlaneController, mirrorController, boneController,
    setActiveToolAndSync, syncTransformAttachment, syncEnvironmentLighting,
    onSelectObject, onRequestRender, isDisposed,
  } = params;

  const modeActions = createSceneModeActions({
    three, scene, camera, domElement: renderer.domElement, meshMap, selectionController, subElementController,
    cutPlaneController, mirrorController, setActiveToolAndSync, syncTransformAttachment, onRequestRender, isDisposed,
  });

  const setSubMeshSafe = (node: THREE.Object3D | null) => {
    const mesh =
      node && !node.userData.isGroup && !node.userData.isLight && !node.userData.isCamera && !node.userData.isDelka && !node.userData.isText
        ? (node as THREE.Mesh)
        : null;
    subElementController.setActiveMesh(mesh);
  };

  const attachCreatedMesh = (mesh: THREE.Mesh, record: SceneObjectRecord, autoSelect: boolean, isLight = false) => {
    const parent = record.groupId ? (groupMap.get(record.groupId) ?? scene) : scene;
    parent.add(mesh);
    meshMap.set(record.id, mesh);
    meshList.push(mesh);
    if (isLight) syncEnvironmentLighting();
    if (autoSelect) {
      selectionController.selectById(record.id);
      if (!isLight && !mesh.userData.isCamera) setSubMeshSafe(selectionController.getSelectedMesh());
      else setSubMeshSafe(null);
      syncTransformAttachment();
      onSelectObject(record.id);
    }
    onRequestRender();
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
      mirrorController.syncActiveMirrors(objects, meshMap);
      boneController?.syncVisualPoses();
      selectionController.syncOutline();
      syncTransformAttachment();
      onRequestRender();
    },
    previewObjectMeshData(objectId: string, meshData: EditableMeshData) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isCamera || mesh.userData.isDelka || mesh.userData.isText) return;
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
      ...modeActions,
    addPrimitiveMesh(record: SceneObjectRecord, autoSelect = false) {
      if (!isDisposed()) attachCreatedMesh(primitivePool.createMesh(record), record, autoSelect);
    },
    addLightRig(record: SceneObjectRecord, autoSelect = false) {
      if (!isDisposed()) attachCreatedMesh(lightPool.createRig(record), record, autoSelect, true);
    },
    addCameraRig(record: SceneObjectRecord, autoSelect = false) {
      if (!isDisposed()) attachCreatedMesh(cameraPool.createRig(record), record, autoSelect);
    },
    addDelkaMesh(record: SceneObjectRecord, autoSelect = false) {
      if (!isDisposed()) attachCreatedMesh(delkaPool.createMesh(record), record, autoSelect);
    },
    addTextMesh(record: SceneObjectRecord, autoSelect = false) {
      if (!isDisposed()) attachCreatedMesh(primitivePool.createMesh(record), record, autoSelect);
    },
    setTextProps(objectId: string, patch: TextPropsPatch) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || !mesh.userData.isText) return;
      const prev = resolveTextProps((mesh.userData.textProps as Partial<SceneObjectRecord> | undefined) ?? {});
      const clean = sanitizeTextPropsPatch(patch);
      const merged = {...prev, ...clean};
      primitivePool.updateMeshGeometry(mesh, {
        id: objectId, name: mesh.name, kind: 'text_3d',
        position: [mesh.position.x, mesh.position.y, mesh.position.z],
        createdAt: 0, ...merged,
      });
      if (selectionController.getSelectedId() === objectId) selectionController.syncOutline();
      onRequestRender();
    },
    setDelkaPlayback(objectId: string, patch: {playing?: boolean; muted?: boolean}) {
      if (!isDisposed()) delkaPool.setPlayback(objectId, patch);
    },
    setDelkaFilter(objectId: string, filter: DelkaFilterId) {
      if (!isDisposed()) delkaPool.setFilter(objectId, filter);
    },
    setCameraFilter(objectId: string, filter: DelkaFilterId) {
      if (!isDisposed()) {
        cameraPool.updateRigLiveFilter(objectId, filter);
        onRequestRender();
      }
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
      else if (node.userData.isCamera) cameraPool.updateRigScaleVisuals(objectId);
      if (node.userData.isGroup) mirrorController.syncAllVisualPoses(meshMap);
      else mirrorController.syncVisualPoseForMesh(node as THREE.Mesh);
      boneController?.syncVisualPoses();
      if (selectionController.getSelectedId() === objectId) {
        selectionController.syncOutline();
        if (!node.userData.isGroup) subElementController.syncAfterMeshMutation();
      }
      onRequestRender();
    },
    setObjectColor(objectId: string, colorHex: string) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isDelka || mesh.userData.isCamera) return;
      if (mesh.userData.isLight) lightPool.setRigColor(objectId, colorHex);
      else primitivePool.setMeshColor(mesh, colorHex);
      onRequestRender();
    },
    setObjectSurfaceProps(objectId: string, patch: MaterialSurfacePatch) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isCamera || mesh.userData.isDelka) return;
      primitivePool.setMeshSurfaceProps(mesh, patch);
    },
    setObjectMaterialPreset(objectId: string, presetId: MaterialPresetId | undefined) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isCamera || mesh.userData.isDelka) return;
      primitivePool.setMeshMaterialPreset(mesh, presetId);
    },
    async setObjectTexture(objectId: string, textureAssetId: string | undefined) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight || mesh.userData.isCamera || mesh.userData.isDelka) return;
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
        three, scene, primitivePool, lightPool, cameraPool, delkaPool, meshMap, meshList, groupMap,
        selectionController, subElementController, mirrorController, boneController, syncTransformAttachment,
        syncEnvironmentLighting, onSelectObject, onRequestRender,
        records, folders: nextFolders, groups: nextGroups, preferredSelectedId,
      });
    },
    setBoneContext(ctx: {mode: BoneEditMode; objectId: string | null; boneId: string | null}) { if (!isDisposed()) boneController?.setBoneContext(ctx); },
    syncObjectBones(records: SceneObjectRecord[]) { if (!isDisposed()) boneController?.syncRecords(records); },
    previewBoneAnimTransform(objectId: string, boneId: string, pos: [number, number, number], rot: [number, number, number], scl: [number, number, number]) {
      if (!isDisposed()) boneController?.previewBoneAnimTransform(objectId, boneId, pos, rot, scl);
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
