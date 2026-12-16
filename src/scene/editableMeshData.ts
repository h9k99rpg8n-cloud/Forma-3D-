import {EditableMeshData, PrimitiveKind, SubElementTarget} from '../types/forma';
import {
  clampPrimitiveSegments,
  computeSphereHeightSegments,
  computeTorusMinorSegments,
} from './primitiveSegments';

function createCubeMeshData(): EditableMeshData {
  const h = 0.7;
  return {
    vertices: [
      -h, -h, h,
      h, -h, h,
      h, h, h,
      -h, h, h,
      -h, -h, -h,
      h, -h, -h,
      h, h, -h,
      -h, h, -h,
    ],
    faces: [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [1, 5, 6, 2],
      [4, 0, 3, 7],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
    ],
  };
}

function createPlaneMeshData(): EditableMeshData {
  const h = 1.1;
  return {
    vertices: [-h, 0, h, h, 0, h, h, 0, -h, -h, 0, -h],
    faces: [[0, 1, 2, 3]],
  };
}

function createCylinderMeshData(radial = 16, r = 0.6, halfH = 0.8): EditableMeshData {
  const vertices: number[] = [];
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), halfH, r * Math.cos(t));
  }
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), -halfH, r * Math.cos(t));
  }
  const faces: number[][] = [];
  const topCap: number[] = [];
  const botCap: number[] = [];
  for (let i = 0; i < radial; i++) {
    const next = (i + 1) % radial;
    faces.push([i, radial + i, radial + next, next]);
    topCap.push(i);
    botCap.push(radial + (radial - 1 - i));
  }
  faces.push(topCap, botCap);
  return {vertices, faces};
}

function createRevolvedRingsMeshData(
  rings: Array<{y: number; r: number}>,
  radial = 16
): EditableMeshData {
  const vertices: number[] = [0, rings[0].y, 0];
  const ringStarts: number[] = [];
  for (let k = 1; k < rings.length - 1; k++) {
    ringStarts.push(vertices.length / 3);
    const {y, r} = rings[k];
    for (let i = 0; i < radial; i++) {
      const t = (i / radial) * Math.PI * 2;
      vertices.push(r * Math.sin(t), y, r * Math.cos(t));
    }
  }
  const botPole = vertices.length / 3;
  vertices.push(0, rings[rings.length - 1].y, 0);

  const faces: number[][] = [];
  const firstRing = ringStarts[0];
  for (let i = 0; i < radial; i++) {
    faces.push([0, firstRing + i, firstRing + ((i + 1) % radial)]);
  }
  for (let r = 0; r < ringStarts.length - 1; r++) {
    const a0 = ringStarts[r];
    const b0 = ringStarts[r + 1];
    for (let i = 0; i < radial; i++) {
      const next = (i + 1) % radial;
      faces.push([a0 + i, b0 + i, b0 + next, a0 + next]);
    }
  }
  const lastRing = ringStarts[ringStarts.length - 1];
  for (let i = 0; i < radial; i++) {
    faces.push([botPole, lastRing + ((i + 1) % radial), lastRing + i]);
  }
  return {vertices, faces};
}

function createUvSphereMeshData(r = 0.75, wSeg = 16, hSeg = 10): EditableMeshData {
  const rings: Array<{y: number; r: number}> = [];
  for (let k = 0; k <= hSeg; k++) {
    const phi = (k / hSeg) * Math.PI;
    rings.push({y: r * Math.cos(phi), r: r * Math.sin(phi)});
  }
  return createRevolvedRingsMeshData(rings, wSeg);
}

function createCapsuleMeshData(r = 0.45, length = 0.8, capSeg = 4, radial = 16): EditableMeshData {
  const half = length / 2;
  const rings: Array<{y: number; r: number}> = [];
  for (let k = 0; k <= capSeg; k++) {
    const a = (k / capSeg) * (Math.PI / 2);
    rings.push({y: half + r * Math.cos(a), r: r * Math.sin(a)});
  }
  for (let k = 0; k <= capSeg; k++) {
    const a = (k / capSeg) * (Math.PI / 2);
    rings.push({y: -half - r * Math.sin(a), r: r * Math.cos(a)});
  }
  return createRevolvedRingsMeshData(rings, radial);
}

function createConeMeshData(radial = 16, r = 0.65, halfH = 0.75): EditableMeshData {
  const vertices: number[] = [0, halfH, 0];
  for (let i = 0; i < radial; i++) {
    const t = (i / radial) * Math.PI * 2;
    vertices.push(r * Math.sin(t), -halfH, r * Math.cos(t));
  }
  const faces: number[][] = [];
  const botCap: number[] = [];
  for (let i = 0; i < radial; i++) {
    const next = (i + 1) % radial;
    faces.push([0, 1 + i, 1 + next]);
    botCap.push(1 + (radial - 1 - i));
  }
  faces.push(botCap);
  return {vertices, faces};
}

function createTorusMeshData(
  majorR = 0.62,
  tubeR = 0.24,
  majorSeg = 18,
  minorSeg = 10
): EditableMeshData {
  const vertices: number[] = [];
  for (let i = 0; i < majorSeg; i++) {
    const u = (i / majorSeg) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j < minorSeg; j++) {
      const v = (j / minorSeg) * Math.PI * 2;
      const ringR = majorR + tubeR * Math.cos(v);
      vertices.push(ringR * cosU, tubeR * Math.sin(v), ringR * sinU);
    }
  }
  const faces: number[][] = [];
  const idx = (i: number, j: number) => i * minorSeg + j;
  for (let i = 0; i < majorSeg; i++) {
    const iNext = (i + 1) % majorSeg;
    for (let j = 0; j < minorSeg; j++) {
      const jNext = (j + 1) % minorSeg;
      faces.push([idx(i, j), idx(i, jNext), idx(iNext, jNext), idx(iNext, j)]);
    }
  }
  return {vertices, faces};
}

export function createDefaultEditableMesh(
  kind: PrimitiveKind,
  segments?: number
): EditableMeshData {
  const seg = clampPrimitiveSegments(segments, kind);
  switch (kind) {
    case 'cube':
      return createCubeMeshData();
    case 'plane':
      return createPlaneMeshData();
    case 'cylinder':
      return createCylinderMeshData(seg);
    case 'prism':
      return createCylinderMeshData(seg, 0.72, 0.75);
    case 'uv_sphere':
      return createUvSphereMeshData(0.75, seg, computeSphereHeightSegments(seg));
    case 'capsule':
      return createCapsuleMeshData();
    case 'cone':
      return createConeMeshData(seg);
    case 'torus':
      return createTorusMeshData(0.62, 0.24, seg, computeTorusMinorSegments(seg));
  }
}

export function cloneEditableMeshData(data: EditableMeshData): EditableMeshData {
  return {
    vertices: [...data.vertices],
    faces: data.faces.map((f) => [...f]),
  };
}

export function sanitizeEditableMeshData(raw: unknown): EditableMeshData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as {vertices?: unknown; faces?: unknown};
  if (!Array.isArray(obj.vertices) || !Array.isArray(obj.faces)) return undefined;
  if (obj.vertices.length < 9 || obj.vertices.length % 3 !== 0) return undefined;
  const vCount = obj.vertices.length / 3;
  const vertices: number[] = [];
  for (const val of obj.vertices) {
    const n = Number(val);
    if (!Number.isFinite(n)) return undefined;
    vertices.push(n);
  }
  const faces: number[][] = [];
  for (const f of obj.faces) {
    if (!Array.isArray(f) || f.length < 3) return undefined;
    const clean: number[] = [];
    for (const idx of f) {
      const n = Math.floor(Number(idx));
      if (!Number.isFinite(n) || n < 0 || n >= vCount) return undefined;
      clean.push(n);
    }
    faces.push(clean);
  }
  return faces.length > 0 ? {vertices, faces} : undefined;
}

export function extractMeshEdges(faces: number[][]): Array<[number, number]> {
  const seen = new Set<string>();
  const edges: Array<[number, number]> = [];
  for (const face of faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      if (lo === hi) continue;
      const key = `${lo}_${hi}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([lo, hi]);
      }
    }
  }
  return edges;
}

export function getFaceEdgePairs(face: number[]): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < face.length; i++) {
    const a = face[i];
    const b = face[(i + 1) % face.length];
    pairs.push([Math.min(a, b), Math.max(a, b)]);
  }
  return pairs;
}

export function getVertexIndicesForSubTarget(target: SubElementTarget | null): number[] {
  if (!target) return [];
  if (target.type === 'vertex') return [target.vertexIndex];
  if (target.type === 'edge') return [...target.vertices];
  return Array.from(new Set(target.vertexIndices));
}

export function computeVerticesCentroid(
  vertices: number[],
  indices: number[]
): [number, number, number] {
  if (indices.length === 0) return [0, 0, 0];
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const idx of indices) {
    sx += vertices[idx * 3] ?? 0;
    sy += vertices[idx * 3 + 1] ?? 0;
    sz += vertices[idx * 3 + 2] ?? 0;
  }
  const n = indices.length;
  return [sx / n, sy / n, sz / n];
}
