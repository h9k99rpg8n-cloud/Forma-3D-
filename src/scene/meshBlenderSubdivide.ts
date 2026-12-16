import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {catmullClarkSinglePass} from './meshCatmullClark';
import {
  MAX_SUBDIV_FACES,
  MAX_SUBDIV_VERTICES,
  simpleSinglePass,
  SubdivideLevel,
  SubdivideMode,
  SubdivideResult,
} from './meshSubdivide';

function measureBounds(vertices: number[]): {
  cx: number;
  cy: number;
  cz: number;
  hx: number;
  hy: number;
  hz: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i];
    const y = vertices[i + 1];
    const z = vertices[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  return {
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    cz: (minZ + maxZ) * 0.5,
    hx: Math.max(0, (maxX - minX) * 0.5),
    hy: Math.max(0, (maxY - minY) * 0.5),
    hz: Math.max(0, (maxZ - minZ) * 0.5),
  };
}

/**
 * Blender-style rounded subdivision:
 * Rounds corners & edges smoothly while restoring original volume extents
 * and keeping central quad faces broad and planar for easy sub-element editing.
 */
export function subdivideEditableMeshBlender(
  source: EditableMeshData,
  levels: SubdivideLevel = 1,
  amount = 80
): SubdivideResult {
  const baseVCount = Math.floor(source.vertices.length / 3);
  const baseFaceCount = source.faces.length;
  if (baseVCount < 3 || baseFaceCount === 0) {
    return {ok: false, reason: 'La geometría no tiene caras válidas para subdividir.'};
  }

  const orig = measureBounds(source.vertices);
  const s = Math.max(0.1, Math.min(1, amount / 100));
  let current = cloneEditableMeshData(source);

  for (let pass = 0; pass < levels; pass++) {
    const passSmooth = pass === 0 ? 0.3 + 0.52 * s : 0.2 + 0.24 * s;
    const step = catmullClarkSinglePass(current, passSmooth);
    if (!step.ok) return step;
    current = step.meshData;
  }

  const sub = measureBounds(current.vertices);
  const sx = orig.hx > 1e-5 && sub.hx > 1e-5 ? orig.hx / sub.hx : 1;
  const sy = orig.hy > 1e-5 && sub.hy > 1e-5 ? orig.hy / sub.hy : 1;
  const sz = orig.hz > 1e-5 && sub.hz > 1e-5 ? orig.hz / sub.hz : 1;

  for (let i = 0; i < current.vertices.length; i += 3) {
    current.vertices[i] = orig.cx + (current.vertices[i] - sub.cx) * sx;
    current.vertices[i + 1] = orig.cy + (current.vertices[i + 1] - sub.cy) * sy;
    current.vertices[i + 2] = orig.cz + (current.vertices[i + 2] - sub.cz) * sz;
  }

  return {
    ok: true,
    meshData: current,
    addedVertices: Math.floor(current.vertices.length / 3) - baseVCount,
    addedFaces: current.faces.length - baseFaceCount,
  };
}

export function resolveSimpleCutsForAmount(level: SubdivideLevel, amount?: number): number {
  if (amount === undefined) return Math.pow(2, level);
  const pct = Math.max(10, Math.min(100, amount));
  const tables: Record<SubdivideLevel, [number, number, number, number]> = {
    1: [2, 3, 4, 5],
    2: [3, 4, 6, 8],
    3: [6, 8, 10, 12],
  };
  const tier = pct <= 35 ? 0 : pct <= 62 ? 1 : pct <= 87 ? 2 : 3;
  return tables[level][tier];
}

export function getDefaultSubdivideAmount(mode: SubdivideMode, level: SubdivideLevel): number {
  if (mode === 'simple') return level === 1 ? 25 : 50;
  if (mode === 'blender') return 80;
  return 100;
}

export function simpleGridSubdivide(
  source: EditableMeshData,
  cuts: number
): SubdivideResult {
  const k = Math.max(2, Math.min(12, Math.round(cuts)));
  if (k === 2) return simpleSinglePass(source);

  const hasNgons = source.faces.some((f) => f.length > 4);
  if (hasNgons) {
    const first = simpleSinglePass(source);
    if (!first.ok) return first;
    const subCuts = Math.max(2, Math.ceil(k / 2));
    const second = simpleGridSubdivide(first.meshData, subCuts);
    if (!second.ok) return second;
    return {
      ok: true,
      meshData: second.meshData,
      addedVertices:
        Math.floor(second.meshData.vertices.length / 3) - Math.floor(source.vertices.length / 3),
      addedFaces: second.meshData.faces.length - source.faces.length,
    };
  }

  const baseVCount = Math.floor(source.vertices.length / 3);
  const validFaces = source.faces.filter((f) => f.length === 3 || f.length === 4);
  if (baseVCount < 3 || validFaces.length === 0) {
    return {ok: false, reason: 'La geometría no tiene caras válidas para subdividir.'};
  }

  let projectedFaces = 0;
  let interiorVerts = 0;
  const edgeKeys = new Set<string>();
  for (const face of validFaces) {
    projectedFaces += k * k;
    interiorVerts += face.length === 4 ? (k - 1) * (k - 1) : ((k - 1) * (k - 2)) / 2;
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if (a !== b) edgeKeys.add(`${Math.min(a, b)}_${Math.max(a, b)}`);
    }
  }
  const projectedVertices = baseVCount + edgeKeys.size * (k - 1) + interiorVerts;
  if (projectedVertices > MAX_SUBDIV_VERTICES || projectedFaces > MAX_SUBDIV_FACES) {
    return {
      ok: false,
      reason: 'Límite de subdivisión alcanzado para mantener fluidez en iPhone.',
    };
  }

  const nextVertices = [...source.vertices];
  const edgeCache = new Map<string, number[]>();
  const getEdgeVert = (a: number, b: number, step: number): number => {
    if (step === 0) return a;
    if (step === k) return b;
    const forward = a < b;
    const lo = forward ? a : b;
    const hi = forward ? b : a;
    const key = `${lo}_${hi}`;
    let pts = edgeCache.get(key);
    if (!pts) {
      pts = [];
      for (let i = 1; i < k; i++) {
        const t = i / k;
        const idx = Math.floor(nextVertices.length / 3);
        nextVertices.push(
          nextVertices[lo * 3] + (nextVertices[hi * 3] - nextVertices[lo * 3]) * t,
          nextVertices[lo * 3 + 1] + (nextVertices[hi * 3 + 1] - nextVertices[lo * 3 + 1]) * t,
          nextVertices[lo * 3 + 2] + (nextVertices[hi * 3 + 2] - nextVertices[lo * 3 + 2]) * t
        );
        pts.push(idx);
      }
      edgeCache.set(key, pts);
    }
    return forward ? pts[step - 1] : pts[k - 1 - step];
  };

  const addInterpTri = (a: number, b: number, c: number, u: number, v: number): number => {
    const w = k - u - v;
    const idx = Math.floor(nextVertices.length / 3);
    nextVertices.push(
      (nextVertices[a * 3] * w + nextVertices[b * 3] * u + nextVertices[c * 3] * v) / k,
      (nextVertices[a * 3 + 1] * w + nextVertices[b * 3 + 1] * u + nextVertices[c * 3 + 1] * v) / k,
      (nextVertices[a * 3 + 2] * w + nextVertices[b * 3 + 2] * u + nextVertices[c * 3 + 2] * v) / k
    );
    return idx;
  };

  const nextFaces: number[][] = [];
  for (const face of validFaces) {
    if (face.length === 4) {
      const [a, b, c, d] = face;
      const grid: number[][] = Array.from({length: k + 1}, () => new Array<number>(k + 1));
      for (let j = 0; j <= k; j++) {
        for (let i = 0; i <= k; i++) {
          if (j === 0) grid[j][i] = getEdgeVert(a, b, i);
          else if (j === k) grid[j][i] = getEdgeVert(d, c, i);
          else if (i === 0) grid[j][i] = getEdgeVert(a, d, j);
          else if (i === k) grid[j][i] = getEdgeVert(b, c, j);
          else {
            const u = i / k;
            const v = j / k;
            const idx = Math.floor(nextVertices.length / 3);
            for (let comp = 0; comp < 3; comp++) {
              const top = nextVertices[a * 3 + comp] * (1 - u) + nextVertices[b * 3 + comp] * u;
              const bot = nextVertices[d * 3 + comp] * (1 - u) + nextVertices[c * 3 + comp] * u;
              nextVertices.push(top * (1 - v) + bot * v);
            }
            grid[j][i] = idx;
          }
        }
      }
      for (let j = 0; j < k; j++) {
        for (let i = 0; i < k; i++) {
          nextFaces.push([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]);
        }
      }
    } else {
      const [a, b, c] = face;
      const rows: number[][] = [];
      for (let v = 0; v <= k; v++) {
        const row: number[] = [];
        for (let u = 0; u <= k - v; u++) {
          if (v === 0) row.push(getEdgeVert(a, b, u));
          else if (u === 0) row.push(getEdgeVert(a, c, v));
          else if (u + v === k) row.push(getEdgeVert(b, c, v));
          else row.push(addInterpTri(a, b, c, u, v));
        }
        rows.push(row);
      }
      for (let v = 0; v < k; v++) {
        const rowLen = k - v;
        for (let u = 0; u < rowLen; u++) {
          nextFaces.push([rows[v][u], rows[v][u + 1], rows[v + 1][u]]);
          if (u < rowLen - 1) {
            nextFaces.push([rows[v][u + 1], rows[v + 1][u + 1], rows[v + 1][u]]);
          }
        }
      }
    }
  }

  return {
    ok: true,
    meshData: {vertices: nextVertices, faces: nextFaces},
    addedVertices: Math.floor(nextVertices.length / 3) - baseVCount,
    addedFaces: nextFaces.length - source.faces.length,
  };
}
