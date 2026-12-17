import {EditableMeshData} from '../types/forma';
import {computeVerticesCentroid} from './editableMeshData';

export type VertexMergePositionMode = 'center' | 'target';

export type VertexMergeResult =
  | {
      ok: true;
      meshData: EditableMeshData;
      mergedVertexIndex: number;
      centroid: [number, number, number];
    }
  | {ok: false; reason: string};

export function findNearestVertexIndex(
  vertices: number[],
  sourceIndex: number
): number | null {
  const vCount = Math.floor(vertices.length / 3);
  if (sourceIndex < 0 || sourceIndex >= vCount || vCount < 2) return null;
  const sx = vertices[sourceIndex * 3];
  const sy = vertices[sourceIndex * 3 + 1];
  const sz = vertices[sourceIndex * 3 + 2];
  let bestIdx: number | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < vCount; i++) {
    if (i === sourceIndex) continue;
    const dx = vertices[i * 3] - sx;
    const dy = vertices[i * 3 + 1] - sy;
    const dz = vertices[i * 3 + 2] - sz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function canonicalFaceKey(face: number[]): string {
  let minPos = 0;
  for (let i = 1; i < face.length; i++) {
    if (face[i] < face[minPos]) minPos = i;
  }
  const rotated: number[] = [];
  for (let i = 0; i < face.length; i++) {
    rotated.push(face[(minPos + i) % face.length]);
  }
  return rotated.join(',');
}

export function compactMeshVertices(
  vertices: number[],
  faces: number[][],
  trackedOrCreases?: number | Record<string, number>,
  extraEdgeCreases?: Record<string, number>
): {meshData: EditableMeshData; mappedIndex: number} {
  const usedMap = new Map<number, number>();
  const nextVertices: number[] = [];
  const remap = (oldIdx: number): number => {
    const existing = usedMap.get(oldIdx);
    if (existing !== undefined) return existing;
    const nextIdx = Math.floor(nextVertices.length / 3);
    usedMap.set(oldIdx, nextIdx);
    nextVertices.push(
      vertices[oldIdx * 3] ?? 0,
      vertices[oldIdx * 3 + 1] ?? 0,
      vertices[oldIdx * 3 + 2] ?? 0
    );
    return nextIdx;
  };
  const nextFaces = faces.map((face) => face.map(remap));
  const trackedVertexIndex = typeof trackedOrCreases === 'number' ? trackedOrCreases : undefined;
  const creases = typeof trackedOrCreases === 'object' && trackedOrCreases !== null ? trackedOrCreases : extraEdgeCreases;
  let nextCreases: Record<string, number> | undefined;
  if (creases) {
    for (const [k, w] of Object.entries(creases)) {
      const [sa, sb] = k.split('_');
      const na = usedMap.get(Number(sa));
      const nb = usedMap.get(Number(sb));
      if (na !== undefined && nb !== undefined && na !== nb && w > 0.01) {
        if (!nextCreases) nextCreases = {};
        nextCreases[na < nb ? `${na}_${nb}` : `${nb}_${na}`] = w;
      }
    }
  }
  const mappedIndex =
    typeof trackedVertexIndex === 'number'
      ? (usedMap.get(trackedVertexIndex) ?? 0)
      : 0;
  return {
    meshData: nextCreases ? {vertices: nextVertices, faces: nextFaces, edgeCreases: nextCreases} : {vertices: nextVertices, faces: nextFaces},
    mappedIndex,
  };
}

export function mergeMeshVertices(
  source: EditableMeshData,
  sourceIndex: number,
  targetIndex: number,
  mode: VertexMergePositionMode
): VertexMergeResult {
  const vCount = Math.floor(source.vertices.length / 3);
  if (
    sourceIndex < 0 ||
    sourceIndex >= vCount ||
    targetIndex < 0 ||
    targetIndex >= vCount ||
    sourceIndex === targetIndex
  ) {
    return {ok: false, reason: 'Elige dos vértices distintos para fusionarlos.'};
  }

  const nextVerts = [...source.vertices];
  const keepIdx = sourceIndex;
  const sx = nextVerts[sourceIndex * 3];
  const sy = nextVerts[sourceIndex * 3 + 1];
  const sz = nextVerts[sourceIndex * 3 + 2];
  const tx = nextVerts[targetIndex * 3];
  const ty = nextVerts[targetIndex * 3 + 1];
  const tz = nextVerts[targetIndex * 3 + 2];

  if (mode === 'center') {
    nextVerts[keepIdx * 3] = (sx + tx) * 0.5;
    nextVerts[keepIdx * 3 + 1] = (sy + ty) * 0.5;
    nextVerts[keepIdx * 3 + 2] = (sz + tz) * 0.5;
  } else {
    nextVerts[keepIdx * 3] = tx;
    nextVerts[keepIdx * 3 + 1] = ty;
    nextVerts[keepIdx * 3 + 2] = tz;
  }

  const seenFaces = new Set<string>();
  const cleanedFaces: number[][] = [];

  for (const face of source.faces) {
    const mapped = face.map((vi) => (vi === targetIndex ? keepIdx : vi));
    const dedupAdj: number[] = [];
    for (const vi of mapped) {
      if (dedupAdj.length === 0 || dedupAdj[dedupAdj.length - 1] !== vi) {
        dedupAdj.push(vi);
      }
    }
    if (dedupAdj.length > 1 && dedupAdj[0] === dedupAdj[dedupAdj.length - 1]) {
      dedupAdj.pop();
    }
    if (dedupAdj.length < 3 || new Set(dedupAdj).size < 3) continue;
    const key = canonicalFaceKey(dedupAdj);
    if (seenFaces.has(key)) continue;
    seenFaces.add(key);
    cleanedFaces.push(dedupAdj);
  }

  if (cleanedFaces.length === 0) {
    return {
      ok: false,
      reason: 'No se pueden fusionar esos vértices porque colapsarían toda la figura.',
    };
  }

  const {meshData, mappedIndex} = compactMeshVertices(
    nextVerts,
    cleanedFaces,
    keepIdx
  );
  return {
    ok: true,
    meshData,
    mergedVertexIndex: mappedIndex,
    centroid: computeVerticesCentroid(meshData.vertices, [mappedIndex]),
  };
}
