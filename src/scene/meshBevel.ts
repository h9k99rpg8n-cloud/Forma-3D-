import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {
  addScaled,
  analyzeEdgeForBevel,
  BevelEdgeFailure,
  compactEditableMesh,
  pushVec,
  quadBezier,
  readVec,
  replaceCapVertex,
  unitDir,
  Vec3,
} from './meshBevelHelpers';

export type {BevelEdgeFailure} from './meshBevelHelpers';

export interface BevelEdgeResult {
  ok: true;
  meshData: EditableMeshData;
  previewEdge: [number, number];
  amount: number;
  maxAmount: number;
}

export function computeEdgeBevelBounds(
  source: EditableMeshData,
  edge: [number, number]
): {ok: true; maxAmount: number} | BevelEdgeFailure {
  const analyzed = analyzeEdgeForBevel(source, edge);
  if (!analyzed.ok) return analyzed;
  return {ok: true, maxAmount: analyzed.info.maxAmount};
}

export function bevelMeshEdge(
  source: EditableMeshData,
  edge: [number, number],
  amount: number,
  segments = 3
): BevelEdgeResult | BevelEdgeFailure {
  const analyzed = analyzeEdgeForBevel(source, edge);
  if (!analyzed.ok) return analyzed;
  const {u, v, f1Idx, f2Idx, p1, q1, p2, q2, maxAmount} = analyzed.info;

  const clampedAmount = Math.max(0, Math.min(maxAmount, Math.round(amount * 1000) / 1000));
  if (clampedAmount <= 1e-4) {
    return {
      ok: true,
      meshData: cloneEditableMeshData(source),
      previewEdge: [Math.min(u, v), Math.max(u, v)],
      amount: 0,
      maxAmount,
    };
  }

  const seg = Math.max(1, Math.min(4, Math.round(segments)));
  const data = cloneEditableMeshData(source);
  const pu = readVec(data.vertices, u);
  const pv = readVec(data.vertices, v);
  const a0 = addScaled(pu, unitDir(pu, readVec(data.vertices, p1)), clampedAmount);
  const aS = addScaled(pu, unitDir(pu, readVec(data.vertices, p2)), clampedAmount);
  const b0 = addScaled(pv, unitDir(pv, readVec(data.vertices, q1)), clampedAmount);
  const bS = addScaled(pv, unitDir(pv, readVec(data.vertices, q2)), clampedAmount);

  const aIds: number[] = [];
  const bIds: number[] = [];
  let sumA: Vec3 = [0, 0, 0];
  let sumB: Vec3 = [0, 0, 0];
  for (let k = 0; k <= seg; k++) {
    const t = k / seg;
    const va = quadBezier(a0, pu, aS, t);
    const vb = quadBezier(b0, pv, bS, t);
    aIds.push(pushVec(data.vertices, va));
    bIds.push(pushVec(data.vertices, vb));
    sumA = [sumA[0] + va[0], sumA[1] + va[1], sumA[2] + va[2]];
    sumB = [sumB[0] + vb[0], sumB[1] + vb[1], sumB[2] + vb[2]];
  }

  data.faces[f1Idx] = data.faces[f1Idx].map((idx) => (idx === u ? aIds[0] : idx === v ? bIds[0] : idx));
  data.faces[f2Idx] = data.faces[f2Idx].map((idx) => (idx === u ? aIds[seg] : idx === v ? bIds[seg] : idx));

  const uCapIndices: number[] = [];
  const vCapIndices: number[] = [];
  for (let fi = 0; fi < data.faces.length; fi++) {
    if (fi === f1Idx || fi === f2Idx) continue;
    if (data.faces[fi].includes(u)) uCapIndices.push(fi);
    if (data.faces[fi].includes(v)) vCapIndices.push(fi);
  }

  const aCenterIdx = pushVec(data.vertices, [sumA[0] / (seg + 1), sumA[1] / (seg + 1), sumA[2] / (seg + 1)]);
  const bCenterIdx = pushVec(data.vertices, [sumB[0] / (seg + 1), sumB[1] / (seg + 1), sumB[2] / (seg + 1)]);
  const needUFan = replaceCapVertex(data.faces, uCapIndices, u, aIds, p1, p2, aCenterIdx);
  const needVFan = replaceCapVertex(data.faces, vCapIndices, v, bIds, q1, q2, bCenterIdx);

  for (let k = 0; k < seg; k++) {
    data.faces.push([bIds[k], aIds[k], aIds[k + 1], bIds[k + 1]]);
    if (needUFan) data.faces.push([aIds[k + 1], aIds[k], aCenterIdx]);
    if (needVFan) data.faces.push([bIds[k], bIds[k + 1], bCenterIdx]);
  }

  const mid = Math.floor(seg / 2);
  const compacted = compactEditableMesh(data.vertices, data.faces, aIds[mid], bIds[mid]);
  return {
    ok: true,
    meshData: compacted.meshData,
    previewEdge: compacted.previewEdge,
    amount: clampedAmount,
    maxAmount,
  };
}
