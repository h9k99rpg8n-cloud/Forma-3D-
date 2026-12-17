import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {applyEdgeCrease, bridgeMeshEdges, makeEdgeKey} from './meshEdgeExtraTools';

export {applyEdgeCrease, bridgeMeshEdges, makeEdgeKey};

function buildEdgeFaceMap(faces: number[][]): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (let fi = 0; fi < faces.length; fi++) {
    const f = faces[fi];
    for (let i = 0; i < f.length; i++) {
      const key = makeEdgeKey(f[i], f[(i + 1) % f.length]);
      const list = map.get(key) ?? [];
      list.push(fi);
      map.set(key, list);
    }
  }
  return map;
}

interface RingQuadStep {
  faceIndex: number;
  a: number;
  b: number;
  c: number;
  d: number;
  // Ordered endpoints for the two opposite edges: (a->b) and (d->c)
  e0: [number, number];
  e1: [number, number];
}

function orientQuadForEdge(face: number[], u: number, v: number): RingQuadStep | null {
  if (face.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    const f0 = face[i];
    const f1 = face[(i + 1) % 4];
    if ((f0 === u && f1 === v) || (f0 === v && f1 === u)) {
      const f2 = face[(i + 2) % 4];
      const f3 = face[(i + 3) % 4];
      const forward = f0 === u && f1 === v;
      const a = forward ? f0 : f1;
      const b = forward ? f1 : f0;
      const c = forward ? f2 : f3;
      const d = forward ? f3 : f2;
      return {faceIndex: -1, a, b, c, d, e0: [a, b], e1: [d, c]};
    }
  }
  return null;
}

export function loopCutMeshEdge(
  source: EditableMeshData,
  startEdge: [number, number],
  factor = 0.5
):
  | {
      ok: true;
      meshData: EditableMeshData;
      newEdge: [number, number] | null;
      addedFaces: number;
    }
  | {ok: false; reason: string} {
  const t = Math.max(0.05, Math.min(0.95, factor));
  const edgeFaces = buildEdgeFaceMap(source.faces);
  const startKey = makeEdgeKey(startEdge[0], startEdge[1]);
  const initialFaces = edgeFaces.get(startKey) ?? [];
  if (initialFaces.length === 0) {
    return {ok: false, reason: 'La arista seleccionada no pertenece a ninguna cara.'};
  }

  const visitedFaces = new Set<number>();
  const ringSteps: RingQuadStep[] = [];

  const walkDirection = (initFaceIdx: number, dirEdge: [number, number]) => {
    let currFaceIdx = initFaceIdx;
    let currDir = dirEdge;
    let guard = 0;
    while (guard < 512 && !visitedFaces.has(currFaceIdx)) {
      guard += 1;
      const face = source.faces[currFaceIdx];
      const oriented = orientQuadForEdge(face, currDir[0], currDir[1]);
      if (!oriented) break;
      oriented.faceIndex = currFaceIdx;
      visitedFaces.add(currFaceIdx);
      ringSteps.push(oriented);
      const oppKey = makeEdgeKey(oriented.e1[0], oriented.e1[1]);
      const adj = edgeFaces.get(oppKey) ?? [];
      const nextFace = adj.find((fi) => !visitedFaces.has(fi));
      if (nextFace === undefined) break;
      currFaceIdx = nextFace;
      currDir = oriented.e1;
    }
  };

  for (const fi of initialFaces) {
    if (!visitedFaces.has(fi) && source.faces[fi].length === 4) {
      walkDirection(fi, startEdge);
    }
  }

  if (ringSteps.length === 0) {
    // Allow single-edge midpoint split on adjacent triangles if no quads border this edge
    const mesh = cloneEditableMeshData(source);
    const [a, b] = startEdge;
    const midIdx = Math.floor(mesh.vertices.length / 3);
    mesh.vertices.push(
      mesh.vertices[a * 3] + (mesh.vertices[b * 3] - mesh.vertices[a * 3]) * t,
      mesh.vertices[a * 3 + 1] + (mesh.vertices[b * 3 + 1] - mesh.vertices[a * 3 + 1]) * t,
      mesh.vertices[a * 3 + 2] + (mesh.vertices[b * 3 + 2] - mesh.vertices[a * 3 + 2]) * t
    );
    const nextFaces: number[][] = [];
    for (let fi = 0; fi < mesh.faces.length; fi++) {
      const f = mesh.faces[fi];
      if (!initialFaces.includes(fi)) {
        nextFaces.push(f);
        continue;
      }
      const pos = f.findIndex((vi, idx) => {
        const nxt = f[(idx + 1) % f.length];
        return (vi === a && nxt === b) || (vi === b && nxt === a);
      });
      if (pos >= 0 && f.length === 3) {
        const p0 = f[pos];
        const p1 = f[(pos + 1) % 3];
        const p2 = f[(pos + 2) % 3];
        nextFaces.push([p0, midIdx, p2], [midIdx, p1, p2]);
      } else {
        nextFaces.push(f);
      }
    }
    mesh.faces = nextFaces;
    return {
      ok: true,
      meshData: mesh,
      newEdge: [Math.min(a, midIdx), Math.max(a, midIdx)],
      addedFaces: mesh.faces.length - source.faces.length,
    };
  }

  const mesh = cloneEditableMeshData(source);
  const splitVertByEdge = new Map<string, number>();

  const getSplitVert = (u: number, v: number): number => {
    const key = makeEdgeKey(u, v);
    const existing = splitVertByEdge.get(key);
    if (existing !== undefined) return existing;
    const idx = Math.floor(mesh.vertices.length / 3);
    mesh.vertices.push(
      mesh.vertices[u * 3] + (mesh.vertices[v * 3] - mesh.vertices[u * 3]) * t,
      mesh.vertices[u * 3 + 1] + (mesh.vertices[v * 3 + 1] - mesh.vertices[u * 3 + 1]) * t,
      mesh.vertices[u * 3 + 2] + (mesh.vertices[v * 3 + 2] - mesh.vertices[u * 3 + 2]) * t
    );
    splitVertByEdge.set(key, idx);
    return idx;
  };

  const replacedFaces = new Map<number, number[][]>();
  let firstNewEdge: [number, number] | null = null;

  for (const step of ringSteps) {
    const cutAB = getSplitVert(step.e0[0], step.e0[1]);
    const cutDC = getSplitVert(step.e1[0], step.e1[1]);
    if (!firstNewEdge) {
      firstNewEdge = [Math.min(cutAB, cutDC), Math.max(cutAB, cutDC)];
    }
    // Preserve exact winding of original quad [a, b, c, d] -> [a, cutAB, cutDC, d] & [cutAB, b, c, cutDC]
    const orig = source.faces[step.faceIndex];
    const idxA = orig.indexOf(step.a);
    const idxB = orig.indexOf(step.b);
    const isForwardWinding = (idxA + 1) % 4 === idxB;
    const q1 = isForwardWinding
      ? [step.a, cutAB, cutDC, step.d]
      : [step.d, cutDC, cutAB, step.a];
    const q2 = isForwardWinding
      ? [cutAB, step.b, step.c, cutDC]
      : [cutDC, step.c, step.b, cutAB];
    replacedFaces.set(step.faceIndex, [q1, q2]);
  }

  // Seal any adjacent boundary triangle sharing a split edge to prevent T-junctions
  for (const [key, splitIdx] of splitVertByEdge.entries()) {
    const adj = edgeFaces.get(key) ?? [];
    for (const fi of adj) {
      if (replacedFaces.has(fi)) continue;
      const f = source.faces[fi];
      const [eu, ev] = key.split('_').map(Number);
      const pos = f.findIndex((vi, i) => {
        const nxt = f[(i + 1) % f.length];
        return (vi === eu && nxt === ev) || (vi === ev && nxt === eu);
      });
      if (pos < 0) continue;
      if (f.length === 3) {
        const p0 = f[pos];
        const p1 = f[(pos + 1) % 3];
        const p2 = f[(pos + 2) % 3];
        replacedFaces.set(fi, [[p0, splitIdx, p2], [splitIdx, p1, p2]]);
      } else {
        const out = [...f];
        out.splice(pos + 1, 0, splitIdx);
        replacedFaces.set(fi, [out]);
      }
    }
  }

  const nextFaces: number[][] = [];
  for (let fi = 0; fi < source.faces.length; fi++) {
    const rep = replacedFaces.get(fi);
    if (rep) nextFaces.push(...rep);
    else nextFaces.push([...source.faces[fi]]);
  }
  mesh.faces = nextFaces;

  return {
    ok: true,
    meshData: mesh,
    newEdge: firstNewEdge,
    addedFaces: nextFaces.length - source.faces.length,
  };
}

export function slideMeshEdge(
  source: EditableMeshData,
  edge: [number, number],
  factor: number
): EditableMeshData | null {
  const [a, b] = edge;
  const t = Math.max(-0.9, Math.min(0.9, factor));
  const mesh = cloneEditableMeshData(source);
  const v = mesh.vertices;

  const adjFaces = source.faces.filter((f) => f.includes(a) && f.includes(b));
  if (adjFaces.length === 0) return null;

  const pickRailTarget = (anchor: number, other: number, preferPositive: boolean): number | null => {
    const face = preferPositive ? adjFaces[0] : adjFaces[adjFaces.length > 1 ? 1 : 0];
    if (!face) return null;
    const idx = face.indexOf(anchor);
    if (idx < 0) return null;
    const n = face.length;
    const prev = face[(idx - 1 + n) % n];
    const next = face[(idx + 1) % n];
    const candidate = prev !== other ? prev : next !== other ? next : null;
    if (candidate === null) return null;
    if (!preferPositive && adjFaces.length === 1) {
      return null;
    }
    return candidate;
  };

  const posSide = t >= 0;
  const amt = Math.abs(t);
  const targetA = pickRailTarget(a, b, posSide);
  const targetB = pickRailTarget(b, a, posSide);

  if (targetA !== null && targetB !== null) {
    v[a * 3] += (v[targetA * 3] - v[a * 3]) * amt;
    v[a * 3 + 1] += (v[targetA * 3 + 1] - v[a * 3 + 1]) * amt;
    v[a * 3 + 2] += (v[targetA * 3 + 2] - v[a * 3 + 2]) * amt;
    v[b * 3] += (v[targetB * 3] - v[b * 3]) * amt;
    v[b * 3 + 1] += (v[targetB * 3 + 1] - v[b * 3 + 1]) * amt;
    v[b * 3 + 2] += (v[targetB * 3 + 2] - v[b * 3 + 2]) * amt;
    return mesh;
  }

  // Fallback mirror-extend along first face rail
  const fA = pickRailTarget(a, b, true);
  const fB = pickRailTarget(b, a, true);
  if (fA === null || fB === null) return null;
  const dirSign = t >= 0 ? 1 : -1;
  v[a * 3] += (v[fA * 3] - v[a * 3]) * amt * dirSign;
  v[a * 3 + 1] += (v[fA * 3 + 1] - v[a * 3 + 1]) * amt * dirSign;
  v[a * 3 + 2] += (v[fA * 3 + 2] - v[a * 3 + 2]) * amt * dirSign;
  v[b * 3] += (v[fB * 3] - v[b * 3]) * amt * dirSign;
  v[b * 3 + 1] += (v[fB * 3 + 1] - v[b * 3 + 1]) * amt * dirSign;
  v[b * 3 + 2] += (v[fB * 3 + 2] - v[b * 3 + 2]) * amt * dirSign;
  return mesh;
}
