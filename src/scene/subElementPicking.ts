import type * as THREE from 'three';
import {SelectionSubMode, SubElementTarget} from '../types/forma';
import {getFaceEdgePairs} from './editableMeshData';
import {EditableMeshTopology} from './editableMeshGeometry';

export function pickSubElementTarget(params: {
  three: typeof THREE;
  raycaster: THREE.Raycaster;
  camera: THREE.Camera;
  subMode: Exclude<SelectionSubMode, 'object'>;
  activeMesh: THREE.Mesh;
  topology: EditableMeshTopology;
  vertexMesh: THREE.InstancedMesh | null;
  edgeLines: THREE.LineSegments | null;
  clientX: number;
  clientY: number;
  rect: DOMRect;
}): SubElementTarget | null {
  const {
    three,
    raycaster,
    camera,
    subMode,
    activeMesh,
    topology,
    vertexMesh,
    edgeLines,
    clientX,
    clientY,
    rect,
  } = params;

  if (subMode === 'face') {
    const hits = raycaster.intersectObject(activeMesh, false);
    if (hits.length === 0 || typeof hits[0].faceIndex !== 'number') return null;
    const fIdx = topology.triToFace[hits[0].faceIndex];
    const face = topology.data.faces[fIdx];
    return face ? {type: 'face', faceIndex: fIdx, vertexIndices: [...face]} : null;
  }

  const meshHits = raycaster.intersectObject(activeMesh, false);
  const meshMaxDist = meshHits.length > 0 ? meshHits[0].distance + 0.16 : Infinity;

  if (subMode === 'vertex') {
    if (vertexMesh) {
      const vHits = raycaster.intersectObject(vertexMesh, false);
      if (vHits.length > 0 && typeof vHits[0].instanceId === 'number') {
        if (vHits[0].distance <= meshMaxDist) {
          return {type: 'vertex', vertexIndex: vHits[0].instanceId};
        }
      }
    }
    const verts = topology.data.vertices;
    const vCount = verts.length / 3;
    const worldVec = new three.Vector3();
    const screenVec = new three.Vector3();
    let bestIdx = -1;
    let bestPx = Infinity;
    for (let i = 0; i < vCount; i++) {
      worldVec.set(verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]);
      activeMesh.localToWorld(worldVec);
      if (camera.position.distanceTo(worldVec) > meshMaxDist + 0.08) continue;
      screenVec.copy(worldVec).project(camera);
      if (screenVec.z > 1) continue;
      const sx = rect.left + ((screenVec.x + 1) * 0.5) * rect.width;
      const sy = rect.top + ((-screenVec.y + 1) * 0.5) * rect.height;
      const d = Math.hypot(sx - clientX, sy - clientY);
      if (d <= 28 && d < bestPx) {
        bestPx = d;
        bestIdx = i;
      }
    }
    return bestIdx >= 0 ? {type: 'vertex', vertexIndex: bestIdx} : null;
  }

  if (edgeLines) {
    const prevThresh = raycaster.params.Line?.threshold ?? 1;
    if (raycaster.params.Line) raycaster.params.Line.threshold = 0.14;
    const lineHits = raycaster.intersectObject(edgeLines, false);
    if (raycaster.params.Line) raycaster.params.Line.threshold = prevThresh;

    const validHit = lineHits.find(
      (h) => h.distance <= meshMaxDist && typeof h.index === 'number'
    );
    if (validHit && typeof validHit.index === 'number') {
      const edge = topology.edges[Math.floor(validHit.index / 2)];
      if (edge) return {type: 'edge', vertices: [edge[0], edge[1]]};
    }
  }

  if (meshHits.length > 0 && typeof meshHits[0].faceIndex === 'number') {
    const fIdx = topology.triToFace[meshHits[0].faceIndex];
    const face = topology.data.faces[fIdx];
    if (!face) return null;
    const hitLocal = activeMesh.worldToLocal(meshHits[0].point.clone());
    const pairs = getFaceEdgePairs(face);
    let bestPair: [number, number] = pairs[0];
    let bestDist = Infinity;
    const aVec = new three.Vector3();
    const bVec = new three.Vector3();
    const seg = new three.Line3();
    const closest = new three.Vector3();
    for (const pair of pairs) {
      const [a, b] = pair;
      aVec.set(topology.data.vertices[a * 3], topology.data.vertices[a * 3 + 1], topology.data.vertices[a * 3 + 2]);
      bVec.set(topology.data.vertices[b * 3], topology.data.vertices[b * 3 + 1], topology.data.vertices[b * 3 + 2]);
      seg.set(aVec, bVec);
      seg.closestPointToPoint(hitLocal, true, closest);
      const d = closest.distanceTo(hitLocal);
      if (d < bestDist) {
        bestDist = d;
        bestPair = pair;
      }
    }
    return {type: 'edge', vertices: bestPair};
  }
  return null;
}
