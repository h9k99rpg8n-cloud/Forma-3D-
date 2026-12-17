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

export function sliceMeshByPlaneInPlace(
  source: EditableMeshData,
  planePoint: [number, number, number],
  planeNormalRaw: [number, number, number]
): {ok: true; meshData: EditableMeshData; cutsMade: number} | {ok: false; reason: string} {
  const nLen = Math.hypot(planeNormalRaw[0], planeNormalRaw[1], planeNormalRaw[2]);
  const n: [number, number, number] =
    nLen > 1e-6 ? [planeNormalRaw[0] / nLen, planeNormalRaw[1] / nLen, planeNormalRaw[2] / nLen] : [0, 1, 0];
  const v = [...source.vertices];
  const vCount = Math.floor(v.length / 3);
  const dists = new Float64Array(vCount);
  for (let i = 0; i < vCount; i++) {
    dists[i] = (v[i * 3] - planePoint[0]) * n[0] + (v[i * 3 + 1] - planePoint[1]) * n[1] + (v[i * 3 + 2] - planePoint[2]) * n[2];
  }
  const edgeMap = new Map<string, number>();
  const getSplit = (a: number, b: number, t: number): number => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    const existing = edgeMap.get(key);
    if (existing !== undefined) return existing;
    const idx = Math.floor(v.length / 3);
    v.push(
      v[a * 3] + (v[b * 3] - v[a * 3]) * t,
      v[a * 3 + 1] + (v[b * 3 + 1] - v[a * 3 + 1]) * t,
      v[a * 3 + 2] + (v[b * 3 + 2] - v[a * 3 + 2]) * t
    );
    edgeMap.set(key, idx);
    return idx;
  };
  const nextFaces: number[][] = [];
  let cutsMade = 0;
  for (const face of source.faces) {
    const pos: number[] = [];
    const neg: number[] = [];
    let faceCrosses = 0;
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const da = dists[a];
      const db = dists[b];
      if (da >= -PLANE_EPS) pos.push(a);
      if (da <= PLANE_EPS) neg.push(a);
      if ((da > PLANE_EPS && db < -PLANE_EPS) || (da < -PLANE_EPS && db > PLANE_EPS)) {
        const sv = getSplit(a, b, da / (da - db));
        pos.push(sv);
        neg.push(sv);
        faceCrosses += 1;
      }
    }
    const cPos = dedupConsecutive(pos);
    const cNeg = dedupConsecutive(neg);
    if (faceCrosses >= 2 && cPos.length >= 3 && cNeg.length >= 3) {
      nextFaces.push(cPos, cNeg);
      cutsMade += 1;
    } else {
      nextFaces.push([...face]);
    }
  }
  if (cutsMade === 0) {
    return {ok: false, reason: 'El plano no cruza la pieza. Muévelo o rótalo para marcar el corte.'};
  }
  return {
    ok: true,
    meshData: compactMeshVertices(v, nextFaces, source.edgeCreases).meshData,
    cutsMade,
  };
}

