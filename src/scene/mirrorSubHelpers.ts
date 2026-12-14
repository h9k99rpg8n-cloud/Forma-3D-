import {EditableMeshData} from '../types/forma';
import {computeVerticesCentroid} from './editableMeshData';

export function findClosestFaceByCentroid(
  mesh: EditableMeshData,
  targetCentroid: [number, number, number]
): number {
  let bestIdx = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < mesh.faces.length; i++) {
    const c = computeVerticesCentroid(mesh.vertices, mesh.faces[i]);
    const dx = c[0] - targetCentroid[0];
    const dy = c[1] - targetCentroid[1];
    const dz = c[2] - targetCentroid[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function findClosestEdgeByMidpoint(
  mesh: EditableMeshData,
  targetMid: [number, number, number]
): [number, number] {
  let bestEdge: [number, number] = [0, Math.min(1, Math.floor(mesh.vertices.length / 3) - 1)];
  let bestD2 = Infinity;
  for (const face of mesh.faces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const mx = ((mesh.vertices[a * 3] ?? 0) + (mesh.vertices[b * 3] ?? 0)) * 0.5;
      const my = ((mesh.vertices[a * 3 + 1] ?? 0) + (mesh.vertices[b * 3 + 1] ?? 0)) * 0.5;
      const mz = ((mesh.vertices[a * 3 + 2] ?? 0) + (mesh.vertices[b * 3 + 2] ?? 0)) * 0.5;
      const dx = mx - targetMid[0];
      const dy = my - targetMid[1];
      const dz = mz - targetMid[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestEdge = [Math.min(a, b), Math.max(a, b)];
      }
    }
  }
  return bestEdge;
}
