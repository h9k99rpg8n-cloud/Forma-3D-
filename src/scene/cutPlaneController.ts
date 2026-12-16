import type * as THREE from 'three';

import {MirrorAxis} from '../types/forma';

export interface CutPlaneController {
  activateForMesh: (mesh: THREE.Mesh | null) => void;
  deactivate: () => void;
  snapToAxis: (axis: MirrorAxis) => void;
  setStyle: (colorHex: string, opacity: number) => void;
  isActive: () => boolean;
  getPlaneObject: () => THREE.Object3D | null;
  getLocalCutPlane: (
    targetMesh: THREE.Mesh
  ) => {point: [number, number, number]; normal: [number, number, number]} | null;
  dispose: () => void;
}

export function createCutPlaneController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  onRequestRender: () => void;
}): CutPlaneController {
  const {three, scene, onRequestRender} = params;

  const root = new three.Group();
  root.name = 'FormaCutPlane';
  root.visible = false;
  root.userData.isEditorHelper = true;
  root.userData.isCutPlane = true;

  const planeGeo = new three.PlaneGeometry(1, 1);
  planeGeo.rotateX(-Math.PI / 2);
  const planeMat = new three.MeshBasicMaterial({
    color: '#EF4444',
    transparent: true,
    opacity: 0.34,
    side: three.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const planeMesh = new three.Mesh(planeGeo, planeMat);
  planeMesh.raycast = () => {};
  planeMesh.renderOrder = 6;
  root.add(planeMesh);

  const borderGeo = new three.EdgesGeometry(planeGeo);
  const borderMat = new three.LineBasicMaterial({
    color: '#FCA5A5',
    toneMapped: false,
  });
  const borderLines = new three.LineSegments(borderGeo, borderMat);
  borderLines.raycast = () => {};
  borderLines.renderOrder = 7;
  root.add(borderLines);

  const stemGeo = new three.BufferGeometry().setFromPoints([
    new three.Vector3(0, 0, 0),
    new three.Vector3(0, 0.45, 0),
  ]);
  const stemLine = new three.Line(stemGeo, borderMat);
  stemLine.raycast = () => {};
  stemLine.renderOrder = 7;
  root.add(stemLine);

  scene.add(root);

  let active = false;
  let currentMesh: THREE.Mesh | null = null;
  const worldBox = new three.Box3();
  const center = new three.Vector3();
  const sizeVec = new three.Vector3();
  const localOrigin = new three.Vector3();
  const worldNormal = new three.Vector3();
  const invTargetMat = new three.Matrix4();
  const normalMat = new three.Matrix3();

  const applyAxisRotation = (axis: MirrorAxis) => {
    if (axis === 'x') root.rotation.set(0, 0, -Math.PI / 2);
    else if (axis === 'z') root.rotation.set(Math.PI / 2, 0, 0);
    else root.rotation.set(0, 0, 0);
  };

  const activateForMesh = (mesh: THREE.Mesh | null) => {
    currentMesh = mesh;
    if (!mesh) {
      active = false;
      root.visible = false;
      onRequestRender();
      return;
    }
    mesh.updateMatrixWorld(true);
    worldBox.setFromObject(mesh);
    if (worldBox.isEmpty()) {
      center.copy(mesh.position);
      sizeVec.set(2.4, 2.4, 2.4);
    } else {
      worldBox.getCenter(center);
      worldBox.getSize(sizeVec);
    }
    const span = Math.max(2.2, Math.max(sizeVec.x, sizeVec.y, sizeVec.z) * 1.45);
    planeMesh.scale.set(span, 1, span);
    borderLines.scale.set(span, 1, span);
    root.position.copy(center);
    applyAxisRotation('y');
    root.scale.set(1, 1, 1);
    root.visible = true;
    active = true;
    onRequestRender();
  };

  const snapToAxis = (axis: MirrorAxis) => {
    if (!active) return;
    if (currentMesh) {
      currentMesh.updateMatrixWorld(true);
      worldBox.setFromObject(currentMesh);
      if (!worldBox.isEmpty()) worldBox.getCenter(center);
      else center.copy(currentMesh.position);
      root.position.copy(center);
    }
    applyAxisRotation(axis);
    onRequestRender();
  };

  const deactivate = () => {
    active = false;
    currentMesh = null;
    root.visible = false;
    onRequestRender();
  };

  const localNormalScratch = new three.Vector3();

  const getLocalCutPlane = (targetMesh: THREE.Mesh) => {
    if (!active) return null;
    root.updateMatrixWorld(true);
    targetMesh.updateMatrixWorld(true);
    invTargetMat.copy(targetMesh.matrixWorld).invert();
    localOrigin.copy(root.position).applyMatrix4(invTargetMat);

    worldNormal.set(0, 1, 0).applyQuaternion(root.quaternion).normalize();
    // Transform world plane normal to object local space via M^T_3x3
    const e = targetMesh.matrixWorld.elements;
    normalMat.set(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]);
    localNormalScratch.copy(worldNormal).applyMatrix3(normalMat).normalize();

    return {
      point: [localOrigin.x, localOrigin.y, localOrigin.z] as [number, number, number],
      normal: [localNormalScratch.x, localNormalScratch.y, localNormalScratch.z] as [number, number, number],
    };
  };

  const dispose = () => {
    active = false;
    scene.remove(root);
    planeGeo.dispose();
    planeMat.dispose();
    borderGeo.dispose();
    borderMat.dispose();
    stemGeo.dispose();
  };

  const borderColorScratch = new three.Color();
  const whiteScratch = new three.Color('#FFFFFF');

  const setStyle = (colorHex: string, opacity: number) => {
    const cleanColor = /^#[0-9a-fA-F]{6}$/.test(colorHex) ? colorHex : '#EF4444';
    const cleanOpacity = Number.isFinite(opacity)
      ? Math.min(0.75, Math.max(0.15, opacity))
      : 0.34;
    planeMat.color.set(cleanColor);
    planeMat.opacity = cleanOpacity;
    borderColorScratch.set(cleanColor).lerp(whiteScratch, 0.42);
    borderMat.color.copy(borderColorScratch);
    onRequestRender();
  };

  return {
    activateForMesh,
    deactivate,
    snapToAxis,
    setStyle,
    isActive: () => active,
    getPlaneObject: () => (active ? root : null),
    getLocalCutPlane,
    dispose,
  };
}
