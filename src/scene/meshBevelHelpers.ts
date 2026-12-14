import {EditableMeshData} from '../types/forma';

export interface BevelEdgeFailure {
  ok: false;
  reason: string;
}

export type Vec3 = [number, number, number];

export function readVec(vertices: number[], idx: number): Vec3 {
  return [vertices[idx * 3] ?? 0, vertices[idx * 3 + 1] ?? 0, vertices[idx * 3 + 2] ?? 0];
}

export function edgeLength(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

export function unitDir(from: Vec3, to: Vec3): Vec3 {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return [0, 0, 0];
  return [dx / len, dy / len, dz / len];
}

export function addScaled(p: Vec3, dir: Vec3, dist: number): Vec3 {
  return [p[0] + dir[0] * dist, p[1] + dir[1] * dist, p[2] + dir[2] * dist];
}

export function quadBezier(p0: Vec3, ctrl: Vec3, p2: Vec3, t: number): Vec3 {
  const u = 1 - t;
  const a = u * u;
  const b = 2 * u * t;
  const c = t * t;
  return [
    a * p0[0] + b * ctrl[0] + c * p2[0],
    a * p0[1] + b * ctrl[1] + c * p2[1],
    a * p0[2] + b * ctrl[2] + c * p2[2],
  ];
}

export function pushVec(vertices: number[], v: Vec3): number {
  const idx = Math.floor(vertices.length / 3);
  vertices.push(v[0], v[1], v[2]);
  return idx;
}

function spliceVertexInFace(face: number[], targetIdx: number, replacement: number[]): number[] {
  const next: number[] = [];
  for (const idx of face) {
    if (idx === targetIdx) next.push(...replacement);
    else next.push(idx);
  }
  return next;
}

export function compactEditableMesh(
  vertices: number[],
  faces: number[][],
  trackedA: number,
  trackedB: number
): {meshData: EditableMeshData; previewEdge: [number, number]} {
  const remap = new Map<number, number>();
  const nextVertices: number[] = [];
  const nextFaces: number[][] = [];
  const mapIdx = (oldIdx: number): number => {
    const existing = remap.get(oldIdx);
    if (existing !== undefined) return existing;
    const nextIdx = Math.floor(nextVertices.length / 3);
    remap.set(oldIdx, nextIdx);
    nextVertices.push(
      vertices[oldIdx * 3] ?? 0,
      vertices[oldIdx * 3 + 1] ?? 0,
      vertices[oldIdx * 3 + 2] ?? 0
    );
    return nextIdx;
  };
  for (const face of faces) {
    const deduped: number[] = [];
    for (const v of face) {
      const mapped = mapIdx(v);
      if (deduped.length === 0 || deduped[deduped.length - 1] !== mapped) {
        deduped.push(mapped);
      }
    }
    if (deduped.length > 1 && deduped[0] === deduped[deduped.length - 1]) {
      deduped.pop();
    }
    if (deduped.length >= 3) nextFaces.push(deduped);
  }
  const na = remap.get(trackedA) ?? 0;
  const nb = remap.get(trackedB) ?? 0;
  return {
    meshData: {vertices: nextVertices, faces: nextFaces},
    previewEdge: [Math.min(na, nb), Math.max(na, nb)],
  };
}

export interface AnalyzedEdge {
  u: number;
  v: number;
  f1Idx: number;
  f2Idx: number;
  p1: number;
  q1: number;
  p2: number;
  q2: number;
  maxAmount: number;
}

export function analyzeEdgeForBevel(
  source: EditableMeshData,
  edge: [number, number]
): {ok: true; info: AnalyzedEdge} | BevelEdgeFailure {
  const u = edge[0];
  const v = edge[1];
  let f1Idx = -1;
  let f2Idx = -1;
  let sharedCount = 0;
  let posU1 = -1;
  let posV1 = -1;
  let posV2 = -1;
  let posU2 = -1;

  for (let fi = 0; fi < source.faces.length; fi++) {
    const face = source.faces[fi];
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if (a === u && b === v) {
        sharedCount += 1;
        if (f1Idx === -1) { f1Idx = fi; posU1 = i; posV1 = (i + 1) % face.length; }
      } else if (a === v && b === u) {
        sharedCount += 1;
        if (f2Idx === -1) { f2Idx = fi; posV2 = i; posU2 = (i + 1) % face.length; }
      }
    }
  }

  if (f1Idx === -1 || f2Idx === -1) {
    return {ok: false, reason: 'Esta arista es un borde abierto y no se puede biselar.'};
  }
  if (sharedCount > 2) {
    return {ok: false, reason: 'No se puede biselar una arista compartida por más de 2 caras.'};
  }

  const f1 = source.faces[f1Idx];
  const f2 = source.faces[f2Idx];
  const p1 = f1[(posU1 - 1 + f1.length) % f1.length];
  const q1 = f1[(posV1 + 1) % f1.length];
  const q2 = f2[(posV2 - 1 + f2.length) % f2.length];
  const p2 = f2[(posU2 + 1) % f2.length];

  const pu = readVec(source.vertices, u);
  const pv = readVec(source.vertices, v);
  let minAdjLen = Math.min(
    edgeLength(pu, readVec(source.vertices, p1)),
    edgeLength(pu, readVec(source.vertices, p2)),
    edgeLength(pv, readVec(source.vertices, q1)),
    edgeLength(pv, readVec(source.vertices, q2))
  );
  for (const face of source.faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if ((a === u && b !== v) || (b === u && a !== v)) {
        const other = a === u ? b : a;
        minAdjLen = Math.min(minAdjLen, edgeLength(pu, readVec(source.vertices, other)));
      }
      if ((a === v && b !== u) || (b === v && a !== u)) {
        const other = a === v ? b : a;
        minAdjLen = Math.min(minAdjLen, edgeLength(pv, readVec(source.vertices, other)));
      }
    }
  }

  if (minAdjLen < 1e-4 || edgeLength(pu, pv) < 1e-4) {
    return {ok: false, reason: 'La arista es demasiado pequeña para biselar.'};
  }
  const maxAmount = Math.max(0.02, Math.round(minAdjLen * 0.44 * 100) / 100);
  return {ok: true, info: {u, v, f1Idx, f2Idx, p1, q1, p2, q2, maxAmount}};
}

export function replaceCapVertex(
  faces: number[][],
  capIndices: number[],
  targetIdx: number,
  seqIds: number[],
  firstNeighbor: number,
  secondNeighbor: number,
  centerIdx: number
): boolean {
  if (capIndices.length === 1 && firstNeighbor !== secondNeighbor) {
    const face = faces[capIndices[0]];
    const pos = face.indexOf(targetIdx);
    const prev = face[(pos - 1 + face.length) % face.length];
    const next = face[(pos + 1) % face.length];
    if (prev === firstNeighbor && next === secondNeighbor) {
      faces[capIndices[0]] = spliceVertexInFace(face, targetIdx, seqIds);
      return false;
    }
    if (prev === secondNeighbor && next === firstNeighbor) {
      faces[capIndices[0]] = spliceVertexInFace(face, targetIdx, [...seqIds].reverse());
      return false;
    }
  }

  const firstId = seqIds[0];
  const lastId = seqIds[seqIds.length - 1];
  for (const fi of capIndices) {
    const face = faces[fi];
    const pos = face.indexOf(targetIdx);
    if (pos === -1) continue;
    const prev = face[(pos - 1 + face.length) % face.length];
    const next = face[(pos + 1) % face.length];
    let replacement: number[] = [centerIdx];
    if (prev === firstNeighbor && next === secondNeighbor) {
      replacement = [firstId, centerIdx, lastId];
    } else if (prev === secondNeighbor && next === firstNeighbor) {
      replacement = [lastId, centerIdx, firstId];
    } else if (prev === firstNeighbor) {
      replacement = [firstId, centerIdx];
    } else if (next === firstNeighbor) {
      replacement = [centerIdx, firstId];
    } else if (prev === secondNeighbor) {
      replacement = [lastId, centerIdx];
    } else if (next === secondNeighbor) {
      replacement = [centerIdx, lastId];
    }
    faces[fi] = spliceVertexInFace(face, targetIdx, replacement);
  }
  return true;
}
