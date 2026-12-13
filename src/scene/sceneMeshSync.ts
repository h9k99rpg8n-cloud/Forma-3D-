import type * as THREE from 'three';
import {
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {DelkaMeshPool} from './delkaFactory';
import {
  isGroupEffectivelyVisible,
  isObjectEffectivelyVisible,
} from './hierarchyMath';
import {isLightKind} from './lightCatalog';
import {LightRigPool} from './lightsFactory';
import {PrimitiveMeshPool} from './primitivesFactory';
import type {SceneEngineController} from './sceneEngineTypes';
import {
  applyRecordParentAndFlags,
  buildAllMeshesIntoScene,
  syncGroupsInScene,
} from './sceneHierarchySync';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';

export function bindSceneViewportEvents(params: {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  onResize: () => void;
  onContextLost: (lost: boolean) => void;
  onRequestRender: () => void;
}): () => void {
  const {container, canvas, onResize, onContextLost, onRequestRender} = params;
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  resizeObserver?.observe(container);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost(true);
  };
  const handleContextRestored = () => {
    onContextLost(false);
    onRequestRender();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  return () => {
    resizeObserver?.disconnect();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
  };
}

export function createNoopSceneController(): SceneEngineController {
  const noop = () => {};
  return {
    orbitByDelta: noop,
    alignToAxis: noop,
    setInteractionEnabled: noop,
    setGridVisible: noop,
    setCameraSensitivity: noop,
    setScaleMode: noop,
    setCutPlaneStyle: noop,
    getGraphicsInfo: () => ({
      webgl2Supported: false,
      webglSupported: false,
      webgpuDetected: false,
      isSoftwareGl: false,
    }),
    setToolMode: noop,
    setSubMode: noop,
    setSubTarget: noop,
    previewObjectMeshData: noop,
    setCutPlaneMode: noop,
    getCutPlaneLocalData: () => null,
    previewSubTransform: noop,
    commitSubTransform: noop,
    selectObjectById: noop,
    setOpenedGroupId: noop,
    setMultiSelectMode: noop,
    setMultiSelectedIds: noop,
    syncHierarchyMetadata: noop,
    addPrimitiveMesh: noop,
    addLightRig: noop,
    addDelkaMesh: noop,
    setDelkaPlayback: noop,
    setDelkaFilter: noop,
    renameObjectMesh: noop,
    setObjectVisibility: noop,
    previewObjectTransform: noop,
    setObjectColor: noop,
    setObjectSurfaceProps: noop,
    setObjectMaterialPreset: noop,
    setObjectTexture: async () => {},
    setLightProps: noop,
    syncObjectsSnapshot: () => null,
    setSky: async () => {},
    captureThumbnail: () => null,
    exportSceneModel: async () => null,
    dispose: noop,
  };
}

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
  delkaPool: DelkaMeshPool;
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
  groupMap: Map<string, THREE.Group>;
  selectionController: SelectionController;
  subElementController?: SubElementController;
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
    three,
    scene,
    primitivePool,
    lightPool,
    delkaPool,
    meshMap,
    meshList,
    groupMap,
    selectionController,
    subElementController,
    syncTransformAttachment,
    syncEnvironmentLighting,
    onSelectObject,
    onRequestRender,
    records,
    folders,
    groups,
    preferredSelectedId,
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
        : isDelkaKind(record.kind)
          ? delkaPool.createMesh(record)
          : primitivePool.createMesh(record);
      meshMap.set(record.id, mesh);
    } else if (isLightKind(record.kind)) {
      lightPool.updateRigFromRecord(record);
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
  const activeNode = selectionController.getSelectedMesh();
  const activeMesh = activeNode && !activeNode.userData.isGroup ? (activeNode as THREE.Mesh) : null;
  subElementController?.setActiveMesh(activeMesh);
  subElementController?.syncAfterMeshMutation();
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
    delkaPool,
    objects: initialObjects,
    folders: initialFolders,
    groups: initialGroups,
    isLightKindFn: isLightKind,
    isDelkaKindFn: isDelkaKind,
  });
}

export function createSceneRenderer(
  three: typeof import('three'),
  container: HTMLElement,
  width: number,
  height: number,
  isSoftwareGl: boolean
): THREE.WebGLRenderer {
  const renderer = new three.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = three.SRGBColorSpace;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = three.PCFSoftShadowMap;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setSize(width, height, false);
  Object.assign(renderer.domElement.style, {
    width: '100%',
    height: '100%',
    display: 'block',
    touchAction: 'none',
  });
  container.appendChild(renderer.domElement);
  return renderer;
}
