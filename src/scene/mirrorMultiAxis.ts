import {EditableMeshData, ObjectMirrorPlane} from '../types/forma';

export interface MirrorSymmetryMap {
  plane: ObjectMirrorPlane;
  pairMap: Int32Array;
  seamMask: Uint8Array;
  sideMask?: Int8Array;
}

export interface MultiPlaneMirrorSymmetry {
  maps: MirrorSymmetryMap[];
}

export function normalizeMirrorNormal(raw: [number, number, number]): [number, number, number] {
  const len = Math.hypot(raw[0], raw[1], raw[2]);
  return len < 1e-6 ? [1, 0, 0] : [raw[0] / len, raw[1] / len, raw[2] / len];
}

export function projectPointToMirrorPlane(
  x: number, y: number, z: number, p: [number, number, number], n: [number, number, number]
): [number, number, number] {
  const d = (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2];
  return [x - d * n[0], y - d * n[1], z - d * n[2]];
}

export function reflectPointAcrossMirrorPlane(
  x: number, y: number, z: number, p: [number, number, number], n: [number, number, number]
): [number, number, number] {
  const d = (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2];
  return [x - 2 * d * n[0], y - 2 * d * n[1], z - 2 * d * n[2]];
}

export function detectRicherPlaneSide(
  source: EditableMeshData,
  plane: ObjectMirrorPlane
): 1 | -1 {
  const n = normalizeMirrorNormal(plane.normal);
  const p = plane.point;
  const vCount = Math.floor(source.vertices.length / 3);
  let posCount = 0;
  let negCount = 0;
  let posMax = 0;
  let negMax = 0;
  for (let i = 0; i < vCount; i++) {
    const d =
      (source.vertices[i * 3] - p[0]) * n[0] +
      (source.vertices[i * 3 + 1] - p[1]) * n[1] +
      (source.vertices[i * 3 + 2] - p[2]) * n[2];
    if (d > 1e-4) {
      posCount += 1;
      if (d > posMax) posMax = d;
    } else if (d < -1e-4) {
      negCount += 1;
      if (-d > negMax) negMax = -d;
    }
  }
  if (posCount === 0 && negCount > 0) return -1;
  if (negCount === 0) return 1;
  if (negCount > posCount + 1) return -1;
  if (posCount > negCount + 1) return 1;
  if (negMax > posMax + 0.015) return -1;
  return 1;
}

export function applySinglePlaneSymmetry(
  outVertices: number[],
  frontier: Set<number>,
  map: MirrorSymmetryMap,
  clipping = false
): Set<number> {
  const {plane, pairMap, seamMask, sideMask} = map;
  const p = plane.point;
  const n = plane.normal;
  const vCount = Math.floor(outVertices.length / 3);
  const nextFrontier = new Set<number>(frontier);
  if (pairMap.length !== vCount) return nextFrontier;

  const signedDist = (idx: number) =>
    (outVertices[idx * 3] - p[0]) * n[0] +
    (outVertices[idx * 3 + 1] - p[1]) * n[1] +
    (outVertices[idx * 3 + 2] - p[2]) * n[2];

  const sourceCoords = new Map<number, [number, number, number]>();
  for (const idx of frontier) {
    if (idx < 0 || idx >= vCount) continue;
    sourceCoords.set(idx, [outVertices[idx * 3], outVertices[idx * 3 + 1], outVertices[idx * 3 + 2]]);
  }

  for (const [idx, [ox, oy, oz]] of sourceCoords.entries()) {
    const origSide = sideMask ? sideMask[idx] : 0;
    const dNow = (ox - p[0]) * n[0] + (oy - p[1]) * n[1] + (oz - p[2]) * n[2];
    const shouldClipToSeam = seamMask[idx] || (clipping && origSide !== 0 && dNow * origSide <= 0.015);
    if (shouldClipToSeam) {
      const [px, py, pz] = projectPointToMirrorPlane(ox, oy, oz, p, n);
      outVertices[idx * 3] = px;
      outVertices[idx * 3 + 1] = py;
      outVertices[idx * 3 + 2] = pz;
      const mate = pairMap[idx];
      if (mate >= 0 && mate !== idx && mate < vCount) {
        outVertices[mate * 3] = px;
        outVertices[mate * 3 + 1] = py;
        outVertices[mate * 3 + 2] = pz;
        nextFrontier.add(mate);
      }
      continue;
    }

    const mate = pairMap[idx];
    if (mate < 0 || mate === idx || mate >= vCount) continue;
    if (sourceCoords.has(mate)) {
      const dSelf = signedDist(idx);
      const dMate = signedDist(mate);
      if (dSelf < dMate - 1e-5 || (Math.abs(dSelf - dMate) <= 1e-5 && idx > mate)) {
        continue;
      }
    }
    const [rx, ry, rz] = reflectPointAcrossMirrorPlane(ox, oy, oz, p, n);
    outVertices[mate * 3] = rx;
    outVertices[mate * 3 + 1] = ry;
    outVertices[mate * 3 + 2] = rz;
    nextFrontier.add(mate);
  }

  return nextFrontier;
}

export function applyMultiMirrorSymmetryToVertices(
  outVertices: number[],
  editedIndices: number[],
  symmetry: MultiPlaneMirrorSymmetry | MirrorSymmetryMap,
  clipping = false
): void {
  const maps = 'maps' in symmetry ? symmetry.maps : [symmetry];
  if (maps.length === 0) return;

  let frontier = new Set<number>(editedIndices);
  for (const map of maps) {
    frontier = applySinglePlaneSymmetry(outVertices, frontier, map, clipping);
  }
}
