import type * as THREE from 'three';
import {
  EditableMeshData,
  MaterialPresetId,
  PrimitiveKind,
  SceneObjectRecord,
} from '../types/forma';
import {CutPlaneController} from './cutPlaneController';
import {LightRigPool} from './lightsFactory';
import {exportSceneToModel, ModelExportFormat} from './modelExporter';
import {PrimitiveMeshPool} from './primitivesFactory';
import {applyMeshTransformValues, syncSceneMeshSnapshot} from './sceneMeshSync';
import {LightPropsPatch} from './sceneObjectUpdates';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';

export function createSceneControllerActions(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  primitivePool: PrimitiveMeshPool;
  lightPool: LightRigPool;
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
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
    three,
    scene,
    camera,
    renderer,
    primitivePool,
    lightPool,
    meshMap,
    meshList,
    selectionController,
    subElementController,
    cutPlaneController,
    setActiveToolAndSync,
    syncTransformAttachment,
    syncEnvironmentLighting,
    onSelectObject,
    onRequestRender,
    isDisposed,
  } = params;

  return {
    selectObjectById(objectId: string | null) {
      if (isDisposed()) return;
      selectionController.selectById(objectId);
      subElementController.setActiveMesh(selectionController.getSelectedMesh());
      syncTransformAttachment();
    },
    previewObjectMeshData(objectId: string, meshData: EditableMeshData) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight) return;
      primitivePool.updateMeshGeometry(mesh, {
        id: objectId,
        name: mesh.name,
        kind: (mesh.userData.kind as PrimitiveKind) || 'cube',
        position: [mesh.position.x, mesh.position.y, mesh.position.z],
        createdAt: 0,
        meshData,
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
        if (!selected || selected.userData.isLight) return;
        selectionController.setEnabled(false);
        subElementController.setEnabled(false);
        cutPlaneController.activateForMesh(selected);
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
      if (!mesh || mesh.userData.isLight) return null;
      return cutPlaneController.getLocalCutPlane(mesh);
    },
    addPrimitiveMesh(record: SceneObjectRecord, autoSelect = false) {
      if (isDisposed()) return;
      const mesh = primitivePool.createMesh(record);
      scene.add(mesh);
      meshMap.set(record.id, mesh);
      meshList.push(mesh);
      if (autoSelect) {
        selectionController.selectById(record.id);
        subElementController.setActiveMesh(selectionController.getSelectedMesh());
        syncTransformAttachment();
        onSelectObject(record.id);
      }
      onRequestRender();
    },
    addLightRig(record: SceneObjectRecord, autoSelect = false) {
      if (isDisposed()) return;
      const mesh = lightPool.createRig(record);
      scene.add(mesh);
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
    renameObjectMesh(objectId: string, nextName: string) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (mesh) mesh.name = nextName;
    },
    setObjectVisibility(objectId: string, visible: boolean) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh) return;
      mesh.visible = visible;
      if (mesh.userData.isLight) {
        lightPool.refreshShadowBudgets();
      }
      if (!visible && selectionController.getSelectedId() === objectId) {
        selectionController.selectById(null);
        subElementController.setActiveMesh(null);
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
      const mesh = meshMap.get(objectId);
      if (!mesh) return;
      applyMeshTransformValues(mesh, position, rotation, scale);
      if (mesh.userData.isLight) {
        lightPool.updateRigScaleVisuals(objectId);
      }
      if (selectionController.getSelectedId() === objectId) {
        selectionController.syncOutline();
        subElementController.syncAfterMeshMutation();
      }
      onRequestRender();
    },
    setObjectColor(objectId: string, colorHex: string) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh) return;
      if (mesh.userData.isLight) lightPool.setRigColor(objectId, colorHex);
      else primitivePool.setMeshColor(mesh, colorHex);
      onRequestRender();
    },
    setObjectMaterialPreset(
      objectId: string,
      presetId: MaterialPresetId | undefined
    ) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight) return;
      primitivePool.setMeshMaterialPreset(mesh, presetId);
    },
    async setObjectTexture(objectId: string, textureAssetId: string | undefined) {
      if (isDisposed()) return;
      const mesh = meshMap.get(objectId);
      if (!mesh || mesh.userData.isLight) return;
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
      preferredSelectedId?: string | null
    ): string | null {
      if (isDisposed()) return null;
      return syncSceneMeshSnapshot({
        scene,
        primitivePool,
        lightPool,
        meshMap,
        meshList,
        selectionController,
        subElementController,
        syncTransformAttachment,
        syncEnvironmentLighting,
        onSelectObject,
        onRequestRender,
        records,
        preferredSelectedId,
      });
    },
    async exportSceneModel(format: ModelExportFormat, projectName: string) {
      if (isDisposed()) return null;
      return exportSceneToModel({
        three,
        scene,
        camera,
        renderer,
        meshMap,
        projectName,
        format,
      });
    },
  };
}
