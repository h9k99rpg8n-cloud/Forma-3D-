import type * as THREE from 'three';
import {DelkaFilterId, SceneObjectRecord} from '../types/forma';
import {normalizeDelkaFilterId} from './delkaCatalog';
import {DEFAULT_CAMERA_RADIUS, resolveCameraRadius} from './sceneCameraCatalog';
import {clampNumber, MAX_LIGHT_RADIUS, MIN_LIGHT_RADIUS} from './transformMath';

import {
  buildCameraFrustumGeometries,
  CAMERA_DOT_CANVAS_SIZE,
  paintCameraCenterDot,
  paintCameraSelectionRing,
} from './cameraRigAssets';

interface CameraRigEntry {
  id: string;
  rootMesh: THREE.Mesh;
  tapHitMesh: THREE.Mesh;
  iconSprite: THREE.Sprite;
  haloSprite: THREE.Sprite;
  frustumLines: THREE.LineSegments;
  upFinLines: THREE.LineSegments;
  state: SceneObjectRecord;
  filter: DelkaFilterId;
}

export interface CameraRigPool {
  createRig: (record: SceneObjectRecord) => THREE.Mesh;
  updateRigFromRecord: (record: SceneObjectRecord) => void;
  updateRigLiveFilter: (objectId: string, filter: DelkaFilterId) => void;
  updateRigScaleVisuals: (objectId: string) => void;
  setRigSelected: (objectId: string, selected: boolean) => void;
  getRigFilter: (objectId: string) => DelkaFilterId;
  getCameraMeshById: (objectId: string) => THREE.Mesh | null;
  getFirstVisibleCameraId: () => string | null;
  disposeRig: (mesh: THREE.Mesh) => void;
  dispose: () => void;
}

export function createCameraRigPool(
  three: typeof THREE,
  _onReady?: () => void
): CameraRigPool {
  const entries = new Map<string, CameraRigEntry>();
  const canvases: HTMLCanvasElement[] = [];

  const makeTex = (painter: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = CAMERA_DOT_CANVAS_SIZE;
    c.height = CAMERA_DOT_CANVAS_SIZE;
    canvases.push(c);
    const ctx = c.getContext('2d');
    if (ctx) painter(ctx);
    const tex = new three.CanvasTexture(c);
    tex.colorSpace = three.SRGBColorSpace;
    tex.minFilter = three.LinearFilter;
    tex.magFilter = three.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  };

  const dotTex = makeTex(paintCameraCenterDot);
  const ringTex = makeTex(paintCameraSelectionRing);
  const {frustumGeo, finGeo} = buildCameraFrustumGeometries(three);
  const sharedHitGeo = new three.SphereGeometry(0.42, 10, 8);
  const sharedHitMat = new three.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  const sharedIconMat = new three.SpriteMaterial({
    map: dotTex,
    color: '#FFFFFF',
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    toneMapped: false,
  });
  const sharedHaloMat = new three.SpriteMaterial({
    map: ringTex,
    color: '#FFFFFF',
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const lineMat = new three.LineBasicMaterial({
    color: '#7DD3FC',
    transparent: true,
    opacity: 0.54,
    toneMapped: false,
  });
  const selectedLineMat = new three.LineBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.94,
    toneMapped: false,
  });
  const finMat = new three.LineBasicMaterial({
    color: '#BAE6FD',
    transparent: true,
    opacity: 0.42,
    toneMapped: false,
  });
  const selectedFinMat = new three.LineBasicMaterial({
    color: '#FCD34D',
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  });

  const syncCenterDotScale = (entry: CameraRigEntry, radius: number) => {
    const inv = 1 / Math.max(0.1, clampNumber(radius, MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2));
    entry.tapHitMesh.scale.setScalar(Math.max(0.85, 0.44 * inv));
    entry.iconSprite.scale.set(0.32 * inv, 0.32 * inv, 1);
    entry.haloSprite.scale.set(0.44 * inv, 0.44 * inv, 1);
  };

  const createRig = (record: SceneObjectRecord): THREE.Mesh => {
    const r = resolveCameraRadius(record);
    const rootMesh = new three.Mesh(sharedHitGeo, sharedHitMat);
    rootMesh.rotation.order = 'YXZ';
    rootMesh.name = record.name;
    rootMesh.userData.objectId = record.id;
    rootMesh.userData.kind = record.kind;
    rootMesh.userData.isCamera = true;
    rootMesh.userData.supportsRadiusScale = true;
    rootMesh.castShadow = false;
    rootMesh.receiveShadow = false;
    rootMesh.raycast = () => {};
    rootMesh.visible = record.visible !== false;
    rootMesh.position.set(...record.position);
    if (record.rotation) rootMesh.rotation.set(...record.rotation);
    rootMesh.scale.set(r, r, r);

    const tapHitMesh = new three.Mesh(sharedHitGeo, sharedHitMat);
    tapHitMesh.userData.objectId = record.id;
    rootMesh.add(tapHitMesh);

    const iconSprite = new three.Sprite(sharedIconMat);
    iconSprite.raycast = () => {};
    iconSprite.renderOrder = 4;
    rootMesh.add(iconSprite);

    const haloSprite = new three.Sprite(sharedHaloMat);
    haloSprite.raycast = () => {};
    haloSprite.renderOrder = 3;
    haloSprite.visible = false;
    rootMesh.add(haloSprite);

    const frustumLines = new three.LineSegments(frustumGeo, lineMat);
    frustumLines.raycast = () => {};
    const upFinLines = new three.LineSegments(finGeo, finMat);
    upFinLines.raycast = () => {};
    rootMesh.add(frustumLines, upFinLines);

    const entry: CameraRigEntry = {
      id: record.id,
      rootMesh,
      tapHitMesh,
      iconSprite,
      haloSprite,
      frustumLines,
      upFinLines,
      state: {...record, cameraRadius: r},
      filter: normalizeDelkaFilterId(record.cameraFilter),
    };
    entries.set(record.id, entry);
    syncCenterDotScale(entry, r);
    return rootMesh;
  };

  const updateRigFromRecord = (record: SceneObjectRecord) => {
    const entry = entries.get(record.id);
    if (!entry) return;
    const r = resolveCameraRadius(record);
    entry.state = {...record, cameraRadius: r};
    entry.filter = normalizeDelkaFilterId(record.cameraFilter);
    entry.rootMesh.name = record.name;
    entry.rootMesh.visible = record.visible !== false;
    entry.rootMesh.position.set(...record.position);
    entry.rootMesh.rotation.set(...(record.rotation ?? [0, 0, 0]));
    entry.rootMesh.scale.set(r, r, r);
    syncCenterDotScale(entry, r);
  };

  const updateRigScaleVisuals = (objectId: string) => {
    const entry = entries.get(objectId);
    if (!entry) return;
    const r = entry.rootMesh.scale.x || DEFAULT_CAMERA_RADIUS;
    entry.state = {...entry.state, cameraRadius: r};
    syncCenterDotScale(entry, r);
  };

  const setRigSelected = (objectId: string, selected: boolean) => {
    const entry = entries.get(objectId);
    if (!entry) return;
    entry.haloSprite.visible = selected;
    entry.frustumLines.material = selected ? selectedLineMat : lineMat;
    entry.upFinLines.material = selected ? selectedFinMat : finMat;
  };

  const disposeRig = (mesh: THREE.Mesh) => {
    const id = String(mesh.userData.objectId ?? '');
    entries.delete(id);
  };

  const dispose = () => {
    entries.clear();
    dotTex.dispose();
    ringTex.dispose();
    frustumGeo.dispose();
    finGeo.dispose();
    sharedHitGeo.dispose();
    sharedHitMat.dispose();
    sharedIconMat.dispose();
    sharedHaloMat.dispose();
    lineMat.dispose();
    selectedLineMat.dispose();
    finMat.dispose();
    selectedFinMat.dispose();
    for (const c of canvases) {
      c.width = 0;
      c.height = 0;
    }
    canvases.length = 0;
  };

  return {
    createRig,
    updateRigFromRecord,
    updateRigLiveFilter: (objectId, filter) => {
      const entry = entries.get(objectId);
      if (entry) entry.filter = normalizeDelkaFilterId(filter);
    },
    updateRigScaleVisuals,
    setRigSelected,
    getRigFilter: (objectId) => entries.get(objectId)?.filter ?? 'none',
    getCameraMeshById: (objectId) => entries.get(objectId)?.rootMesh ?? null,
    getFirstVisibleCameraId: () => {
      for (const [id, entry] of entries.entries()) {
        if (entry.rootMesh.visible) return id;
      }
      return null;
    },
    disposeRig,
    dispose,
  };
}
