import type * as THREE from 'three';

export interface CutKnifeController {
  activateForMesh: (mesh: THREE.Mesh | null) => void;
  deactivate: () => void;
  undoLastPoint: () => number;
  clearPoints: () => void;
  isActive: () => boolean;
  getPointCount: () => number;
  getLocalPoints: (targetMesh: THREE.Mesh) => Array<[number, number, number]>;
  getLocalViewDir: (targetMesh: THREE.Mesh) => [number, number, number];
  setPointsListener: (listener: ((count: number) => void) | null) => void;
  dispose: () => void;
}

export function createCutKnifeController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  domElement: HTMLElement;
  onRequestRender: () => void;
}): CutKnifeController {
  const {three, scene, camera, domElement, onRequestRender} = params;

  const group = new three.Group();
  group.name = 'FormaKnifeOverlay';
  group.visible = false;
  group.userData.isEditorHelper = true;
  scene.add(group);

  const markerGeo = new three.SphereGeometry(0.036, 12, 10);
  const markerMat = new three.MeshBasicMaterial({color: '#FB7185', toneMapped: false, depthTest: false});
  const lineMat = new three.LineBasicMaterial({color: '#FCA5A5', toneMapped: false, depthTest: false});
  let previewLine: THREE.Line | null = null;
  let listener: ((count: number) => void) | null = null;

  let active = false;
  let activeMesh: THREE.Mesh | null = null;
  const localPoints: THREE.Vector3[] = [];
  const markerMeshes: THREE.Mesh[] = [];
  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();
  const invMat = new three.Matrix4();

  let downX = 0;
  let downY = 0;
  let trackingId: number | null = null;

  const syncVisuals = () => {
    for (const m of markerMeshes) group.remove(m);
    markerMeshes.length = 0;
    if (previewLine) {
      group.remove(previewLine);
      previewLine.geometry.dispose();
      previewLine = null;
    }
    if (!active || !activeMesh) {
      group.visible = false;
      onRequestRender();
      return;
    }
    activeMesh.updateMatrixWorld(true);
    const worldPts: THREE.Vector3[] = [];
    for (const lp of localPoints) {
      const wp = lp.clone().applyMatrix4(activeMesh.matrixWorld);
      worldPts.push(wp);
      const dot = new three.Mesh(markerGeo, markerMat);
      dot.position.copy(wp);
      dot.renderOrder = 10;
      dot.raycast = () => {};
      group.add(dot);
      markerMeshes.push(dot);
    }
    if (worldPts.length >= 2) {
      const lineGeo = new three.BufferGeometry().setFromPoints(worldPts);
      previewLine = new three.Line(lineGeo, lineMat);
      previewLine.renderOrder = 9;
      previewLine.raycast = () => {};
      group.add(previewLine);
    }
    group.visible = true;
    onRequestRender();
  };

  const emitCount = () => listener?.(localPoints.length);

  const onPointerDown = (e: PointerEvent) => {
    if (!active || !activeMesh || (e.pointerType === 'mouse' && e.button !== 0)) return;
    trackingId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!active || !activeMesh || trackingId !== e.pointerId) return;
    trackingId = null;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 9) return;
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(activeMesh, false);
    if (hits.length === 0) return;
    activeMesh.updateMatrixWorld(true);
    invMat.copy(activeMesh.matrixWorld).invert();
    const ptLocal = hits[0].point.clone().applyMatrix4(invMat);
    localPoints.push(ptLocal);
    syncVisuals();
    emitCount();
  };

  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointerup', onPointerUp);

  return {
    activateForMesh: (mesh) => {
      activeMesh = mesh;
      active = Boolean(mesh);
      localPoints.length = 0;
      syncVisuals();
      emitCount();
    },
    deactivate: () => {
      active = false;
      activeMesh = null;
      localPoints.length = 0;
      syncVisuals();
      emitCount();
    },
    undoLastPoint: () => {
      if (localPoints.length > 0) {
        localPoints.pop();
        syncVisuals();
        emitCount();
      }
      return localPoints.length;
    },
    clearPoints: () => {
      localPoints.length = 0;
      syncVisuals();
      emitCount();
    },
    isActive: () => active,
    getPointCount: () => localPoints.length,
    getLocalPoints: (targetMesh) => {
      if (activeMesh && targetMesh !== activeMesh) return [];
      return localPoints.map((p) => [p.x, p.y, p.z]);
    },
    getLocalViewDir: (targetMesh) => {
      const worldDir = new three.Vector3();
      camera.getWorldDirection(worldDir);
      targetMesh.updateMatrixWorld(true);
      const q = new three.Quaternion();
      targetMesh.getWorldQuaternion(q);
      worldDir.applyQuaternion(q.invert()).normalize();
      return [worldDir.x, worldDir.y, worldDir.z];
    },
    setPointsListener: (next) => {
      listener = next;
    },
    dispose: () => {
      active = false;
      activeMesh = null;
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointerup', onPointerUp);
      syncVisuals();
      scene.remove(group);
      markerGeo.dispose();
      markerMat.dispose();
      lineMat.dispose();
    },
  };
}
