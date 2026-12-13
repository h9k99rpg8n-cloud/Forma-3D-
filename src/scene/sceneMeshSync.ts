import type * as THREE from 'three';
import {SceneObjectRecord} from '../types/forma';
import {isLightKind} from './lightCatalog';
import {LightRigPool} from './lightsFactory';
import {PrimitiveMeshPool} from './primitivesFactory';
import type {SceneEngineController} from './sceneEngineTypes';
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
    addPrimitiveMesh: noop,
    addLightRig: noop,
    renameObjectMesh: noop,
    setObjectVisibility: noop,
    previewObjectTransform: noop,
    setObjectColor: noop,
    setObjectMaterialPreset: noop,
    setObjectTexture: async () => {},
    setLightProps: noop,
    syncObjectsSnapshot: () => null,
    setSky: async () => {},
    exportSceneModel: async () => null,
    dispose: noop,
  };
}

export function applyMeshTransformValues(
  mesh: THREE.Mesh,
  position: [number, number, number],
  rotation: [number, number, number],
  scale: [number, number, number]
): void {
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
}

export function syncSceneMeshSnapshot(params: {
  scene: THREE.Scene;
  primitivePool: PrimitiveMeshPool;
  lightPool: LightRigPool;
  meshMap: Map<string, THREE.Mesh>;
  meshList: THREE.Mesh[];
  selectionController: SelectionController;
  subElementController?: SubElementController;
  syncTransformAttachment: () => void;
  syncEnvironmentLighting: () => void;
  onSelectObject: (objectId: string | null) => void;
  onRequestRender: () => void;
  records: SceneObjectRecord[];
  preferredSelectedId?: string | null;
}): string | null {
  const {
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
  } = params;

  const nextIds = new Set(records.map((item) => item.id));
  const previousSelectedId = selectionController.getSelectedId();

  if (previousSelectedId && !nextIds.has(previousSelectedId)) {
    selectionController.selectById(null);
    syncTransformAttachment();
  }

  for (const [id, mesh] of Array.from(meshMap.entries())) {
    if (!nextIds.has(id)) {
      scene.remove(mesh);
      if (mesh.userData.isLight) lightPool.disposeRig(mesh);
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
        : primitivePool.createMesh(record);
      scene.add(mesh);
      meshMap.set(record.id, mesh);
    } else if (isLightKind(record.kind)) {
      lightPool.updateRigFromRecord(record);
    } else {
      mesh.name = record.name;
      mesh.visible = record.visible !== false;
      applyMeshTransformValues(
        mesh,
        record.position,
        record.rotation ?? [0, 0, 0],
        record.scale ?? [1, 1, 1]
      );
      primitivePool.updateMeshGeometry(mesh, record);
      primitivePool.setMeshColor(mesh, record.color);
      primitivePool.setMeshMaterialPreset(mesh, record.materialPreset);
      void primitivePool.setMeshTexture(mesh, record.textureAssetId);
    }
    meshList.push(mesh);
  }

  const preferred = preferredSelectedId
    ? records.find((item) => item.id === preferredSelectedId) ?? null
    : null;
  const previous = previousSelectedId
    ? records.find((item) => item.id === previousSelectedId) ?? null
    : null;

  let resolvedSelectedId: string | null = null;
  if (preferred && preferred.visible !== false) {
    resolvedSelectedId = preferred.id;
  } else if (previous && previous.visible !== false) {
    resolvedSelectedId = previous.id;
  }

  selectionController.selectById(resolvedSelectedId);
  selectionController.syncOutline();
  subElementController?.setActiveMesh(selectionController.getSelectedMesh());
  subElementController?.syncAfterMeshMutation();
  syncTransformAttachment();
  syncEnvironmentLighting();
  onSelectObject(resolvedSelectedId);
  onRequestRender();

  return resolvedSelectedId;
}

export function populateInitialMeshes(
  scene: THREE.Scene,
  primitivePool: PrimitiveMeshPool,
  lightPool: LightRigPool,
  initialObjects: SceneObjectRecord[]
): {meshMap: Map<string, THREE.Mesh>; meshList: THREE.Mesh[]} {
  const meshMap = new Map<string, THREE.Mesh>();
  const meshList: THREE.Mesh[] = [];
  for (const record of initialObjects) {
    const mesh = isLightKind(record.kind)
      ? lightPool.createRig(record)
      : primitivePool.createMesh(record);
    scene.add(mesh);
    meshMap.set(record.id, mesh);
    meshList.push(mesh);
  }
  return {meshMap, meshList};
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

