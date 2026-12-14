import type * as THREE from 'three';
import {ObjectMirrorPlane} from '../types/forma';
import {MirrorLineVisualStyle} from './mirrorCatalog';

const THICKNESS_RADIUS: Record<MirrorLineVisualStyle['thickness'], number> = {
  thin: 0.011,
  medium: 0.022,
  thick: 0.038,
};

export function buildMirrorVisualGroup(params: {
  three: typeof THREE;
  lineMat: THREE.MeshBasicMaterial;
  planeMat: THREE.MeshBasicMaterial;
  borderMat: THREE.LineBasicMaterial;
  style: MirrorLineVisualStyle;
  span: number;
  withPlacementGuides: boolean;
}): {group: THREE.Group; disposables: THREE.BufferGeometry[]} {
  const {three, lineMat, planeMat, borderMat, style, span, withPlacementGuides} = params;
  const group = new three.Group();
  const disposables: THREE.BufferGeometry[] = [];
  group.userData.isEditorHelper = true;
  group.userData.isMirrorVisual = true;

  const radius = THICKNESS_RADIUS[style.thickness];
  const lineLength = span * 1.35;

  if (style.style === 'dashed') {
    const segCount = 9;
    const step = lineLength / segCount;
    const dashLen = step * 0.6;
    const segGeo = new three.CylinderGeometry(radius, radius, dashLen, 8);
    disposables.push(segGeo);
    for (let i = 0; i < segCount; i++) {
      const y = -lineLength * 0.5 + step * (i + 0.5);
      const dash = new three.Mesh(segGeo, lineMat);
      dash.position.set(0, y, 0);
      dash.raycast = () => {};
      dash.renderOrder = 8;
      group.add(dash);
    }
  } else {
    const cylGeo = new three.CylinderGeometry(radius, radius, lineLength, 10);
    disposables.push(cylGeo);
    const mainLine = new three.Mesh(cylGeo, lineMat);
    mainLine.raycast = () => {};
    mainLine.renderOrder = 8;
    group.add(mainLine);
  }

  const crossGeo = new three.CylinderGeometry(radius * 0.65, radius * 0.65, span * 0.92, 8);
  crossGeo.rotateX(Math.PI / 2);
  disposables.push(crossGeo);
  const crossLine = new three.Mesh(crossGeo, lineMat);
  crossLine.raycast = () => {};
  crossLine.renderOrder = 8;
  group.add(crossLine);

  if (style.showPlaneTint) {
    const pGeo = new three.PlaneGeometry(span, span);
    pGeo.rotateY(Math.PI / 2);
    disposables.push(pGeo);
    const planeMesh = new three.Mesh(pGeo, planeMat);
    planeMesh.raycast = () => {};
    planeMesh.renderOrder = 6;
    group.add(planeMesh);

    const edgeGeo = new three.EdgesGeometry(pGeo);
    disposables.push(edgeGeo);
    const border = new three.LineSegments(edgeGeo, borderMat);
    border.raycast = () => {};
    border.renderOrder = 7;
    group.add(border);
  }

  if (withPlacementGuides) {
    const tickGeo = new three.ConeGeometry(radius * 2.2, radius * 4.5, 8);
    disposables.push(tickGeo);
    const leftArrow = new three.Mesh(tickGeo, lineMat);
    leftArrow.rotation.z = -Math.PI / 2;
    leftArrow.position.set(span * 0.24, 0, 0);
    leftArrow.raycast = () => {};
    leftArrow.renderOrder = 8;
    const rightArrow = new three.Mesh(tickGeo, lineMat);
    rightArrow.rotation.z = Math.PI / 2;
    rightArrow.position.set(-span * 0.24, 0, 0);
    rightArrow.raycast = () => {};
    rightArrow.renderOrder = 8;
    group.add(leftArrow, rightArrow);
  }

  return {group, disposables};
}

export function createMirrorPoseHelper(three: typeof THREE) {
  const worldBox = new three.Box3();
  const center = new three.Vector3();
  const sizeVec = new three.Vector3();
  const localOrigin = new three.Vector3();
  const worldNormal = new three.Vector3();
  const invTargetMat = new three.Matrix4();
  const normalMat = new three.Matrix3();
  const xAxis = new three.Vector3(1, 0, 0);
  const quatScratch = new three.Quaternion();

  const computeMeshSpan = (mesh: THREE.Mesh): number => {
    mesh.updateMatrixWorld(true);
    worldBox.setFromObject(mesh);
    if (worldBox.isEmpty()) return 2.4;
    worldBox.getSize(sizeVec);
    return Math.max(2.1, Math.max(sizeVec.x, sizeVec.y, sizeVec.z) * 1.35);
  };

  const computeDefaultCenter = (mesh: THREE.Mesh, outCenter: THREE.Vector3) => {
    mesh.updateMatrixWorld(true);
    worldBox.setFromObject(mesh);
    if (worldBox.isEmpty()) outCenter.copy(mesh.position);
    else worldBox.getCenter(outCenter);
  };

  const positionGroupOnLocalPlane = (
    holder: THREE.Group,
    mesh: THREE.Mesh,
    plane: ObjectMirrorPlane
  ) => {
    mesh.updateMatrixWorld(true);
    localOrigin.set(plane.point[0], plane.point[1], plane.point[2]).applyMatrix4(mesh.matrixWorld);
    invTargetMat.copy(mesh.matrixWorld).invert();
    const ie = invTargetMat.elements;
    normalMat.set(ie[0], ie[1], ie[2], ie[4], ie[5], ie[6], ie[8], ie[9], ie[10]);
    worldNormal
      .set(plane.normal[0], plane.normal[1], plane.normal[2])
      .applyMatrix3(normalMat);
    if (worldNormal.lengthSq() < 1e-8) {
      const e = mesh.matrixWorld.elements;
      worldNormal.set(e[0], e[1], e[2]);
    }
    worldNormal.normalize();
    quatScratch.setFromUnitVectors(xAxis, worldNormal);
    holder.position.copy(localOrigin);
    holder.quaternion.copy(quatScratch);
    holder.scale.set(1, 1, 1);
  };

  const computeLocalPlaneFromWorldObject = (
    worldObj: THREE.Object3D,
    targetMesh: THREE.Mesh
  ): ObjectMirrorPlane => {
    worldObj.updateMatrixWorld(true);
    targetMesh.updateMatrixWorld(true);
    invTargetMat.copy(targetMesh.matrixWorld).invert();
    localOrigin.copy(worldObj.position).applyMatrix4(invTargetMat);

    worldNormal.set(1, 0, 0).applyQuaternion(worldObj.quaternion).normalize();
    const e = targetMesh.matrixWorld.elements;
    normalMat.set(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]);
    const localNormal = worldNormal.clone().applyMatrix3(normalMat).normalize();

    return {
      point: [localOrigin.x, localOrigin.y, localOrigin.z],
      normal: [localNormal.x, localNormal.y, localNormal.z],
    };
  };

  return {
    center,
    quatScratch,
    computeMeshSpan,
    computeDefaultCenter,
    positionGroupOnLocalPlane,
    computeLocalPlaneFromWorldObject,
  };
}
