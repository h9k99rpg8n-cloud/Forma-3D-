import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {subdivideEditableMeshCatmullClark} from './meshCatmullClark';

export const MAX_SUBDIV_VERTICES = 6000;
export const MAX_SUBDIV_FACES = 6000;

export type SubdivideMode = 'simple' | 'rounded';
export type SubdivideLevel = 1 | 2 | 3;

export type SubdivideResult =
  | {
      ok: true;
      meshData: EditableMeshData;
      addedVertices: number;
      addedFaces: number;
    }
  | {
      ok: false;
      reason: string;
    };

function simpleSinglePass(source: EditableMeshData): SubdivideResult {
  const input = cloneEditableMeshData(source);
  const baseVCount = Math.floor(input.vertices.length / 3);
  if (baseVCount < 3 || input.faces.length === 0) {
    return {ok: false, reason: 'La geometría no tiene caras válidas para subdividir.'};
  }

  let projectedFaces = 0;
  let nonTriCount = 0;
  const edgeKeys = new Set<string>();

  for (const face of input.faces) {
    if (face.length < 3) continue;
    projectedFaces += face.length === 3 ? 4 : face.length;
    if (face.length >= 4) nonTriCount += 1;
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if (a === b) continue;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      edgeKeys.add(`${lo}_${hi}`);
    }
  }

  const projectedVertices = baseVCount + edgeKeys.size + nonTriCount;
  if (projectedVertices > MAX_SUBDIV_VERTICES || projectedFaces > MAX_SUBDIV_FACES) {
    return {
      ok: false,
      reason: 'Límite de subdivisión alcanzado para mantener fluidez en iPhone.',
    };
  }

  const nextVertices = [...input.vertices];
  const edgeMidpoints = new Map<string, number>();

  const getEdgeMidpoint = (a: number, b: number): number => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const key = `${lo}_${hi}`;
    const existing = edgeMidpoints.get(key);
    if (existing !== undefined) return existing;

    const mx = (nextVertices[a * 3] + nextVertices[b * 3]) * 0.5;
    const my = (nextVertices[a * 3 + 1] + nextVertices[b * 3 + 1]) * 0.5;
    const mz = (nextVertices[a * 3 + 2] + nextVertices[b * 3 + 2]) * 0.5;
    const idx = Math.floor(nextVertices.length / 3);
    nextVertices.push(mx, my, mz);
    edgeMidpoints.set(key, idx);
    return idx;
  };

  const nextFaces: number[][] = [];

  for (const face of input.faces) {
    const n = face.length;
    if (n < 3) continue;

    if (n === 3) {
      const [a, b, c] = face;
      const mab = getEdgeMidpoint(a, b);
      const mbc = getEdgeMidpoint(b, c);
      const mca = getEdgeMidpoint(c, a);
      nextFaces.push([a, mab, mca], [mab, b, mbc], [mca, mbc, c], [mab, mbc, mca]);
      continue;
    }

    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const vi of face) {
      cx += nextVertices[vi * 3];
      cy += nextVertices[vi * 3 + 1];
      cz += nextVertices[vi * 3 + 2];
    }
    const centerIdx = Math.floor(nextVertices.length / 3);
    nextVertices.push(cx / n, cy / n, cz / n);

    const mids: number[] = [];
    for (let i = 0; i < n; i++) {
      mids.push(getEdgeMidpoint(face[i], face[(i + 1) % n]));
    }

    for (let i = 0; i < n; i++) {
      const prevMid = mids[(i - 1 + n) % n];
      const nextMid = mids[i];
      nextFaces.push([face[i], nextMid, centerIdx, prevMid]);
    }
  }

  return {
    ok: true,
    meshData: {vertices: nextVertices, faces: nextFaces},
    addedVertices: Math.floor(nextVertices.length / 3) - baseVCount,
    addedFaces: nextFaces.length - input.faces.length,
  };
}

/**
 * Blender-style Simple Subdivision (1 to 3 passes):
 * Splits every edge at its midpoint and every face cleanly without
 * Catmull-Clark smoothing, preserving the silhouette and corners.
 */
export function subdivideEditableMeshSimple(
  source: EditableMeshData,
  levels: SubdivideLevel = 1
): SubdivideResult {
  const baseVCount = Math.floor(source.vertices.length / 3);
  const baseFaceCount = source.faces.length;
  let current = cloneEditableMeshData(source);
  for (let i = 0; i < levels; i++) {
    const step = simpleSinglePass(current);
    if (!step.ok) return step;
    current = step.meshData;
  }
  return {
    ok: true,
    meshData: current,
    addedVertices: Math.floor(current.vertices.length / 3) - baseVCount,
    addedFaces: current.faces.length - baseFaceCount,
  };
}

export function subdivideEditableMesh(
  source: EditableMeshData,
  mode: SubdivideMode,
  level: SubdivideLevel = 1
): SubdivideResult {
  return mode === 'rounded'
    ? subdivideEditableMeshCatmullClark(source, level)
    : subdivideEditableMeshSimple(source, level);
}

/**
 * Blender-style Simple Subdivision (1 to 3 passes):
 * Splits every edge at its midpoint and every face cleanly without
 * Catmull-Clark smoothing, preserving the silhouette and corners.
 */
export function subdivideEditableMeshSimple(
  source: EditableMeshData,
  levels: SubdivideLevel = 1
): SubdivideResult {
  const baseVCount = Math.floor(source.vertices.length / 3);
  const baseFaceCount = source.faces.length;
  let current = cloneEditableMeshData(source);
  for (let i = 0; i < levels; i++) {
    const step = simpleSinglePass(current);
    if (!step.ok) return step;
    current = step.meshData;
  }
  return {
    ok: true,
    meshData: current,
    addedVertices: Math.floor(current.vertices.length / 3) - baseVCount,
    addedFaces: current.faces.length - baseFaceCount,
  };
}

export function subdivideEditableMesh(
  source: EditableMeshData,
  mode: SubdivideMode,
  level: SubdivideLevel = 1
): SubdivideResult {
  return mode === 'rounded'
    ? subdivideEditableMeshCatmullClark(source, level)
    : subdivideEditableMeshSimple(source, level);
}
