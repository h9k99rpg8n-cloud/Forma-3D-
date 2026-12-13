import type * as THREE from 'three';
import {EditableMeshData} from '../types/forma';
import {extractMeshEdges} from './editableMeshData';
import {
  computeFaceCornerUvs,
  computeMeshUvBounds,
  syncSplitCornerNormals,
} from './editableMeshUvs';

export interface EditableMeshTopology {
  data: EditableMeshData;
  triToFace: number[];
  faceToTris: number[][];
  edges: Array<[number, number]>;
  vertexToCorners: number[][];
}

export function buildEditableBufferGeometry(
  three: typeof THREE,
  data: EditableMeshData
): {geometry: THREE.BufferGeometry; topology: EditableMeshTopology} {
  const vCount = Math.floor(data.vertices.length / 3);
  const vertexToCorners: number[][] = Array.from({length: vCount}, () => []);
  const bounds = computeMeshUvBounds(data.vertices);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const triToFace: number[] = [];
  const faceToTris: number[][] = [];

  for (let fIdx = 0; fIdx < data.faces.length; fIdx++) {
    const face = data.faces[fIdx];
    const faceUvs = computeFaceCornerUvs(data.vertices, face, data.faces.length, bounds);
    const faceStartCorner = positions.length / 3;

    for (let k = 0; k < face.length; k++) {
      const vi = face[k];
      const cornerIdx = positions.length / 3;
      positions.push(
        data.vertices[vi * 3],
        data.vertices[vi * 3 + 1],
        data.vertices[vi * 3 + 2]
      );
      const uv = faceUvs[k] ?? [0, 0];
      uvs.push(uv[0], uv[1]);
      if (vertexToCorners[vi]) {
        vertexToCorners[vi].push(cornerIdx);
      }
    }

    const tris: number[] = [];
    for (let i = 1; i < face.length - 1; i++) {
      const triIndex = triToFace.length;
      indices.push(faceStartCorner, faceStartCorner + i, faceStartCorner + i + 1);
      triToFace.push(fIdx);
      tris.push(triIndex);
    }
    faceToTris.push(tris);
  }

  const geometry = new three.BufferGeometry();
  geometry.setAttribute('position', new three.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new three.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);

  const topology: EditableMeshTopology = {
    data,
    triToFace,
    faceToTris,
    edges: extractMeshEdges(data.faces),
    vertexToCorners,
  };

  syncSplitCornerNormals(geometry, data.faces.length, vertexToCorners);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return {geometry, topology};
}

export function syncGeometryPositions(
  geometry: THREE.BufferGeometry,
  vertices: number[],
  topology?: EditableMeshTopology
): void {
  const posAttr = geometry.attributes.position as THREE.BufferAttribute | undefined;
  if (!posAttr) return;
  const arr = posAttr.array as Float32Array;

  if (topology && topology.vertexToCorners.length * 3 === vertices.length) {
    const map = topology.vertexToCorners;
    for (let vi = 0; vi < map.length; vi++) {
      const x = vertices[vi * 3];
      const y = vertices[vi * 3 + 1];
      const z = vertices[vi * 3 + 2];
      for (const cornerIdx of map[vi]) {
        arr[cornerIdx * 3] = x;
        arr[cornerIdx * 3 + 1] = y;
        arr[cornerIdx * 3 + 2] = z;
      }
    }
    posAttr.needsUpdate = true;
    syncSplitCornerNormals(geometry, topology.data.faces.length, topology.vertexToCorners);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return;
  }

  if (posAttr.count * 3 !== vertices.length) return;
  for (let i = 0; i < vertices.length; i++) {
    arr[i] = vertices[i];
  }
  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

export function applySubTransformMatrix(params: {
  three: typeof THREE;
  baseVertices: number[];
  vertexIndices: number[];
  centroid: [number, number, number];
  targetPos: [number, number, number];
  eulerRot: [number, number, number];
  scale: [number, number, number];
  outVertices: number[];
}): void {
  const {
    three,
    baseVertices,
    vertexIndices,
    centroid,
    targetPos,
    eulerRot,
    scale,
    outVertices,
  } = params;
  const q = new three.Quaternion().setFromEuler(
    new three.Euler(eulerRot[0], eulerRot[1], eulerRot[2])
  );
  const pos = new three.Vector3(targetPos[0], targetPos[1], targetPos[2]);
  const scl = new three.Vector3(scale[0], scale[1], scale[2]);
  const mat = new three.Matrix4().compose(pos, q, scl);
  const v = new three.Vector3();

  for (let i = 0; i < baseVertices.length; i++) {
    outVertices[i] = baseVertices[i];
  }

  for (const idx of vertexIndices) {
    const o = idx * 3;
    v.set(
      baseVertices[o] - centroid[0],
      baseVertices[o + 1] - centroid[1],
      baseVertices[o + 2] - centroid[2]
    ).applyMatrix4(mat);
    outVertices[o] = v.x;
    outVertices[o + 1] = v.y;
    outVertices[o + 2] = v.z;
  }
}
