import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {computeFaceNormal} from './meshExtrude';

export function makeEdgeKey(a: number, b: number): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export function bridgeMeshEdges(
  source: EditableMeshData,
  edgeA: [number, number],
  edgeB: [number, number]
): {ok: true; meshData: EditableMeshData} | {ok: false; reason: string} {
  const kA = makeEdgeKey(edgeA[0], edgeA[1]);
  const kB = makeEdgeKey(edgeB[0], edgeB[1]);
  if (kA === kB) {
    return {ok: false, reason: 'Elige una segunda arista distinta para conectar.'};
  }

  const mesh = cloneEditableMeshData(source);
  const v = mesh.vertices;
  const [a0, a1] = edgeA;
  const [b0, b1] = edgeB;

  const dSame =
    Math.hypot(v[a0 * 3] - v[b0 * 3], v[a0 * 3 + 1] - v[b0 * 3 + 1], v[a0 * 3 + 2] - v[b0 * 3 + 2]) +
    Math.hypot(v[a1 * 3] - v[b1 * 3], v[a1 * 3 + 1] - v[b1 * 3 + 1], v[a1 * 3 + 2] - v[b1 * 3 + 2]);
  const dFlip =
    Math.hypot(v[a0 * 3] - v[b1 * 3], v[a0 * 3 + 1] - v[b1 * 3 + 1], v[a0 * 3 + 2] - v[b1 * 3 + 2]) +
    Math.hypot(v[a1 * 3] - v[b0 * 3], v[a1 * 3 + 1] - v[b0 * 3 + 1], v[a1 * 3 + 2] - v[b0 * 3 + 2]);

  const rawQuad = dSame <= dFlip ? [a0, a1, b1, b0] : [a0, a1, b0, b1];
  const dedup = rawQuad.filter((vi, idx) => vi !== rawQuad[(idx + 1) % rawQuad.length]);
  if (dedup.length < 3 || new Set(dedup).size < 3) {
    return {ok: false, reason: 'Las dos aristas no forman una cara válida.'};
  }

  let mx = 0;
  let my = 0;
  let mz = 0;
  const vCount = Math.floor(v.length / 3);
  for (let i = 0; i < vCount; i++) {
    mx += v[i * 3];
    my += v[i * 3 + 1];
    mz += v[i * 3 + 2];
  }
  mx /= Math.max(1, vCount);
  my /= Math.max(1, vCount);
  mz /= Math.max(1, vCount);

  let fx = 0;
  let fy = 0;
  let fz = 0;
  for (const vi of dedup) {
    fx += v[vi * 3];
    fy += v[vi * 3 + 1];
    fz += v[vi * 3 + 2];
  }
  fx /= dedup.length;
  fy /= dedup.length;
  fz /= dedup.length;

  const fn = computeFaceNormal(v, dedup);
  const dot = (fx - mx) * fn[0] + (fy - my) * fn[1] + (fz - mz) * fn[2];
  mesh.faces.push(dot >= 0 ? dedup : [...dedup].reverse());

  return {ok: true, meshData: mesh};
}

export function applyEdgeCrease(
  source: EditableMeshData,
  edge: [number, number],
  creaseWeight: number
): EditableMeshData {
  const mesh = cloneEditableMeshData(source);
  const key = makeEdgeKey(edge[0], edge[1]);
  const w = Math.max(0, Math.min(1, Math.round(creaseWeight * 100) / 100));
  const nextCreases = {...(mesh.edgeCreases ?? {})};
  if (w <= 0.01) {
    delete nextCreases[key];
  } else {
    nextCreases[key] = w;
  }
  mesh.edgeCreases = Object.keys(nextCreases).length > 0 ? nextCreases : undefined;
  return mesh;
}
