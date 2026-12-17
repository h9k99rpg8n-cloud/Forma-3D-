import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {computeFaceNormal} from './meshExtrude';
import {compactMeshVertices} from './meshVertexMerge';

export interface InsetFaceResult {
  meshData: EditableMeshData;
  insetFaceIndex: number;
  vertexIndices: number[];
  centroid: [number, number, number];
}

export function insetMeshFace(
  source: EditableMeshData,
  faceIndex: number,
  thickness = 0.25,
  depth = 0
): InsetFaceResult | null {
  const face = source.faces[faceIndex];
  if (!face || face.length < 3) return null;

  const t = Math.max(0.04, Math.min(0.88, thickness));
  const mesh = cloneEditableMeshData(source);
  const v = mesh.vertices;

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const vi of face) {
    cx += v[vi * 3];
    cy += v[vi * 3 + 1];
    cz += v[vi * 3 + 2];
  }
  const inv = 1 / face.length;
  cx *= inv;
  cy *= inv;
  cz *= inv;

  const n = computeFaceNormal(v, face);
  const innerIndices: number[] = [];
  for (const vi of face) {
    const ox = v[vi * 3];
    const oy = v[vi * 3 + 1];
    const oz = v[vi * 3 + 2];
    const nextIdx = Math.floor(v.length / 3);
    v.push(
      ox + (cx - ox) * t + n[0] * depth,
      oy + (cy - oy) * t + n[1] * depth,
      oz + (cz - oz) * t + n[2] * depth
    );
    innerIndices.push(nextIdx);
  }

  mesh.faces[faceIndex] = innerIndices;
  for (let i = 0; i < face.length; i++) {
    const next = (i + 1) % face.length;
    mesh.faces.push([face[i], face[next], innerIndices[next], innerIndices[i]]);
  }

  return {
    meshData: mesh,
    insetFaceIndex: faceIndex,
    vertexIndices: [...innerIndices],
    centroid: [cx + n[0] * depth, cy + n[1] * depth, cz + n[2] * depth],
  };
}

function faceCentroid(vertices: number[], face: number[]): [number, number, number] {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const vi of face) {
    sx += vertices[vi * 3] ?? 0;
    sy += vertices[vi * 3 + 1] ?? 0;
    sz += vertices[vi * 3 + 2] ?? 0;
  }
  const inv = 1 / Math.max(1, face.length);
  return [sx * inv, sy * inv, sz * inv];
}

export function findOppositeBridgeFace(
  source: EditableMeshData,
  faceIndex: number
): number | null {
  const fA = source.faces[faceIndex];
  if (!fA || fA.length < 3) return null;
  const cA = faceCentroid(source.vertices, fA);
  const nA = computeFaceNormal(source.vertices, fA);
  const setA = new Set(fA);

  let bestIdx: number | null = null;
  let bestScore = -Infinity;

  for (let fi = 0; fi < source.faces.length; fi++) {
    if (fi === faceIndex) continue;
    const fB = source.faces[fi];
    if (!fB || fB.length < 3) continue;
    if (fB.some((vi) => setA.has(vi))) continue;
    const cB = faceCentroid(source.vertices, fB);
    const nB = computeFaceNormal(source.vertices, fB);
    const dx = cB[0] - cA[0];
    const dy = cB[1] - cA[1];
    const dz = cB[2] - cA[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1e-4) continue;
    const dirDot = (dx * nA[0] + dy * nA[1] + dz * nA[2]) / dist;
    const oppDot = -(nA[0] * nB[0] + nA[1] * nB[1] + nA[2] * nB[2]);
    const score = oppDot * 2 - dirDot - dist * 0.15;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = fi;
    }
  }
  return bestIdx;
}

export function bridgeMeshFaces(
  source: EditableMeshData,
  faceIdxA: number,
  faceIdxB: number
): {ok: true; meshData: EditableMeshData; addedFaces: number} | {ok: false; reason: string} {
  if (faceIdxA === faceIdxB) {
    return {ok: false, reason: 'Elige una segunda cara distinta para hacer puente.'};
  }
  const fA = source.faces[faceIdxA];
  const fB = source.faces[faceIdxB];
  if (!fA || !fB || fA.length < 3 || fB.length < 3) {
    return {ok: false, reason: 'Las caras seleccionadas no son válidas.'};
  }

  const mesh = cloneEditableMeshData(source);
  const v = mesh.vertices;
  const ringA = [...fA];
  const ringBBase = [...fB].reverse();

  let bestOrder = ringBBase;
  let bestCost = Infinity;
  const sampleCount = Math.min(ringA.length, ringBBase.length);

  for (const candidateBase of [ringBBase, [...fB]]) {
    for (let shift = 0; shift < candidateBase.length; shift++) {
      let cost = 0;
      for (let i = 0; i < sampleCount; i++) {
        const va = ringA[Math.floor((i / sampleCount) * ringA.length)];
        const vb = candidateBase[(shift + Math.floor((i / sampleCount) * candidateBase.length)) % candidateBase.length];
        const dx = v[va * 3] - v[vb * 3];
        const dy = v[va * 3 + 1] - v[vb * 3 + 1];
        const dz = v[va * 3 + 2] - v[vb * 3 + 2];
        cost += dx * dx + dy * dy + dz * dz;
      }
      if (cost < bestCost) {
        bestCost = cost;
        bestOrder = candidateBase.map((_, idx) => candidateBase[(shift + idx) % candidateBase.length]);
      }
    }
  }

  const hiIdx = Math.max(faceIdxA, faceIdxB);
  const loIdx = Math.min(faceIdxA, faceIdxB);
  mesh.faces.splice(hiIdx, 1);
  mesh.faces.splice(loIdx, 1);

  const cMid = [
    (faceCentroid(v, ringA)[0] + faceCentroid(v, bestOrder)[0]) * 0.5,
    (faceCentroid(v, ringA)[1] + faceCentroid(v, bestOrder)[1]) * 0.5,
    (faceCentroid(v, ringA)[2] + faceCentroid(v, bestOrder)[2]) * 0.5,
  ];

  const emitOriented = (verts: number[]) => {
    const unique = verts.filter((vi, idx) => vi !== verts[(idx + 1) % verts.length]);
    if (unique.length < 3 || new Set(unique).size < 3) return 0;
    const fc = faceCentroid(v, unique);
    const fn = computeFaceNormal(v, unique);
    const outDot =
      (fc[0] - cMid[0]) * fn[0] +
      (fc[1] - cMid[1]) * fn[1] +
      (fc[2] - cMid[2]) * fn[2];
    mesh.faces.push(outDot >= 0 ? unique : [...unique].reverse());
    return 1;
  };

  let addedFaces = 0;
  const steps = Math.max(ringA.length, bestOrder.length);
  for (let i = 0; i < steps; i++) {
    const a0 = ringA[Math.floor((i * ringA.length) / steps) % ringA.length];
    const a1 = ringA[Math.floor(((i + 1) * ringA.length) / steps) % ringA.length];
    const b0 = bestOrder[Math.floor((i * bestOrder.length) / steps) % bestOrder.length];
    const b1 = bestOrder[Math.floor(((i + 1) * bestOrder.length) / steps) % bestOrder.length];
    addedFaces += emitOriented([a0, a1, b1, b0]);
  }

  if (addedFaces === 0) {
    return {ok: false, reason: 'No se pudieron conectar las dos caras.'};
  }
  return {ok: true, meshData: compactMeshVertices(mesh.vertices, mesh.faces, mesh.edgeCreases).meshData, addedFaces};
}

export function fillMeshHoles(
  source: EditableMeshData
): {ok: true; meshData: EditableMeshData; filledCount: number} | {ok: false; reason: string} {
  const directed = new Set<string>();
  const allHalfEdges: Array<[number, number]> = [];
  for (const face of source.faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      directed.add(`${a}->${b}`);
      allHalfEdges.push([a, b]);
    }
  }

  // Open boundary edge a->b means reverse b->a is missing (the hole border walks b->a)
  const holeNext = new Map<number, number[]>();
  for (const [a, b] of allHalfEdges) {
    if (directed.has(`${b}->${a}`)) continue;
    const list = holeNext.get(b) ?? [];
    list.push(a);
    holeNext.set(b, list);
  }
  if (holeNext.size === 0) {
    return {ok: false, reason: 'La malla ya está cerrada; no tiene huecos abiertos.'};
  }

  const mesh = cloneEditableMeshData(source);
  const used = new Set<string>();
  let filledCount = 0;

  for (const [start, nexts] of holeNext.entries()) {
    for (const firstNext of nexts) {
      const firstKey = `${start}->${firstNext}`;
      if (used.has(firstKey)) continue;
      const loop = [start];
      used.add(firstKey);
      let curr = firstNext;
      let closed = false;
      let guard = 0;
      while (guard < 512) {
        guard += 1;
        if (curr === start) {
          closed = true;
          break;
        }
        loop.push(curr);
        const candidates = holeNext.get(curr) ?? [];
        const pick = candidates.find((n) => !used.has(`${curr}->${n}`));
        if (pick === undefined) break;
        used.add(`${curr}->${pick}`);
        curr = pick;
      }
      if (closed && loop.length >= 3 && new Set(loop).size >= 3) {
        mesh.faces.push(loop);
        filledCount += 1;
      }
    }
  }

  if (filledCount === 0) {
    return {ok: false, reason: 'No se encontraron bordes cerrados para rellenar.'};
  }
  return {ok: true, meshData: mesh, filledCount};
}
