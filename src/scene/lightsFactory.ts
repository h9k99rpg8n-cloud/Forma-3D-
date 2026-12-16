import type * as THREE from 'three';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {getLightDefinition} from './lightCatalog';
import {createLightIconTexturePool} from './lightIconTextures';
import {
  attachLightKindVisuals,
  createLightSharedGeometries,
  LightRigEntry,
  syncLightRigVisuals,
} from './lightRigBuilders';
import {LightPropsPatch} from './sceneObjectUpdates';
import {
  clampNumber,
  DEFAULT_LIGHT_RADIUS,
  MAX_LIGHT_RADIUS,
  MIN_LIGHT_RADIUS,
} from './transformMath';

export interface LightRigPool {
  createRig: (record: SceneObjectRecord) => THREE.Mesh;
  updateRigFromRecord: (record: SceneObjectRecord) => void;
  updateRigLiveProps: (objectId: string, patch: LightPropsPatch) => void;
  updateRigScaleVisuals: (objectId: string) => void;
  setRigColor: (objectId: string, hex: string) => void;
  setRigSelected: (objectId: string, selected: boolean) => void;
  getSunAngleHandles: () => THREE.Mesh[];
  getSunAngleValue: (objectId: string) => number;
  refreshShadowBudgets: () => void;
  disposeRig: (mesh: THREE.Mesh) => void;
  dispose: () => void;
}

export function createLightRigPool(
  three: typeof THREE,
  onTextureReady?: () => void
): LightRigPool {
  const entries = new Map<string, LightRigEntry>();
  const iconTextures = createLightIconTexturePool(three, () => onTextureReady?.());
  const sharedGeos = createLightSharedGeometries(three);
  const sharedHitGeo = new three.SphereGeometry(0.42, 10, 8);
  const sharedSunWheelGeo = new three.TorusGeometry(0.48, 0.011, 6, 36);
  sharedSunWheelGeo.rotateX(Math.PI / 2);

  const sharedHitMat = new three.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  const sharedHaloSpriteMat = new three.SpriteMaterial({
    map: iconTextures.getSelectionRingTexture(),
    color: '#FFFFFF',
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const sharedLineMat = new three.LineBasicMaterial({
    color: '#FDE68A',
    transparent: true,
    opacity: 0.48,
    toneMapped: false,
  });
  const sharedSelectedLineMat = new three.LineBasicMaterial({
    color: '#FCD34D',
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  const sharedDimLineMat = new three.LineBasicMaterial({
    color: '#93C5FD',
    transparent: true,
    opacity: 0.28,
    toneMapped: false,
  });
  const sharedSelectedDimLineMat = new three.LineBasicMaterial({
    color: '#FDBA74',
    transparent: true,
    opacity: 0.62,
    toneMapped: false,
  });

  const applyShadowSize = (e: LightRigEntry, size: number) => {
    if (e.light.shadow.mapSize.x === size) return;
    e.light.shadow.mapSize.set(size, size);
    if (e.light.shadow.map) {
      e.light.shadow.map.dispose();
      e.light.shadow.map = null;
    }
  };

  const refreshShadowBudgets = () => {
    const shadowPoints: LightRigEntry[] = [];
    const shadowFocused: LightRigEntry[] = [];
    entries.forEach((e) => {
      if (!e.rootMesh.visible || !e.light.castShadow) return;
      if (e.kind === 'light_point') shadowPoints.push(e);
      else shadowFocused.push(e);
    });
    // Cubemap shadow maps allocate 6 faces; cap at 256px for iOS Safari VRAM safety
    for (const e of shadowPoints) applyShadowSize(e, 256);

    const manyFocused = shadowFocused.length >= 2;
    for (const e of shadowFocused) {
      const targetSize = manyFocused ? 512 : e.kind === 'light_spot' ? 768 : 1024;
      applyShadowSize(e, targetSize);
    }
  };

  const resolveRecordRadius = (record: SceneObjectRecord): number =>
    clampNumber(
      record.lightRadius ?? record.scale?.[0] ?? DEFAULT_LIGHT_RADIUS,
      MIN_LIGHT_RADIUS,
      MAX_LIGHT_RADIUS,
      2
    );

  const createRig = (record: SceneObjectRecord): THREE.Mesh => {
    const kind = record.kind as LightKind;
    const def = getLightDefinition(kind);
    const disposables: Array<{dispose: () => void}> = [];

    const rootMesh = new three.Mesh(sharedHitGeo, sharedHitMat);
    rootMesh.name = record.name;
    rootMesh.userData.objectId = record.id;
    rootMesh.userData.kind = kind;
    rootMesh.userData.isLight = true;
    rootMesh.userData.supportsRadiusScale = def.supportsRadiusScale;
    rootMesh.castShadow = false;
    rootMesh.receiveShadow = false;
    rootMesh.raycast = () => {};
    rootMesh.visible = record.visible !== false;
    rootMesh.position.set(...record.position);
    if (record.rotation) rootMesh.rotation.set(...record.rotation);
    const r = resolveRecordRadius(record);
    rootMesh.scale.set(r, r, r);

    const tapHitMesh = new three.Mesh(sharedHitGeo, sharedHitMat);
    tapHitMesh.userData.objectId = record.id;
    rootMesh.add(tapHitMesh);

    const iconMat = new three.SpriteMaterial({
      map: iconTextures.getTexture(kind),
      color: '#FFFFFF',
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      toneMapped: false,
    });
    const iconSprite = new three.Sprite(iconMat);
    iconSprite.raycast = () => {};
    iconSprite.renderOrder = 4;
    rootMesh.add(iconSprite);
    disposables.push(iconMat);

    const haloSprite = new three.Sprite(sharedHaloSpriteMat);
    haloSprite.raycast = () => {};
    haloSprite.renderOrder = 3;
    haloSprite.visible = false;
    rootMesh.add(haloSprite);

    const built = attachLightKindVisuals({
      three,
      kind,
      recordId: record.id,
      rootMesh,
      sharedSunWheelGeo,
      sharedGeos,
      lineMat: sharedLineMat,
      dimLineMat: sharedDimLineMat,
      disposables,
    });

    const entry: LightRigEntry = {
      id: record.id,
      kind,
      rootMesh,
      tapHitMesh,
      iconSprite,
      iconMat,
      haloSprite,
      ...built,
      state: {...record, lightRadius: r},
      disposables,
    };
    entries.set(record.id, entry);
    syncLightRigVisuals(three, entry);
    refreshShadowBudgets();
    return rootMesh;
  };

  const updateRigFromRecord = (record: SceneObjectRecord) => {
    const entry = entries.get(record.id);
    if (!entry) return;
    const r = resolveRecordRadius(record);
    entry.state = {...record, lightRadius: r};
    entry.rootMesh.name = record.name;
    entry.rootMesh.visible = record.visible !== false;
    entry.rootMesh.position.set(...record.position);
    entry.rootMesh.rotation.set(...(record.rotation ?? [0, 0, 0]));
    entry.rootMesh.scale.set(r, r, r);
    syncLightRigVisuals(three, entry);
    refreshShadowBudgets();
  };

  const updateRigLiveProps = (objectId: string, patch: LightPropsPatch) => {
    const entry = entries.get(objectId);
    if (!entry) return;
    entry.state = {...entry.state, ...patch};
    if (typeof patch.lightRadius === 'number') {
      entry.rootMesh.scale.setScalar(patch.lightRadius);
    }
    syncLightRigVisuals(three, entry);
    refreshShadowBudgets();
  };

  const updateRigScaleVisuals = (objectId: string) => {
    const entry = entries.get(objectId);
    if (!entry) return;
    entry.state = {...entry.state, lightRadius: entry.rootMesh.scale.x};
    syncLightRigVisuals(three, entry);
  };

  const setRigColor = (objectId: string, hex: string) => {
    const entry = entries.get(objectId);
    if (!entry) return;
    entry.state = {...entry.state, color: hex};
    syncLightRigVisuals(three, entry);
  };

  const setRigSelected = (objectId: string, selected: boolean) => {
    const entry = entries.get(objectId);
    if (!entry) return;
    entry.haloSprite.visible = selected;
    const nextPrimary = selected ? sharedSelectedLineMat : sharedLineMat;
    const nextSecondary = selected ? sharedSelectedDimLineMat : sharedDimLineMat;
    for (const line of entry.primaryLines) line.material = nextPrimary;
    for (const line of entry.secondaryLines) line.material = nextSecondary;
    if (entry.sunWheel) {
      const mat = entry.sunWheel.material as THREE.MeshBasicMaterial;
      mat.opacity = selected ? 0.75 : 0.28;
    }
  };

  const getSunAngleHandles = (): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    entries.forEach((entry) => {
      if (entry.sunWheel && entry.rootMesh.visible) out.push(entry.sunWheel);
    });
    return out;
  };

  const getSunAngleValue = (objectId: string): number =>
    entries.get(objectId)?.state.sunAngle ?? 5;

  const disposeRig = (mesh: THREE.Mesh) => {
    const id = String(mesh.userData.objectId ?? '');
    const entry = entries.get(id);
    if (!entry) return;
    if (entry.light.shadow.map) entry.light.shadow.map.dispose();
    entry.light.dispose();
    entry.disposables.forEach((d) => d.dispose());
    entries.delete(id);
    refreshShadowBudgets();
  };

  const dispose = () => {
    Array.from(entries.values()).forEach((e) => disposeRig(e.rootMesh));
    iconTextures.dispose();
    sharedGeos.dispose();
    sharedHitGeo.dispose();
    sharedSunWheelGeo.dispose();
    sharedHitMat.dispose();
    sharedHaloSpriteMat.dispose();
    sharedLineMat.dispose();
    sharedSelectedLineMat.dispose();
    sharedDimLineMat.dispose();
    sharedSelectedDimLineMat.dispose();
  };

  return {
    createRig,
    updateRigFromRecord,
    updateRigLiveProps,
    updateRigScaleVisuals,
    setRigColor,
    setRigSelected,
    getSunAngleHandles,
    getSunAngleValue,
    refreshShadowBudgets,
    disposeRig,
    dispose,
  };
}
