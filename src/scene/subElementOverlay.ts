import type * as THREE from 'three';
import {SelectionSubMode, SubElementTarget} from '../types/forma';
import {EditableMeshTopology} from './editableMeshGeometry';

export interface SubElementOverlay {
  group: THREE.Group;
  getVertexMesh: () => THREE.InstancedMesh | null;
  getEdgeLines: () => THREE.LineSegments | null;
  sync: (
    mesh: THREE.Mesh | null,
    subMode: SelectionSubMode,
    target: SubElementTarget | null,
    extraFaces?: number[]
  ) => void;
  dispose: () => void;
}

export function createSubElementOverlay(
  three: typeof THREE,
  scene: THREE.Scene
): SubElementOverlay {
  const group = new three.Group();
  group.name = 'FormaSubElementOverlay';
  group.visible = false;
  scene.add(group);

  const vertexSphereGeo = new three.SphereGeometry(0.056, 12, 8);
  const vertexMat = new three.MeshBasicMaterial({
    color: '#FFFFFF',
    toneMapped: false,
    depthTest: true,
  });
  const edgeAllMat = new three.LineBasicMaterial({
    color: '#93C5FD',
    transparent: true,
    opacity: 0.65,
    toneMapped: false,
  });
  const edgeSelGeo = new three.CylinderGeometry(0.022, 0.022, 1, 8);
  const edgeSelMat = new three.MeshBasicMaterial({
    color: '#F59E0B',
    toneMapped: false,
  });
  const faceSelMat = new three.MeshBasicMaterial({
    color: '#F59E0B',
    transparent: true,
    opacity: 0.42,
    side: three.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  const faceBorderMat = new three.LineBasicMaterial({
    color: '#FBBF24',
    toneMapped: false,
  });

  let vertexInstances: THREE.InstancedMesh | null = null;
  let vertexCapacity = 0;
  let edgeLines: THREE.LineSegments | null = null;
  let edgeSelMesh: THREE.Mesh | null = null;
  let faceSelMesh: THREE.Mesh | null = null;
  let faceBorderLoop: THREE.LineLoop | null = null;

  const dummy = new three.Object3D();
  const baseColor = new three.Color('#E5E7EB');
  const selColor = new three.Color('#F59E0B');
  const vecA = new three.Vector3();
  const vecB = new three.Vector3();
  const dir = new three.Vector3();
  const up = new three.Vector3(0, 1, 0);
  const worldPos = new three.Vector3();
  const worldQuat = new three.Quaternion();
  const worldScale = new three.Vector3();

  const clearDynamicChildren = () => {
    if (edgeLines) {
      edgeLines.geometry.dispose();
      group.remove(edgeLines);
      edgeLines = null;
    }
    if (edgeSelMesh) {
      group.remove(edgeSelMesh);
      edgeSelMesh = null;
    }
    if (faceSelMesh) {
      faceSelMesh.geometry.dispose();
      group.remove(faceSelMesh);
      faceSelMesh = null;
    }
    if (faceBorderLoop) {
      faceBorderLoop.geometry.dispose();
      group.remove(faceBorderLoop);
      faceBorderLoop = null;
    }
    if (vertexInstances) {
      vertexInstances.visible = false;
    }
  };

  const ensureVertexPool = (count: number): THREE.InstancedMesh => {
    if (!vertexInstances || vertexCapacity < count) {
      if (vertexInstances) {
        group.remove(vertexInstances);
        vertexInstances.dispose();
      }
      vertexCapacity = Math.max(count, 16);
      vertexInstances = new three.InstancedMesh(vertexSphereGeo, vertexMat, vertexCapacity);
      vertexInstances.frustumCulled = false;
      vertexInstances.renderOrder = 4;
      group.add(vertexInstances);
    }
    vertexInstances.count = count;
    vertexInstances.visible = true;
    return vertexInstances;
  };

  const sync = (
    mesh: THREE.Mesh | null,
    subMode: SelectionSubMode,
    target: SubElementTarget | null,
    extraFaces: number[] = []
  ) => {
    clearDynamicChildren();
    if (!mesh || subMode === 'object' || !mesh.visible) {
      group.visible = false;
      return;
    }
    const topology = mesh.userData.topology as EditableMeshTopology | undefined;
    if (!topology) {
      group.visible = false;
      return;
    }

    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(worldPos, worldQuat, worldScale);

    group.visible = true;
    group.position.copy(worldPos);
    group.quaternion.copy(worldQuat);
    group.scale.set(1, 1, 1);

    const sx = worldScale.x || 1;
    const sy = worldScale.y || 1;
    const sz = worldScale.z || 1;
    const verts = topology.data.vertices;
    const vCount = verts.length / 3;

    if (subMode === 'vertex') {
      const inst = ensureVertexPool(vCount);
      const selectedIdx = target?.type === 'vertex' ? target.vertexIndex : -1;
      for (let i = 0; i < vCount; i++) {
        const isSel = i === selectedIdx;
        dummy.position.set(verts[i * 3] * sx, verts[i * 3 + 1] * sy, verts[i * 3 + 2] * sz);
        dummy.scale.setScalar(isSel ? 1.5 : 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        inst.setColorAt(i, isSel ? selColor : baseColor);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      return;
    }

    if (subMode === 'edge') {
      const linePos = new Float32Array(topology.edges.length * 6);
      for (let i = 0; i < topology.edges.length; i++) {
        const [a, b] = topology.edges[i];
        const o = i * 6;
        linePos[o] = verts[a * 3] * sx;
        linePos[o + 1] = verts[a * 3 + 1] * sy;
        linePos[o + 2] = verts[a * 3 + 2] * sz;
        linePos[o + 3] = verts[b * 3] * sx;
        linePos[o + 4] = verts[b * 3 + 1] * sy;
        linePos[o + 5] = verts[b * 3 + 2] * sz;
      }
      const lineGeo = new three.BufferGeometry();
      lineGeo.setAttribute('position', new three.BufferAttribute(linePos, 3));
      lineGeo.computeBoundingSphere();
      edgeLines = new three.LineSegments(lineGeo, edgeAllMat);
      edgeLines.renderOrder = 3;
      group.add(edgeLines);

      if (target?.type === 'edge') {
        const [a, b] = target.vertices;
        vecA.set(verts[a * 3] * sx, verts[a * 3 + 1] * sy, verts[a * 3 + 2] * sz);
        vecB.set(verts[b * 3] * sx, verts[b * 3 + 1] * sy, verts[b * 3 + 2] * sz);
        dir.subVectors(vecB, vecA);
        const len = dir.length();
        if (len > 1e-5) {
          edgeSelMesh = new three.Mesh(edgeSelGeo, edgeSelMat);
          edgeSelMesh.position.addVectors(vecA, vecB).multiplyScalar(0.5);
          edgeSelMesh.quaternion.setFromUnitVectors(up, dir.normalize());
          edgeSelMesh.scale.set(1, len, 1);
          edgeSelMesh.raycast = () => {};
          edgeSelMesh.renderOrder = 5;
          group.add(edgeSelMesh);
        }
      }
      return;
    }

    if (subMode === 'face' && (target?.type === 'face' || extraFaces.length > 0)) {
      const faceSet = new Set<number>(extraFaces);
      if (target?.type === 'face' && extraFaces.length === 0) faceSet.add(target.faceIndex);
      const triVertsFlat: number[] = [];
      for (const fi of faceSet) {
        const f = topology.data.faces[fi];
        if (!f || f.length < 3) continue;
        for (let i = 1; i < f.length - 1; i++) triVertsFlat.push(f[0], f[i], f[i + 1]);
      }
      if (triVertsFlat.length >= 3) {
        const triPos = new Float32Array(triVertsFlat.length * 3);
        for (let k = 0; k < triVertsFlat.length; k++) {
          const vi = triVertsFlat[k];
          triPos[k * 3] = verts[vi * 3] * sx;
          triPos[k * 3 + 1] = verts[vi * 3 + 1] * sy;
          triPos[k * 3 + 2] = verts[vi * 3 + 2] * sz;
        }
        const fGeo = new three.BufferGeometry();
        fGeo.setAttribute('position', new three.BufferAttribute(triPos, 3));
        faceSelMesh = new three.Mesh(fGeo, faceSelMat);
        faceSelMesh.raycast = () => {};
        faceSelMesh.renderOrder = 3;
        group.add(faceSelMesh);
      }
      const borderFace = target?.type === 'face' ? topology.data.faces[target.faceIndex] : undefined;
      if (borderFace && borderFace.length >= 3 && extraFaces.length === 0) {
        const borderPos = new Float32Array(borderFace.length * 3);
        for (let i = 0; i < borderFace.length; i++) {
          const vi = borderFace[i];
          borderPos[i * 3] = verts[vi * 3] * sx;
          borderPos[i * 3 + 1] = verts[vi * 3 + 1] * sy;
          borderPos[i * 3 + 2] = verts[vi * 3 + 2] * sz;
        }
        const bGeo = new three.BufferGeometry();
        bGeo.setAttribute('position', new three.BufferAttribute(borderPos, 3));
        faceBorderLoop = new three.LineLoop(bGeo, faceBorderMat);
        faceBorderLoop.raycast = () => {};
        faceBorderLoop.renderOrder = 4;
        group.add(faceBorderLoop);
      }
    }
  };

  const dispose = () => {
    clearDynamicChildren();
    if (vertexInstances) {
      group.remove(vertexInstances);
      vertexInstances.dispose();
      vertexInstances = null;
    }
    scene.remove(group);
    vertexSphereGeo.dispose();
    vertexMat.dispose();
    edgeAllMat.dispose();
    edgeSelGeo.dispose();
    edgeSelMat.dispose();
    faceSelMat.dispose();
    faceBorderMat.dispose();
  };

  return {
    group,
    getVertexMesh: () => vertexInstances,
    getEdgeLines: () => edgeLines,
    sync,
    dispose,
  };
}
