import type * as THREE from 'three';
import {ObjectMirrorPlane, SceneObjectRecord} from '../types/forma';
import {
  DEFAULT_MIRROR_VISUAL_STYLE,
  isMirrorEligibleKind,
  MirrorLineVisualStyle,
  resolveActiveMirrorPlanes,
  sanitizeMirrorVisualStyle,
} from './mirrorCatalog';
import {buildMirrorVisualGroup, createMirrorPoseHelper} from './mirrorVisualBuilder';

export interface MirrorController {
  activatePlacement: (mesh: THREE.Mesh | null, existingLocalPlane?: ObjectMirrorPlane) => void;
  deactivatePlacement: () => void;
  isPlacementActive: () => boolean;
  getPlacementObjectId: () => string | null;
  getPlacementObject: () => THREE.Object3D | null;
  getLocalMirrorPlane: (targetMesh: THREE.Mesh) => ObjectMirrorPlane | null;
  setStyle: (style: Partial<MirrorLineVisualStyle>) => void;
  syncActiveMirrors: (records: SceneObjectRecord[], meshMap: Map<string, THREE.Mesh>) => void;
  syncVisualPoseForMesh: (mesh: THREE.Mesh) => void;
  syncAllVisualPoses: (meshMap: Map<string, THREE.Mesh>) => void;
  dispose: () => void;
}

interface ActiveMirrorVisualEntry {
  planes: Array<{holder: THREE.Group; plane: ObjectMirrorPlane}>;
  disposables: THREE.BufferGeometry[];
}

export function createMirrorController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  onRequestRender: () => void;
}): MirrorController {
  const {three, scene, onRequestRender} = params;

  let currentStyle: MirrorLineVisualStyle = {...DEFAULT_MIRROR_VISUAL_STYLE};
  let placementActive = false;
  let placementTargetId: string | null = null;
  let cachedRecords: SceneObjectRecord[] = [];
  let cachedMeshMap = new Map<string, THREE.Mesh>();

  const poseHelper = createMirrorPoseHelper(three);
  const lineMat = new three.MeshBasicMaterial({
    color: currentStyle.color,
    transparent: true,
    opacity: currentStyle.opacity,
    toneMapped: false,
    depthTest: true,
  });
  const planeMat = new three.MeshBasicMaterial({
    color: currentStyle.color,
    transparent: true,
    opacity: Math.max(0.08, currentStyle.opacity * 0.24),
    side: three.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const borderMat = new three.LineBasicMaterial({
    color: currentStyle.color,
    transparent: true,
    opacity: Math.min(1, currentStyle.opacity * 0.8),
    toneMapped: false,
  });

  const placementRoot = new three.Group();
  placementRoot.name = 'FormaMirrorPlacementLine';
  placementRoot.visible = false;
  placementRoot.userData.isEditorHelper = true;
  placementRoot.userData.isMirrorPlane = true;
  scene.add(placementRoot);

  const activeGroup = new three.Group();
  activeGroup.name = 'FormaMirrorActiveLines';
  activeGroup.userData.isEditorHelper = true;
  scene.add(activeGroup);

  let placementDisposables: THREE.BufferGeometry[] = [];
  const activeVisuals = new Map<string, ActiveMirrorVisualEntry>();

  const clearPlacementVisuals = () => {
    placementRoot.clear();
    for (const geo of placementDisposables) geo.dispose();
    placementDisposables = [];
  };

  const clearActiveVisuals = () => {
    activeGroup.clear();
    activeVisuals.forEach((entry) => {
      for (const geo of entry.disposables) geo.dispose();
    });
    activeVisuals.clear();
  };

  const rebuildActiveVisuals = () => {
    clearActiveVisuals();
    for (const rec of cachedRecords) {
      if (rec.visible === false || !isMirrorEligibleKind(rec.kind)) continue;
      if (placementActive && placementTargetId === rec.id) continue;
      const planes = resolveActiveMirrorPlanes(rec);
      if (planes.length === 0) continue;
      const mesh = cachedMeshMap.get(rec.id);
      if (!mesh || !mesh.visible) continue;

      const span = poseHelper.computeMeshSpan(mesh);
      const entryPlanes: Array<{holder: THREE.Group; plane: ObjectMirrorPlane}> = [];
      const disposables: THREE.BufferGeometry[] = [];

      for (const plane of planes) {
        const built = buildMirrorVisualGroup({
          three,
          lineMat,
          planeMat,
          borderMat,
          style: currentStyle,
          span,
          withPlacementGuides: false,
        });
        poseHelper.positionGroupOnLocalPlane(built.group, mesh, plane);
        activeGroup.add(built.group);
        entryPlanes.push({holder: built.group, plane});
        disposables.push(...built.disposables);
      }

      activeVisuals.set(rec.id, {planes: entryPlanes, disposables});
    }
  };

  const activatePlacement = (mesh: THREE.Mesh | null, existingLocalPlane?: ObjectMirrorPlane) => {
    clearPlacementVisuals();
    if (!mesh) {
      placementActive = false;
      placementTargetId = null;
      placementRoot.visible = false;
      rebuildActiveVisuals();
      onRequestRender();
      return;
    }

    placementActive = true;
    placementTargetId = String(mesh.userData.objectId ?? '') || null;
    const built = buildMirrorVisualGroup({
      three,
      lineMat,
      planeMat,
      borderMat,
      style: currentStyle,
      span: poseHelper.computeMeshSpan(mesh),
      withPlacementGuides: true,
    });
    placementRoot.add(built.group);
    placementDisposables = built.disposables;

    if (existingLocalPlane) {
      poseHelper.positionGroupOnLocalPlane(placementRoot, mesh, existingLocalPlane);
    } else {
      poseHelper.computeDefaultCenter(mesh, poseHelper.center);
      mesh.getWorldQuaternion(poseHelper.quatScratch);
      placementRoot.position.copy(poseHelper.center);
      placementRoot.quaternion.copy(poseHelper.quatScratch);
      placementRoot.scale.set(1, 1, 1);
    }

    placementRoot.visible = true;
    rebuildActiveVisuals();
    onRequestRender();
  };

  const deactivatePlacement = () => {
    placementActive = false;
    placementTargetId = null;
    placementRoot.visible = false;
    clearPlacementVisuals();
    rebuildActiveVisuals();
    onRequestRender();
  };

  const getLocalMirrorPlane = (targetMesh: THREE.Mesh): ObjectMirrorPlane | null => {
    if (!placementActive) return null;
    return poseHelper.computeLocalPlaneFromWorldObject(placementRoot, targetMesh);
  };

  const setStyle = (patch: Partial<MirrorLineVisualStyle>) => {
    currentStyle = sanitizeMirrorVisualStyle({...currentStyle, ...patch});
    lineMat.color.set(currentStyle.color);
    lineMat.opacity = currentStyle.opacity;
    planeMat.color.set(currentStyle.color);
    planeMat.opacity = Math.max(0.08, currentStyle.opacity * 0.24);
    borderMat.color.set(currentStyle.color);
    borderMat.opacity = Math.min(1, currentStyle.opacity * 0.8);

    if (placementActive && placementTargetId) {
      const targetMesh = cachedMeshMap.get(placementTargetId) ?? null;
      if (targetMesh) {
        const savedPos = placementRoot.position.clone();
        const savedQuat = placementRoot.quaternion.clone();
        clearPlacementVisuals();
        const built = buildMirrorVisualGroup({
          three,
          lineMat,
          planeMat,
          borderMat,
          style: currentStyle,
          span: poseHelper.computeMeshSpan(targetMesh),
          withPlacementGuides: true,
        });
        placementRoot.add(built.group);
        placementDisposables = built.disposables;
        placementRoot.position.copy(savedPos);
        placementRoot.quaternion.copy(savedQuat);
      }
    }
    rebuildActiveVisuals();
    onRequestRender();
  };

  const syncActiveMirrors = (
    records: SceneObjectRecord[],
    meshMap: Map<string, THREE.Mesh>
  ) => {
    cachedRecords = records;
    cachedMeshMap = meshMap;
    rebuildActiveVisuals();
    onRequestRender();
  };

  const syncVisualPoseForMesh = (mesh: THREE.Mesh) => {
    const id = mesh.userData.objectId as string | undefined;
    if (!id) return;
    const entry = activeVisuals.get(id);
    if (!entry) return;
    for (const item of entry.planes) {
      poseHelper.positionGroupOnLocalPlane(item.holder, mesh, item.plane);
    }
  };

  const syncAllVisualPoses = (meshMap: Map<string, THREE.Mesh>) => {
    activeVisuals.forEach((entry, id) => {
      const mesh = meshMap.get(id);
      if (!mesh) return;
      for (const item of entry.planes) {
        poseHelper.positionGroupOnLocalPlane(item.holder, mesh, item.plane);
      }
    });
  };

  const dispose = () => {
    placementActive = false;
    placementTargetId = null;
    clearPlacementVisuals();
    clearActiveVisuals();
    scene.remove(placementRoot);
    scene.remove(activeGroup);
    lineMat.dispose();
    planeMat.dispose();
    borderMat.dispose();
  };

  return {
    activatePlacement,
    deactivatePlacement,
    isPlacementActive: () => placementActive,
    getPlacementObjectId: () => placementTargetId,
    getPlacementObject: () => (placementActive ? placementRoot : null),
    getLocalMirrorPlane,
    setStyle,
    syncActiveMirrors,
    syncVisualPoseForMesh,
    syncAllVisualPoses,
    dispose,
  };
}
