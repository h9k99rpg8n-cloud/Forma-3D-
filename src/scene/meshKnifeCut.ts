import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {computeFaceNormal} from './meshExtrude';
import {makeEdgeKey} from './meshEdgeExtraTools';
import {compactMeshVertices} from './meshVertexMerge';

export interface KnifeCutResult {
  ok: true;
  meshData: EditableMeshData;
  cutsMade: number;
}

export interface KnifeCutError {
  ok: false;
  reason: string;
}

function faceCenter(verts: number[], face: number[]): [number, number, number] {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const vi of face) {
    x += verts[vi * 3] ?? 0;
    y += verts[vi * 3 + 1] ?? 0;
    z += verts[vi * 3 + 2] ?? 0;
  }
  const inv = 1 / Math.max(1, face.length);
  return [x * inv, y * inv, z * inv];
}

function normalizeVec(v: [number, number, number], fallback: [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]);
  return len < 1e-6 ? fallback : [v[0] / len, v[1] / len, v[2] / len];
}

function splitPolygonAtIndices(face: number[], idxA: number, vA: number, idxB: number, vB: number): [number[], number[]] {
  const n = face.length;
  const p1: number[] = [vA];
  for (let k = (idxA + 1) % n; ; k = (k + 1) % n) {
    p1.push(face[k]);
    if (k === idxB) {
      p1.push(vB);
      break;
    }
  }
  const p2: number[] = [vB];
  for (let k = (idxB + 1) % n; ; k = (k + 1) % n) {
    p2.push(face[k]);
    if (k === idxA) {
      p2.push(vA);
      break;
    }
  }
  const dedup = (arr: number[]) => arr.filter((vi, idx) => vi !== arr[(idx + 1) % arr.length]);
  return [dedup(p1), dedup(p2)];
}

function applySinglePlaneSegment(
  mesh: EditableMeshData,
  p0: [number, number, number],
  p1: [number, number, number],
  viewDir: [number, number, number],
  cutThrough: boolean
): number {
  const sx = p1[0] - p0[0];
  const sy = p1[1] - p0[1];
  const sz = p1[2] - p0[2];
  const segLen = Math.hypot(sx, sy, sz);
  if (segLen < 1e-4) return 0;

  const segDir: [number, number, number] = [sx / segLen, sy / segLen, sz / segLen];
  const cx = segDir[1] * viewDir[2] - segDir[2] * viewDir[1];
  const cy = segDir[2] * viewDir[0] - segDir[0] * viewDir[2];
  const cz = segDir[0] * viewDir[1] - segDir[1] * viewDir[0];
  const planeN = normalizeVec([cx, cy, cz], [0, 1, 0]);

  const v = mesh.vertices;
  const vCount = Math.floor(v.length / 3);
  const dists = new Float64Array(vCount);
  for (let i = 0; i < vCount; i++) {
    dists[i] = (v[i * 3] - p0[0]) * planeN[0] + (v[i * 3 + 1] - p0[1]) * planeN[1] + (v[i * 3 + 2] - p0[2]) * planeN[2];
  }

  const midPt: [number, number, number] = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5];
  const edgeSplitVert = new Map<string, number>();

  const getOrCreateSplit = (a: number, b: number, t: number): number => {
    const key = makeEdgeKey(a, b);
    const existing = edgeSplitVert.get(key);
    if (existing !== undefined) return existing;
    const idx = Math.floor(v.length / 3);
    v.push(
      v[a * 3] + (v[b * 3] - v[a * 3]) * t,
      v[a * 3 + 1] + (v[b * 3 + 1] - v[a * 3 + 1]) * t,
      v[a * 3 + 2] + (v[b * 3 + 2] - v[a * 3 + 2]) * t
    );
    edgeSplitVert.set(key, idx);
    return idx;
  };

  const splitTargets = new Map<number, [number[], number[]]>();
  let cutsMade = 0;

  for (let fi = 0; fi < mesh.faces.length; fi++) {
    const face = mesh.faces[fi];
    if (face.length < 3) continue;

    if (!cutThrough) {
      const fn = computeFaceNormal(v, face);
      if (fn[0] * -viewDir[0] + fn[1] * -viewDir[1] + fn[2] * -viewDir[2] <= -0.15) continue;
      const fc = faceCenter(v, face);
      const viewDepth = (fc[0] - midPt[0]) * viewDir[0] + (fc[1] - midPt[1]) * viewDir[1] + (fc[2] - midPt[2]) * viewDir[2];
      if (viewDepth > segLen * 1.4 + 0.6) continue;
    }

    const crossings: Array<{edgeIdx: number; a: number; b: number; t: number; u: number}> = [];
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const da = dists[a];
      const db = dists[b];
      if ((da > 1e-5 && db < -1e-5) || (da < -1e-5 && db > 1e-5)) {
        const t = da / (da - db);
        const ix = v[a * 3] + (v[b * 3] - v[a * 3]) * t;
        const iy = v[a * 3 + 1] + (v[b * 3 + 1] - v[a * 3 + 1]) * t;
        const iz = v[a * 3 + 2] + (v[b * 3 + 2] - v[a * 3 + 2]) * t;
        const u = (ix - p0[0]) * segDir[0] + (iy - p0[1]) * segDir[1] + (iz - p0[2]) * segDir[2];
        crossings.push({edgeIdx: i, a, b, t, u});
      }
    }

    if (crossings.length !== 2) continue;
    if (!cutThrough) {
      const pad = Math.max(0.08, segLen * 0.25);
      const uMin = Math.min(crossings[0].u, crossings[1].u);
      const uMax = Math.max(crossings[0].u, crossings[1].u);
      if (uMax < -pad || uMin > segLen + pad) continue;
    }

    const c0 = crossings[0];
    const c1 = crossings[1];
    const v0 = getOrCreateSplit(c0.a, c0.b, c0.t);
    const v1 = getOrCreateSplit(c1.a, c1.b, c1.t);
    const [pA, pB] = splitPolygonAtIndices(face, c0.edgeIdx, v0, c1.edgeIdx, v1);
    if (pA.length >= 3 && pB.length >= 3) {
      splitTargets.set(fi, [pA, pB]);
      cutsMade += 1;
    }
  }

  if (cutsMade === 0) return 0;

  // Insert split vertices into any neighboring unsplit polygons to avoid T-junction cracks
  const nextFaces: number[][] = [];
  for (let fi = 0; fi < mesh.faces.length; fi++) {
    const rep = splitTargets.get(fi);
    if (rep) {
      nextFaces.push(rep[0], rep[1]);
      continue;
    }
    const face = mesh.faces[fi];
    const out: number[] = [];
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      out.push(a);
      const splitV = edgeSplitVert.get(makeEdgeKey(a, b));
      if (splitV !== undefined && splitV !== a && splitV !== b) out.push(splitV);
    }
    nextFaces.push(out);
  }
  mesh.faces = nextFaces;
  return cutsMade;
}

export function sliceMeshByKnifePoints(
  source: EditableMeshData,
  localPoints: Array<[number, number, number]>,
  cutThrough: boolean,
  localViewDir: [number, number, number] = [0, 0, -1]
): KnifeCutResult | KnifeCutError {
  if (localPoints.length < 2) {
    return {ok: false, reason: 'Marca al menos 2 puntos sobre la pieza para cortar con cuchillo.'};
  }
  const viewDir = normalizeVec(localViewDir, [0, 0, -1]);
  const mesh = cloneEditableMeshData(source);
  let totalCuts = 0;

  for (let i = 0; i < localPoints.length - 1; i++) {
    totalCuts += applySinglePlaneSegment(mesh, localPoints[i], localPoints[i + 1], viewDir, cutThrough);
  }

  if (totalCuts === 0) {
    return {
      ok: false,
      reason: 'La línea del cuchillo no cruzó suficientes aristas. Traza sobre una zona con caras visibles.',
    };
  }

  const compacted = compactMeshVertices(mesh.vertices, mesh.faces, mesh.edgeCreases).meshData;
  return {ok: true, meshData: compacted, cutsMade: totalCuts};
}
