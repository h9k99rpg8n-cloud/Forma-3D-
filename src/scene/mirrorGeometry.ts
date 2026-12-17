import {EditableMeshData, ObjectMirrorPlane} from '../types/forma';
import {computeVerticesCentroid} from './editableMeshData';
import {compactMeshVertices} from './meshVertexMerge';
import {
  applyMultiMirrorSymmetryToVertices,
  detectRicherPlaneSide,
  MirrorSymmetryMap,
  MultiPlaneMirrorSymmetry,
  normalizeMirrorNormal,
  projectPointToMirrorPlane,
  reflectPointAcrossMirrorPlane,
} from './mirrorMultiAxis';

export {findClosestEdgeByMidpoint, findClosestFaceByCentroid} from './mirrorSubHelpers';
export {detectRicherPlaneSide};
export type {MirrorSymmetryMap, MultiPlaneMirrorSymmetry};

const PLANE_CLIP_EPS = 1e-4;
const SEAM_MATCH_EPS = 0.018;
const PAIR_MATCH_DIST_SQ = 0.028 * 0.028;

function dedupConsecutive(arr: number[]): number[] {
  const out: number[] = [];
  for (const v of arr) {
    if (out.length === 0 || out[out.length - 1] !== v) out.push(v);
  }
  if (out.length > 1 && out[0] === out[out.length - 1]) out.pop();
  return out;
}

export function buildMirrorSymmetryMap(
  vertices: number[],
  plane: ObjectMirrorPlane
): MirrorSymmetryMap {
  const n = normalizeMirrorNormal(plane.normal);
  const p = plane.point;
  const vCount = Math.floor(vertices.length / 3);
  const pairMap = new Int32Array(vCount).fill(-1);
  const seamMask = new Uint8Array(vCount);
  const sideMask = new Int8Array(vCount);

  for (let i = 0; i < vCount; i++) {
    const d =
      (vertices[i * 3] - p[0]) * n[0] +
      (vertices[i * 3 + 1] - p[1]) * n[1] +
      (vertices[i * 3 + 2] - p[2]) * n[2];
    if (Math.abs(d) <= SEAM_MATCH_EPS) {
      seamMask[i] = 1;
      pairMap[i] = i;
    } else {
      sideMask[i] = d > 0 ? 1 : -1;
    }
  }

  for (let i = 0; i < vCount; i++) {
    if (seamMask[i] || pairMap[i] !== -1) continue;
    const [rx, ry, rz] = reflectPointAcrossMirrorPlane(
      vertices[i * 3],
      vertices[i * 3 + 1],
      vertices[i * 3 + 2],
      p,
      n
    );
    let bestJ = -1;
    let bestD2 = PAIR_MATCH_DIST_SQ;
    for (let j = 0; j < vCount; j++) {
      if (j === i || seamMask[j]) continue;
      const dx = vertices[j * 3] - rx;
      const dy = vertices[j * 3 + 1] - ry;
      const dz = vertices[j * 3 + 2] - rz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestJ = j;
      }
    }
    if (bestJ >= 0) {
      pairMap[i] = bestJ;
      if (pairMap[bestJ] === -1) pairMap[bestJ] = i;
    }
  }

  return {plane: {point: [...p], normal: n}, pairMap, seamMask, sideMask};
}

export function buildMultiPlaneSymmetryMap(
  vertices: number[],
  planes: ObjectMirrorPlane[]
): MultiPlaneMirrorSymmetry | undefined {
  if (planes.length === 0) return undefined;
  return {
    maps: planes.map((plane) => buildMirrorSymmetryMap(vertices, plane)),
  };
}

export function applyMirrorSymmetryToVertices(
  outVertices: number[],
  editedIndices: number[],
  symmetry: MultiPlaneMirrorSymmetry | MirrorSymmetryMap,
  clipping = false
): void {
  applyMultiMirrorSymmetryToVertices(outVertices, editedIndices, symmetry, clipping);
}

export function detectEditedPlaneSide(
  mesh: EditableMeshData,
  vertexIndices: number[],
  plane: ObjectMirrorPlane
): 1 | -1 {
  if (vertexIndices.length === 0) return 1;
  const n = normalizeMirrorNormal(plane.normal);
  const c = computeVerticesCentroid(mesh.vertices, vertexIndices);
  const d =
    (c[0] - plane.point[0]) * n[0] +
    (c[1] - plane.point[1]) * n[1] +
    (c[2] - plane.point[2]) * n[2];
  return d >= 0 ? 1 : -1;
}

export function buildMirroredEditableMesh(
  source: EditableMeshData,
  plane: ObjectMirrorPlane,
  preferredSide: 1 | -1 = 1
): EditableMeshData {
  const nRaw = normalizeMirrorNormal(plane.normal);
  const p = plane.point;
  const vCount = Math.floor(source.vertices.length / 3);
  if (vCount < 3 || source.faces.length === 0) return source;

  let hasPos = false;
  let hasNeg = false;
  const rawDists = new Float64Array(vCount);
  for (let i = 0; i < vCount; i++) {
    const d =
      (source.vertices[i * 3] - p[0]) * nRaw[0] +
      (source.vertices[i * 3 + 1] - p[1]) * nRaw[1] +
      (source.vertices[i * 3 + 2] - p[2]) * nRaw[2];
    rawDists[i] = d;
    if (d > PLANE_CLIP_EPS) hasPos = true;
    else if (d < -PLANE_CLIP_EPS) hasNeg = true;
  }

  const sign = (preferredSide === 1 ? (hasPos || !hasNeg) : (hasPos && !hasNeg)) ? 1 : -1;
  const n: [number, number, number] = [nRaw[0] * sign, nRaw[1] * sign, nRaw[2] * sign];

  const dists = new Float64Array(vCount);
  const sides = new Int8Array(vCount);
  for (let i = 0; i < vCount; i++) {
    const d = rawDists[i] * sign;
    dists[i] = d;
    sides[i] = d > PLANE_CLIP_EPS ? 1 : d < -PLANE_CLIP_EPS ? -1 : 0;
  }

  const halfVerts: number[] = [];
  const halfFaces: number[][] = [];
  const origToOut = new Map<number, number>();
  const cutMap = new Map<string, number>();
  const seamSet = new Set<number>();

  const getOrig = (origIdx: number, onPlane: boolean): number => {
    const existing = origToOut.get(origIdx);
    if (existing !== undefined) {
      if (onPlane) seamSet.add(existing);
      return existing;
    }
    let [x, y, z] = [source.vertices[origIdx * 3], source.vertices[origIdx * 3 + 1], source.vertices[origIdx * 3 + 2]];
    if (onPlane) [x, y, z] = projectPointToMirrorPlane(x, y, z, p, n);
    const nextIdx = Math.floor(halfVerts.length / 3);
    halfVerts.push(x, y, z);
    origToOut.set(origIdx, nextIdx);
    if (onPlane) seamSet.add(nextIdx);
    return nextIdx;
  };

  const getCut = (a: number, b: number, t: number): number => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    const existing = cutMap.get(key);
    if (existing !== undefined) return existing;
    const rx = source.vertices[a * 3] + (source.vertices[b * 3] - source.vertices[a * 3]) * t;
    const ry = source.vertices[a * 3 + 1] + (source.vertices[b * 3 + 1] - source.vertices[a * 3 + 1]) * t;
    const rz = source.vertices[a * 3 + 2] + (source.vertices[b * 3 + 2] - source.vertices[a * 3 + 2]) * t;
    const [px, py, pz] = projectPointToMirrorPlane(rx, ry, rz, p, n);
    const nextIdx = Math.floor(halfVerts.length / 3);
    halfVerts.push(px, py, pz);
    cutMap.set(key, nextIdx);
    seamSet.add(nextIdx);
    return nextIdx;
  };

  for (const face of source.faces) {
    const outFace: number[] = [];
    for (let i = 0; i < face.length; i++) {
      const curr = face[i];
      const next = face[(i + 1) % face.length];
      const sCurr = sides[curr];
      const sNext = sides[next];
      if (sCurr >= 0) outFace.push(getOrig(curr, sCurr === 0));
      if ((sCurr > 0 && sNext < 0) || (sCurr < 0 && sNext > 0)) {
        outFace.push(getCut(curr, next, dists[curr] / (dists[curr] - dists[next])));
      }
    }
    const clean = dedupConsecutive(outFace);
    if (clean.length >= 3 && new Set(clean).size >= 3) halfFaces.push(clean);
  }

  if (halfFaces.length === 0) return source;

  const halfVCount = Math.floor(halfVerts.length / 3);
  const outVerts = [...halfVerts];
  const outFaces = halfFaces.map((f) => [...f]);
  const mirrorMap = new Int32Array(halfVCount);

  for (let i = 0; i < halfVCount; i++) {
    const [x, y, z] = [halfVerts[i * 3], halfVerts[i * 3 + 1], halfVerts[i * 3 + 2]];
    const d = (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2];
    if (seamSet.has(i) || Math.abs(d) <= PLANE_CLIP_EPS) {
      mirrorMap[i] = i;
    } else {
      const [rx, ry, rz] = reflectPointAcrossMirrorPlane(x, y, z, p, n);
      const nextIdx = Math.floor(outVerts.length / 3);
      outVerts.push(rx, ry, rz);
      mirrorMap[i] = nextIdx;
    }
  }

  for (const face of halfFaces) {
    if (face.every((vi) => mirrorMap[vi] === vi)) continue;
    const mirrored = face.map((vi) => mirrorMap[vi]).reverse();
    if (mirrored.length >= 3 && new Set(mirrored).size >= 3) outFaces.push(mirrored);
  }

  return compactMeshVertices(outVerts, outFaces).meshData;
}

export function buildMultiPlaneMirroredMesh(
  source: EditableMeshData,
  planes: ObjectMirrorPlane[],
  editedIndices?: number[]
): EditableMeshData {
  let current = source;
  for (const plane of planes) {
    const side =
      editedIndices && editedIndices.length > 0
        ? detectEditedPlaneSide(source, editedIndices, plane)
        : detectRicherPlaneSide(current, plane);
    current = buildMirroredEditableMesh(current, plane, side);
  }
  return current;
}

export function refreshMeshMirrorSymmetry(mesh: {userData: Record<string, unknown>}): void {
  const planes = mesh.userData.mirrorPlanes as ObjectMirrorPlane[] | undefined;
  const fallbackPlane = mesh.userData.mirrorPlane as ObjectMirrorPlane | undefined;
  const activePlanes = planes && planes.length > 0 ? planes : fallbackPlane ? [fallbackPlane] : [];
  const topo = mesh.userData.topology as {data: EditableMeshData} | undefined;
  mesh.userData.mirrorSymmetry =
    activePlanes.length > 0 && topo
      ? buildMultiPlaneSymmetryMap(topo.data.vertices, activePlanes)
      : undefined;
}
