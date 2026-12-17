import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';

export function getVertexNeighbors(
  source: EditableMeshData,
  vertexIndex: number
): number[] {
  const neighbors: number[] = [];
  const seen = new Set<number>();
  for (const face of source.faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if (a === vertexIndex && b !== vertexIndex && !seen.has(b)) {
        seen.add(b);
        neighbors.push(b);
      } else if (b === vertexIndex && a !== vertexIndex && !seen.has(a)) {
        seen.add(a);
        neighbors.push(a);
      }
    }
  }
  return neighbors;
}

export function connectMeshVertices(
  source: EditableMeshData,
  vA: number,
  vB: number
): {ok: true; meshData: EditableMeshData; edge: [number, number]} | {ok: false; reason: string} {
  if (vA === vB) {
    return {ok: false, reason: 'Elige otro vértice distinto para conectar.'};
  }
  const lo = Math.min(vA, vB);
  const hi = Math.max(vA, vB);
  const mesh = cloneEditableMeshData(source);

  let alreadyEdge = false;
  let splitCount = 0;
  const nextFaces: number[][] = [];

  for (const face of mesh.faces) {
    const idxA = face.indexOf(vA);
    const idxB = face.indexOf(vB);
    if (idxA >= 0 && idxB >= 0) {
      const n = face.length;
      const diff = (idxB - idxA + n) % n;
      if (diff === 1 || diff === n - 1) {
        alreadyEdge = true;
        nextFaces.push(face);
        continue;
      }
      if (n >= 4) {
        const part1: number[] = [];
        for (let k = 0; k <= diff; k++) {
          part1.push(face[(idxA + k) % n]);
        }
        const part2: number[] = [];
        const diffBack = (idxA - idxB + n) % n;
        for (let k = 0; k <= diffBack; k++) {
          part2.push(face[(idxB + k) % n]);
        }
        if (part1.length >= 3 && part2.length >= 3) {
          nextFaces.push(part1, part2);
          splitCount += 1;
          continue;
        }
      }
    }
    nextFaces.push(face);
  }

  if (splitCount > 0) {
    mesh.faces = nextFaces;
    return {ok: true, meshData: mesh, edge: [lo, hi]};
  }

  // Fallback: check if vA and vB share an intermediate vertex and split a bridging triangle pair if adjacent
  if (alreadyEdge) {
    return {ok: false, reason: 'Esos dos vértices ya forman una arista.'};
  }

  // Try connecting via one shared intermediate neighbor across two adjacent faces
  const neighA = new Set(getVertexNeighbors(source, vA));
  const neighB = getVertexNeighbors(source, vB);
  const bridgeMid = neighB.find((m) => neighA.has(m));
  if (bridgeMid !== undefined) {
    const edge1 = connectMeshVertices(source, vA, bridgeMid);
    if (edge1.ok) {
      return {ok: true, meshData: edge1.meshData, edge: [lo, hi]};
    }
  }

  return {
    ok: false,
    reason: 'Toca dos vértices que pertenezcan a la misma cara para trazar la división.',
  };
}

export function pickOppositeVertexNeighbor(
  vertices: number[],
  vertexIndex: number,
  forwardNeighbor: number,
  neighbors: number[]
): number | null {
  if (neighbors.length < 2) return null;
  const vx = vertices[vertexIndex * 3];
  const vy = vertices[vertexIndex * 3 + 1];
  const vz = vertices[vertexIndex * 3 + 2];
  const fx = vertices[forwardNeighbor * 3] - vx;
  const fy = vertices[forwardNeighbor * 3 + 1] - vy;
  const fz = vertices[forwardNeighbor * 3 + 2] - vz;
  const fLen = Math.hypot(fx, fy, fz);
  if (fLen < 1e-6) return null;
  const ux = fx / fLen;
  const uy = fy / fLen;
  const uz = fz / fLen;

  let best: number | null = null;
  let minDot = 0.25;
  for (const nb of neighbors) {
    if (nb === forwardNeighbor) continue;
    const dx = vertices[nb * 3] - vx;
    const dy = vertices[nb * 3 + 1] - vy;
    const dz = vertices[nb * 3 + 2] - vz;
    const dLen = Math.hypot(dx, dy, dz);
    if (dLen < 1e-6) continue;
    const dot = (dx * ux + dy * uy + dz * uz) / dLen;
    if (dot < minDot) {
      minDot = dot;
      best = nb;
    }
  }
  return best;
}

export function slideMeshVertex(
  source: EditableMeshData,
  vertexIndex: number,
  forwardNeighbor: number,
  factor: number
): EditableMeshData | null {
  const vCount = Math.floor(source.vertices.length / 3);
  if (vertexIndex < 0 || vertexIndex >= vCount || forwardNeighbor < 0 || forwardNeighbor >= vCount) {
    return null;
  }
  const mesh = cloneEditableMeshData(source);
  const v = mesh.vertices;
  const t = Math.max(-0.9, Math.min(0.9, factor));
  const vx = v[vertexIndex * 3];
  const vy = v[vertexIndex * 3 + 1];
  const vz = v[vertexIndex * 3 + 2];

  if (t >= 0) {
    v[vertexIndex * 3] = vx + (v[forwardNeighbor * 3] - vx) * t;
    v[vertexIndex * 3 + 1] = vy + (v[forwardNeighbor * 3 + 1] - vy) * t;
    v[vertexIndex * 3 + 2] = vz + (v[forwardNeighbor * 3 + 2] - vz) * t;
    return mesh;
  }

  const neighbors = getVertexNeighbors(source, vertexIndex);
  const opp = pickOppositeVertexNeighbor(source.vertices, vertexIndex, forwardNeighbor, neighbors);
  const amt = -t;
  if (opp !== null) {
    v[vertexIndex * 3] = vx + (v[opp * 3] - vx) * amt;
    v[vertexIndex * 3 + 1] = vy + (v[opp * 3 + 1] - vy) * amt;
    v[vertexIndex * 3 + 2] = vz + (v[opp * 3 + 2] - vz) * amt;
  } else {
    v[vertexIndex * 3] = vx - (v[forwardNeighbor * 3] - vx) * amt;
    v[vertexIndex * 3 + 1] = vy - (v[forwardNeighbor * 3 + 1] - vy) * amt;
    v[vertexIndex * 3 + 2] = vz - (v[forwardNeighbor * 3 + 2] - vz) * amt;
  }
  return mesh;
}
