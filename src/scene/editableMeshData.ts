import {EditableMeshData, PrimitiveKind, SubElementTarget} from '../types/forma';
import {
  createCapsuleMeshData,
  createCircleMeshData,
  createConeMeshData,
  createCubeMeshData,
  createCylinderMeshData,
  createGridMeshData,
  createPlaneMeshData,
  createTorusMeshData,
  createUvSphereMeshData,
} from './primitiveMeshBuilders';
import {createSuzanneMeshData} from './suzanneMeshBuilder';
import {
  clampPrimitiveSegments,
  computeSphereHeightSegments,
  computeTorusMinorSegments,
} from './primitiveSegments';

export function createDefaultEditableMesh(
  kind: PrimitiveKind,
  segments?: number
): EditableMeshData {
  const seg = clampPrimitiveSegments(segments, kind);
  switch (kind) {
    case 'cube':
      return createCubeMeshData(seg);
    case 'plane':
      return createPlaneMeshData(seg);
    case 'circle':
      return createCircleMeshData();
    case 'grid':
      return createGridMeshData();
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
    case 'suzanne':
      return createSuzanneMeshData();
  }
}

export function cloneEditableMeshData(data: EditableMeshData): EditableMeshData {
  return {
    vertices: [...data.vertices],
    faces: data.faces.map((f) => [...f]),
    ...(data.edgeCreases ? {edgeCreases: {...data.edgeCreases}} : {}),
  };
}

export function sanitizeEditableMeshData(raw: unknown): EditableMeshData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as {vertices?: unknown; faces?: unknown; edgeCreases?: unknown};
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
  let edgeCreases: Record<string, number> | undefined;
  if (obj.edgeCreases && typeof obj.edgeCreases === 'object') {
    const cleanCreases: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj.edgeCreases as Record<string, unknown>)) {
      const num = Number(v);
      if (/^\d+_\d+$/.test(k) && Number.isFinite(num) && num > 0) {
        cleanCreases[k] = Math.min(1, Math.max(0, Math.round(num * 100) / 100));
      }
    }
    if (Object.keys(cleanCreases).length > 0) edgeCreases = cleanCreases;
  }
  return faces.length > 0
    ? {vertices, faces, ...(edgeCreases ? {edgeCreases} : {})}
    : undefined;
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
