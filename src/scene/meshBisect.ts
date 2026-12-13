import {EditableMeshData} from '../types/forma';
import {
  BisectSideBuilder,
  buildPlaneBasis,
  extractClosedPlaneLoops,
  orientAndEmitCap,
} from './meshBisectCap';
import {compactMeshVertices} from './meshVertexMerge';

export type BisectMeshResult =
  | {didSplit: true; positiveMesh: EditableMeshData; negativeMesh: EditableMeshData}
  | {didSplit: false; reason: string};

const PLANE_EPS = 1e-5;

function createSideBuilder(): BisectSideBuilder {
  return {
    vertices: [],
    faces: [],
    origToOut: new Map(),
    edgeCutMap: new Map(),
    onPlaneVerts: new Set(),
  };
}

function getOrAddOrigVert(
  side: BisectSideBuilder,
  srcVerts: number[],
  origIdx: number,
  onPlane: boolean
): number {
  const found = side.origToOut.get(origIdx);
  if (found !== undefined) {
    if (onPlane) side.onPlaneVerts.add(found);
    return found;
  }
  const idx = Math.floor(side.vertices.length / 3);
  side.vertices.push(srcVerts[origIdx * 3], srcVerts[origIdx * 3 + 1], srcVerts[origIdx * 3 + 2]);
  side.origToOut.set(origIdx, idx);
  if (onPlane) side.onPlaneVerts.add(idx);
  return idx;
}

function getOrAddCutVert(
  side: BisectSideBuilder,
  edgeKey: string,
  px: number,
  py: number,
  pz: number
): number {
  const found = side.edgeCutMap.get(edgeKey);
  if (found !== undefined) {
    side.onPlaneVerts.add(found);
    return found;
  }
  const idx = Math.floor(side.vertices.length / 3);
  side.vertices.push(px, py, pz);
  side.edgeCutMap.set(edgeKey, idx);
  side.onPlaneVerts.add(idx);
  return idx;
}

function dedupConsecutive(arr: number[]): number[] {
  const out: number[] = [];
  for (const v of arr) {
    if (out.length === 0 || out[out.length - 1] !== v) out.push(v);
  }
  if (out.length > 1 && out[0] === out[out.length - 1]) out.pop();
  return out;
}

export function bisectEditableMesh(
  source: EditableMeshData,
  planePoint: [number, number, number],
  planeNormalRaw: [number, number, number]
): BisectMeshResult {
  const nLen = Math.hypot(planeNormalRaw[0], planeNormalRaw[1], planeNormalRaw[2]);
  const n: [number, number, number] =
    nLen > 1e-6
      ? [planeNormalRaw[0] / nLen, planeNormalRaw[1] / nLen, planeNormalRaw[2] / nLen]
      : [0, 1, 0];

  const vCount = Math.floor(source.vertices.length / 3);
  const dists = new Float64Array(vCount);
  const sides = new Int8Array(vCount);
  let hasPos = false;
  let hasNeg = false;

  for (let i = 0; i < vCount; i++) {
    const d =
      (source.vertices[i * 3] - planePoint[0]) * n[0] +
      (source.vertices[i * 3 + 1] - planePoint[1]) * n[1] +
      (source.vertices[i * 3 + 2] - planePoint[2]) * n[2];
    dists[i] = d;
    if (d > PLANE_EPS) {
      sides[i] = 1;
      hasPos = true;
    } else if (d < -PLANE_EPS) {
      sides[i] = -1;
      hasNeg = true;
    } else {
      sides[i] = 0;
    }
  }

  if (!hasPos || !hasNeg) {
    return {
      didSplit: false,
      reason: 'El plano no cruza la pieza. Muévelo o rótalo para atravesarla.',
    };
  }

  const posSide = createSideBuilder();
  const negSide = createSideBuilder();

  for (const face of source.faces) {
    const posFace: number[] = [];
    const negFace: number[] = [];
    for (let i = 0; i < face.length; i++) {
      const curr = face[i];
      const next = face[(i + 1) % face.length];
      const sCurr = sides[curr];
      const sNext = sides[next];
      if (sCurr >= 0) posFace.push(getOrAddOrigVert(posSide, source.vertices, curr, sCurr === 0));
      if (sCurr <= 0) negFace.push(getOrAddOrigVert(negSide, source.vertices, curr, sCurr === 0));
      if ((sCurr > 0 && sNext < 0) || (sCurr < 0 && sNext > 0)) {
        const dA = dists[curr];
        const dB = dists[next];
        const t = dA / (dA - dB);
        const px = source.vertices[curr * 3] + (source.vertices[next * 3] - source.vertices[curr * 3]) * t;
        const py = source.vertices[curr * 3 + 1] + (source.vertices[next * 3 + 1] - source.vertices[curr * 3 + 1]) * t;
        const pz = source.vertices[curr * 3 + 2] + (source.vertices[next * 3 + 2] - source.vertices[curr * 3 + 2]) * t;
        const edgeKey = curr < next ? `${curr}_${next}` : `${next}_${curr}`;
        posFace.push(getOrAddCutVert(posSide, edgeKey, px, py, pz));
        negFace.push(getOrAddCutVert(negSide, edgeKey, px, py, pz));
      }
    }
    const cleanPos = dedupConsecutive(posFace);
    const cleanNeg = dedupConsecutive(negFace);
    if (cleanPos.length >= 3) posSide.faces.push(cleanPos);
    if (cleanNeg.length >= 3) negSide.faces.push(cleanNeg);
  }

  const basis = buildPlaneBasis(n);
  const negNormal: [number, number, number] = [-n[0], -n[1], -n[2]];
  for (const loop of extractClosedPlaneLoops(posSide)) {
    orientAndEmitCap(posSide, loop, negNormal, basis);
  }
  for (const loop of extractClosedPlaneLoops(negSide)) {
    orientAndEmitCap(negSide, loop, n, basis);
  }

  const posOut = compactMeshVertices(posSide.vertices, posSide.faces).meshData;
  const negOut = compactMeshVertices(negSide.vertices, negSide.faces).meshData;
  if (posOut.faces.length === 0 || negOut.faces.length === 0) {
    return {
      didSplit: false,
      reason: 'El corte es demasiado pequeño para dividir la pieza en dos partes.',
    };
  }
  return {didSplit: true, positiveMesh: posOut, negativeMesh: negOut};
}
