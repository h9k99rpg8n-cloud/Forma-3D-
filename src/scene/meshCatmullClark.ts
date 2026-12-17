import {EditableMeshData} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {MAX_SUBDIV_FACES, MAX_SUBDIV_VERTICES, SubdivideResult} from './meshSubdivide';

interface EdgeRecord {
  a: number;
  b: number;
  faces: number[];
  midX: number;
  midY: number;
  midZ: number;
  edgePointIndex: number;
  crease: number;
}

function addVec3(out: number[], idx: number, x: number, y: number, z: number): void {
  out[idx * 3] += x;
  out[idx * 3 + 1] += y;
  out[idx * 3 + 2] += z;
}

export function catmullClarkSinglePass(
  source: EditableMeshData,
  smoothFactor = 1
): SubdivideResult {
  const t = Math.max(0, Math.min(1, smoothFactor));
  const baseVCount = Math.floor(source.vertices.length / 3);
  const validFaces = source.faces.filter((f) => f.length >= 3);
  if (baseVCount < 3 || validFaces.length === 0) {
    return {ok: false, reason: 'La geometría no tiene caras válidas para subdividir.'};
  }

  let projectedFaces = 0;
  const edgeMap = new Map<string, EdgeRecord>();
  const edges: EdgeRecord[] = [];
  const vertexFaces: number[][] = Array.from({length: baseVCount}, () => []);
  const vertexEdges: number[][] = Array.from({length: baseVCount}, () => []);

  for (let fi = 0; fi < validFaces.length; fi++) {
    const face = validFaces[fi];
    projectedFaces += face.length;
    const seenVerts = new Set<number>();
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      if (!seenVerts.has(a) && a >= 0 && a < baseVCount) {
        seenVerts.add(a);
        vertexFaces[a].push(fi);
      }
      if (a === b || a < 0 || b < 0 || a >= baseVCount || b >= baseVCount) continue;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const key = `${lo}_${hi}`;
      let rec = edgeMap.get(key);
      if (!rec) {
        const edgeIdx = edges.length;
        rec = {
          a: lo,
          b: hi,
          faces: [fi],
          midX: (source.vertices[lo * 3] + source.vertices[hi * 3]) * 0.5,
          midY: (source.vertices[lo * 3 + 1] + source.vertices[hi * 3 + 1]) * 0.5,
          midZ: (source.vertices[lo * 3 + 2] + source.vertices[hi * 3 + 2]) * 0.5,
          edgePointIndex: -1,
          crease: Math.max(0, Math.min(1, source.edgeCreases?.[key] ?? 0)),
        };
        edgeMap.set(key, rec);
        edges.push(rec);
        vertexEdges[lo].push(edgeIdx);
        vertexEdges[hi].push(edgeIdx);
      } else {
        rec.faces.push(fi);
      }
    }
  }

  const projectedVertices = baseVCount + validFaces.length + edges.length;
  if (projectedVertices > MAX_SUBDIV_VERTICES || projectedFaces > MAX_SUBDIV_FACES) {
    return {
      ok: false,
      reason: 'Límite de subdivisión alcanzado para mantener fluidez en iPhone.',
    };
  }

  // 1. Face points: centroid of each face
  const facePoints = new Float64Array(validFaces.length * 3);
  for (let fi = 0; fi < validFaces.length; fi++) {
    const face = validFaces[fi];
    let fx = 0;
    let fy = 0;
    let fz = 0;
    for (const vi of face) {
      fx += source.vertices[vi * 3];
      fy += source.vertices[vi * 3 + 1];
      fz += source.vertices[vi * 3 + 2];
    }
    const inv = 1 / face.length;
    facePoints[fi * 3] = fx * inv;
    facePoints[fi * 3 + 1] = fy * inv;
    facePoints[fi * 3 + 2] = fz * inv;
  }

  // 2. Updated original vertices blended by smoothFactor t
  const nextVertices = new Array<number>(projectedVertices * 3).fill(0);
  for (let vi = 0; vi < baseVCount; vi++) {
    const ox = source.vertices[vi * 3];
    const oy = source.vertices[vi * 3 + 1];
    const oz = source.vertices[vi * 3 + 2];
    const incFaces = vertexFaces[vi];
    const incEdges = vertexEdges[vi];

    if (incFaces.length === 0 || incEdges.length === 0 || t === 0) {
      addVec3(nextVertices, vi, ox, oy, oz);
      continue;
    }

    let ccx = ox;
    let ccy = oy;
    let ccz = oz;

    const boundaryEdges = incEdges.filter((ei) => edges[ei].faces.length === 1);
    if (boundaryEdges.length > 0) {
      if (boundaryEdges.length === 2) {
        const e0 = edges[boundaryEdges[0]];
        const e1 = edges[boundaryEdges[1]];
        const other0 = e0.a === vi ? e0.b : e0.a;
        const other1 = e1.a === vi ? e1.b : e1.a;
        ccx = 0.75 * ox + 0.125 * (source.vertices[other0 * 3] + source.vertices[other1 * 3]);
        ccy = 0.75 * oy + 0.125 * (source.vertices[other0 * 3 + 1] + source.vertices[other1 * 3 + 1]);
        ccz = 0.75 * oz + 0.125 * (source.vertices[other0 * 3 + 2] + source.vertices[other1 * 3 + 2]);
      } else {
        let bx = 0;
        let by = 0;
        let bz = 0;
        for (const ei of boundaryEdges) {
          bx += edges[ei].midX;
          by += edges[ei].midY;
          bz += edges[ei].midZ;
        }
        const inv = 0.5 / boundaryEdges.length;
        ccx = ox * 0.5 + bx * inv;
        ccy = oy * 0.5 + by * inv;
        ccz = oz * 0.5 + bz * inv;
      }
    } else {
      let fx = 0;
      let fy = 0;
      let fz = 0;
      for (const fi of incFaces) {
        fx += facePoints[fi * 3];
        fy += facePoints[fi * 3 + 1];
        fz += facePoints[fi * 3 + 2];
      }
      const invF = 1 / incFaces.length;
      fx *= invF;
      fy *= invF;
      fz *= invF;

      let rx = 0;
      let ry = 0;
      let rz = 0;
      for (const ei of incEdges) {
        rx += edges[ei].midX;
        ry += edges[ei].midY;
        rz += edges[ei].midZ;
      }
      const invE = 1 / incEdges.length;
      rx *= invE;
      ry *= invE;
      rz *= invE;

      const n = Math.max(3, incFaces.length);
      ccx = (fx + 2 * rx + (n - 3) * ox) / n;
      ccy = (fy + 2 * ry + (n - 3) * oy) / n;
      ccz = (fz + 2 * rz + (n - 3) * oz) / n;
    }

    const maxCrease = incEdges.reduce((m, ei) => Math.max(m, edges[ei].crease), 0);
    const localT = t * (1 - maxCrease);
    addVec3(
      nextVertices,
      vi,
      ox + (ccx - ox) * localT,
      oy + (ccy - oy) * localT,
      oz + (ccz - oz) * localT
    );
  }

  // 3. Place face points
  const facePointStart = baseVCount;
  for (let fi = 0; fi < validFaces.length; fi++) {
    addVec3(
      nextVertices,
      facePointStart + fi,
      facePoints[fi * 3],
      facePoints[fi * 3 + 1],
      facePoints[fi * 3 + 2]
    );
  }

  // 4. Place edge points blended toward edge midpoint by smoothFactor t
  const edgePointStart = facePointStart + validFaces.length;
  for (let ei = 0; ei < edges.length; ei++) {
    const rec = edges[ei];
    const idx = edgePointStart + ei;
    rec.edgePointIndex = idx;
    if (rec.faces.length < 2 || t === 0) {
      addVec3(nextVertices, idx, rec.midX, rec.midY, rec.midZ);
    } else {
      let fx = 0;
      let fy = 0;
      let fz = 0;
      for (const fi of rec.faces) {
        fx += facePoints[fi * 3];
        fy += facePoints[fi * 3 + 1];
        fz += facePoints[fi * 3 + 2];
      }
      const invF = 1 / rec.faces.length;
      const ex = (rec.midX + fx * invF) * 0.5;
      const ey = (rec.midY + fy * invF) * 0.5;
      const ez = (rec.midZ + fz * invF) * 0.5;
      const edgeT = t * (1 - rec.crease);
      addVec3(
        nextVertices,
        idx,
        rec.midX + (ex - rec.midX) * edgeT,
        rec.midY + (ey - rec.midY) * edgeT,
        rec.midZ + (ez - rec.midZ) * edgeT
      );
    }
  }

  // 5. Build subdivided quad faces & propagate residual creases
  const nextFaces: number[][] = [];
  const nextCreases: Record<string, number> = {};
  for (let fi = 0; fi < validFaces.length; fi++) {
    const face = validFaces[fi];
    const n = face.length;
    const facePtIdx = facePointStart + fi;
    const edgePts: number[] = [];
    const edgeRecords: EdgeRecord[] = [];
    for (let i = 0; i < n; i++) {
      const a = face[i];
      const b = face[(i + 1) % n];
      const key = `${Math.min(a, b)}_${Math.max(a, b)}`;
      const rec = edgeMap.get(key)!;
      edgePts.push(rec.edgePointIndex);
      edgeRecords.push(rec);
    }
    for (let i = 0; i < n; i++) {
      const prevIdx = (i - 1 + n) % n;
      const prevEdgePt = edgePts[prevIdx];
      const nextEdgePt = edgePts[i];
      nextFaces.push([face[i], nextEdgePt, facePtIdx, prevEdgePt]);
      const nextResidual = Math.round(Math.max(0, edgeRecords[i].crease - 0.35) * 100) / 100;
      if (nextResidual > 0.02) {
        const k = `${Math.min(face[i], nextEdgePt)}_${Math.max(face[i], nextEdgePt)}`;
        nextCreases[k] = nextResidual;
      }
      const prevResidual = Math.round(Math.max(0, edgeRecords[prevIdx].crease - 0.35) * 100) / 100;
      if (prevResidual > 0.02) {
        const k = `${Math.min(face[i], prevEdgePt)}_${Math.max(face[i], prevEdgePt)}`;
        nextCreases[k] = prevResidual;
      }
    }
  }

  return {
    ok: true,
    meshData: {
      vertices: nextVertices,
      faces: nextFaces,
      ...(Object.keys(nextCreases).length > 0 ? {edgeCreases: nextCreases} : {}),
    },
    addedVertices: projectedVertices - baseVCount,
    addedFaces: nextFaces.length - validFaces.length,
  };
}

export function subdivideEditableMeshCatmullClark(
  source: EditableMeshData,
  levels: 1 | 2 | 3 = 1,
  amount = 100
): SubdivideResult {
  const baseVCount = Math.floor(source.vertices.length / 3);
  const baseFaceCount = source.faces.length;
  const smoothFactor = Math.max(0.1, Math.min(1, amount / 100));
  let current = cloneEditableMeshData(source);
  for (let i = 0; i < levels; i++) {
    const step = catmullClarkSinglePass(current, smoothFactor);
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
