import type * as THREE from 'three';

export interface MeshUvBounds {
  cx: number;
  cy: number;
  cz: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

const QUAD_UVS: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

export function computeMeshUvBounds(vertices: number[]): MeshUvBounds {
  const vCount = Math.floor(vertices.length / 3);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;

  for (let i = 0; i < vCount; i++) {
    const x = vertices[i * 3];
    const y = vertices[i * 3 + 1];
    const z = vertices[i * 3 + 2];
    sumX += x;
    sumY += y;
    sumZ += z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  return {
    cx: vCount > 0 ? sumX / vCount : 0,
    cy: vCount > 0 ? sumY / vCount : 0,
    cz: vCount > 0 ? sumZ / vCount : 0,
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
  };
}

export function computeFaceCornerUvs(
  vertices: number[],
  face: number[],
  faceCount: number,
  bounds: MeshUvBounds
): Array<[number, number]> {
  if (faceCount <= 6 && face.length === 4) {
    return QUAD_UVS;
  }

  let faceMinY = Infinity;
  let faceMaxY = -Infinity;
  for (const vi of face) {
    const y = vertices[vi * 3 + 1] ?? 0;
    if (y < faceMinY) faceMinY = y;
    if (y > faceMaxY) faceMaxY = y;
  }

  if (face.length >= 3 && faceMaxY - faceMinY < 1e-4) {
    const spanX = Math.max(1e-4, bounds.maxX - bounds.minX);
    const spanZ = Math.max(1e-4, bounds.maxZ - bounds.minZ);
    return face.map((vi) => [
      ((vertices[vi * 3] ?? 0) - bounds.minX) / spanX,
      1 - ((vertices[vi * 3 + 2] ?? 0) - bounds.minZ) / spanZ,
    ]);
  }

  const spanY = Math.max(1e-4, bounds.maxY - bounds.minY);
  const rawUvs: Array<[number, number]> = [];
  const poleIndices: number[] = [];
  let nonPoleSumU = 0;
  let nonPoleCount = 0;

  for (let i = 0; i < face.length; i++) {
    const vi = face[i];
    const x = (vertices[vi * 3] ?? 0) - bounds.cx;
    const y = vertices[vi * 3 + 1] ?? 0;
    const z = (vertices[vi * 3 + 2] ?? 0) - bounds.cz;
    const v = Math.max(0, Math.min(1, (y - bounds.minY) / spanY));
    if (Math.hypot(x, z) < 1e-4) {
      poleIndices.push(i);
      rawUvs.push([0.5, v]);
    } else {
      const u = 0.5 + Math.atan2(x, z) / (Math.PI * 2);
      rawUvs.push([u, v]);
      nonPoleSumU += u;
      nonPoleCount += 1;
    }
  }

  if (poleIndices.length > 0 && nonPoleCount > 0) {
    const avgU = nonPoleSumU / nonPoleCount;
    for (const idx of poleIndices) {
      rawUvs[idx][0] = avgU;
    }
  }

  let minU = Infinity;
  let maxU = -Infinity;
  for (const [u] of rawUvs) {
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
  }
  if (maxU - minU > 0.5) {
    for (const pair of rawUvs) {
      if (pair[0] < 0.5) pair[0] += 1;
    }
  }

  return rawUvs;
}

export function syncSplitCornerNormals(
  geometry: THREE.BufferGeometry,
  faceCount: number,
  vertexToCorners: number[][]
): void {
  geometry.computeVertexNormals();
  if (faceCount <= 6) return;

  const normAttr = geometry.attributes.normal as THREE.BufferAttribute | undefined;
  if (!normAttr) return;
  const arr = normAttr.array as Float32Array;

  for (const corners of vertexToCorners) {
    if (corners.length <= 1) continue;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const c of corners) {
      sx += arr[c * 3];
      sy += arr[c * 3 + 1];
      sz += arr[c * 3 + 2];
    }
    const len = Math.hypot(sx, sy, sz);
    if (len < 1e-5) continue;
    const ax = sx / len;
    const ay = sy / len;
    const az = sz / len;

    let sharp = false;
    for (const c of corners) {
      const dot = arr[c * 3] * ax + arr[c * 3 + 1] * ay + arr[c * 3 + 2] * az;
      if (dot < 0.45) {
        sharp = true;
        break;
      }
    }
    if (sharp) continue;

    for (const c of corners) {
      arr[c * 3] = ax;
      arr[c * 3 + 1] = ay;
      arr[c * 3 + 2] = az;
    }
  }
  normAttr.needsUpdate = true;
}
