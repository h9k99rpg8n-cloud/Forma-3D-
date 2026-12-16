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

function updateDynamicLineAttribute(
  three: typeof THREE,
  geo: THREE.BufferGeometry,
  current: Float32Array<ArrayBuffer>,
  neededFloats: number,
  drawCount: number
): Float32Array<ArrayBuffer> {
  let buf = current;
  if (buf.length < neededFloats) {
    buf = new Float32Array(Math.max(neededFloats, buf.length * 2, 192));
    geo.setAttribute('position', new three.BufferAttribute(buf, 3));
  } else {
    const attr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (attr) attr.needsUpdate = true;
    else geo.setAttribute('position', new three.BufferAttribute(buf, 3));
  }
  geo.setDrawRange(0, drawCount);
  geo.computeBoundingSphere();
  return buf;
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
  const vertexMat = new three.MeshBasicMaterial({color: '#FFFFFF', toneMapped: false, depthTest: true});
  const edgeAllMat = new three.LineBasicMaterial({
    color: '#93C5FD', transparent: true, opacity: 0.65, toneMapped: false,
  });
  const edgeSelGeo = new three.CylinderGeometry(0.022, 0.022, 1, 8);
  const edgeSelMat = new three.MeshBasicMaterial({color: '#F59E0B', toneMapped: false});
  const faceSelMat = new three.MeshBasicMaterial({
    color: '#F59E0B', transparent: true, opacity: 0.42, side: three.DoubleSide,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
  });
  const faceBorderMat = new three.LineBasicMaterial({color: '#FBBF24', toneMapped: false});

  // Persistent reusable sub-element meshes & geometries (zero per-frame GPU reallocations)
  let edgeBuf = new Float32Array(192);
  const edgeGeo = new three.BufferGeometry();
  edgeGeo.setAttribute('position', new three.BufferAttribute(edgeBuf, 3));
  const edgeLines = new three.LineSegments(edgeGeo, edgeAllMat);
  edgeLines.renderOrder = 3;
  edgeLines.visible = false;
  edgeLines.frustumCulled = false;

  const edgeSelMesh = new three.Mesh(edgeSelGeo, edgeSelMat);
  edgeSelMesh.raycast = () => {};
  edgeSelMesh.renderOrder = 5;
  edgeSelMesh.visible = false;

  let faceBuf = new Float32Array(192);
  const faceGeo = new three.BufferGeometry();
  faceGeo.setAttribute('position', new three.BufferAttribute(faceBuf, 3));
  const faceSelMesh = new three.Mesh(faceGeo, faceSelMat);
  faceSelMesh.raycast = () => {};
  faceSelMesh.renderOrder = 3;
  faceSelMesh.visible = false;
  faceSelMesh.frustumCulled = false;

  let borderBuf = new Float32Array(48);
  const borderGeo = new three.BufferGeometry();
  borderGeo.setAttribute('position', new three.BufferAttribute(borderBuf, 3));
  const faceBorderLoop = new three.LineLoop(borderGeo, faceBorderMat);
  faceBorderLoop.raycast = () => {};
  faceBorderLoop.renderOrder = 4;
  faceBorderLoop.visible = false;
  faceBorderLoop.frustumCulled = false;

  group.add(edgeLines, edgeSelMesh, faceSelMesh, faceBorderLoop);

  let vertexInstances: THREE.InstancedMesh | null = null;
  let vertexCapacity = 0;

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
  const triVertsFlat: number[] = [];
  const faceSet = new Set<number>();

  const hideAll = () => {
    edgeLines.visible = false;
    edgeSelMesh.visible = false;
    faceSelMesh.visible = false;
    faceBorderLoop.visible = false;
    if (vertexInstances) vertexInstances.visible = false;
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
    hideAll();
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
      const neededFloats = topology.edges.length * 6;
      if (edgeBuf.length < neededFloats) edgeBuf = new Float32Array(Math.max(neededFloats, edgeBuf.length * 2));
      for (let i = 0; i < topology.edges.length; i++) {
        const [a, b] = topology.edges[i];
        const o = i * 6;
        edgeBuf[o] = verts[a * 3] * sx;
        edgeBuf[o + 1] = verts[a * 3 + 1] * sy;
        edgeBuf[o + 2] = verts[a * 3 + 2] * sz;
        edgeBuf[o + 3] = verts[b * 3] * sx;
        edgeBuf[o + 4] = verts[b * 3 + 1] * sy;
        edgeBuf[o + 5] = verts[b * 3 + 2] * sz;
      }
      edgeBuf = updateDynamicLineAttribute(three, edgeGeo, edgeBuf, neededFloats, topology.edges.length * 2);
      edgeLines.visible = topology.edges.length > 0;

      if (target?.type === 'edge') {
        const [a, b] = target.vertices;
        vecA.set(verts[a * 3] * sx, verts[a * 3 + 1] * sy, verts[a * 3 + 2] * sz);
        vecB.set(verts[b * 3] * sx, verts[b * 3 + 1] * sy, verts[b * 3 + 2] * sz);
        dir.subVectors(vecB, vecA);
        const len = dir.length();
        if (len > 1e-5) {
          edgeSelMesh.position.addVectors(vecA, vecB).multiplyScalar(0.5);
          edgeSelMesh.quaternion.setFromUnitVectors(up, dir.normalize());
          edgeSelMesh.scale.set(1, len, 1);
          edgeSelMesh.visible = true;
        }
      }
      return;
    }

    if (subMode === 'face' && (target?.type === 'face' || extraFaces.length > 0)) {
      faceSet.clear();
      for (const fi of extraFaces) faceSet.add(fi);
      if (target?.type === 'face' && extraFaces.length === 0) faceSet.add(target.faceIndex);
      triVertsFlat.length = 0;
      for (const fi of faceSet) {
        const f = topology.data.faces[fi];
        if (!f || f.length < 3) continue;
        for (let i = 1; i < f.length - 1; i++) triVertsFlat.push(f[0], f[i], f[i + 1]);
      }
      if (triVertsFlat.length >= 3) {
        const neededFloats = triVertsFlat.length * 3;
        if (faceBuf.length < neededFloats) faceBuf = new Float32Array(Math.max(neededFloats, faceBuf.length * 2));
        for (let k = 0; k < triVertsFlat.length; k++) {
          const vi = triVertsFlat[k];
          faceBuf[k * 3] = verts[vi * 3] * sx;
          faceBuf[k * 3 + 1] = verts[vi * 3 + 1] * sy;
          faceBuf[k * 3 + 2] = verts[vi * 3 + 2] * sz;
        }
        faceBuf = updateDynamicLineAttribute(three, faceGeo, faceBuf, neededFloats, triVertsFlat.length);
        faceSelMesh.visible = true;
      }
      const borderFace = target?.type === 'face' ? topology.data.faces[target.faceIndex] : undefined;
      if (borderFace && borderFace.length >= 3 && extraFaces.length === 0) {
        const neededFloats = borderFace.length * 3;
        if (borderBuf.length < neededFloats) borderBuf = new Float32Array(Math.max(neededFloats, borderBuf.length * 2));
        for (let i = 0; i < borderFace.length; i++) {
          const vi = borderFace[i];
          borderBuf[i * 3] = verts[vi * 3] * sx;
          borderBuf[i * 3 + 1] = verts[vi * 3 + 1] * sy;
          borderBuf[i * 3 + 2] = verts[vi * 3 + 2] * sz;
        }
        borderBuf = updateDynamicLineAttribute(three, borderGeo, borderBuf, neededFloats, borderFace.length);
        faceBorderLoop.visible = true;
      }
    }
  };

  const dispose = () => {
    hideAll();
    if (vertexInstances) {
      group.remove(vertexInstances);
      vertexInstances.dispose();
      vertexInstances = null;
    }
    scene.remove(group);
    edgeGeo.dispose();
    faceGeo.dispose();
    borderGeo.dispose();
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
    getEdgeLines: () => (edgeLines.visible ? edgeLines : null),
    sync,
    dispose,
  };
}
