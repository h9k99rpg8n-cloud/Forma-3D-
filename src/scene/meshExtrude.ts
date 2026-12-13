import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData, computeVerticesCentroid} from './editableMeshData';

export interface ExtrudeFaceResult {
  meshData: EditableMeshData;
  extrudedFaceIndex: number;
  vertexIndices: number[];
  centroid: [number, number, number];
}

export function computeFaceNormal(
  vertices: number[],
  face: number[]
): [number, number, number] {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  const n = face.length;
  for (let i = 0; i < n; i++) {
    const a = face[i] * 3;
    const b = face[(i + 1) % n] * 3;
    const ax = vertices[a] ?? 0;
    const ay = vertices[a + 1] ?? 0;
    const az = vertices[a + 2] ?? 0;
    const bx = vertices[b] ?? 0;
    const by = vertices[b + 1] ?? 0;
    const bz = vertices[b + 2] ?? 0;
    nx += (ay - by) * (az + bz);
    ny += (az - bz) * (ax + bx);
    nz += (ax - bx) * (ay + by);
  }
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) return [0, 1, 0];
  return [nx / len, ny / len, nz / len];
}

export function extrudeMeshFace(
  source: EditableMeshData,
  faceIndex: number,
  distance: number
): ExtrudeFaceResult | null {
  const face = source.faces[faceIndex];
  if (!face || face.length < 3) return null;

  const data = cloneEditableMeshData(source);
  const [nx, ny, nz] = computeFaceNormal(data.vertices, face);
  const dx = nx * distance;
  const dy = ny * distance;
  const dz = nz * distance;

  const newIndices: number[] = [];
  for (let i = 0; i < face.length; i++) {
    const srcIdx = face[i];
    const newIdx = Math.floor(data.vertices.length / 3);
    data.vertices.push(
      (data.vertices[srcIdx * 3] ?? 0) + dx,
      (data.vertices[srcIdx * 3 + 1] ?? 0) + dy,
      (data.vertices[srcIdx * 3 + 2] ?? 0) + dz
    );
    newIndices.push(newIdx);
  }

  data.faces[faceIndex] = [...newIndices];

  for (let i = 0; i < face.length; i++) {
    const next = (i + 1) % face.length;
    const a = face[i];
    const b = face[next];
    const na = newIndices[i];
    const nb = newIndices[next];
    if (a !== b && na !== nb) {
      data.faces.push([a, b, nb, na]);
    }
  }

  const centroid = computeVerticesCentroid(data.vertices, newIndices);
  return {
    meshData: data,
    extrudedFaceIndex: faceIndex,
    vertexIndices: newIndices,
    centroid,
  };
}
