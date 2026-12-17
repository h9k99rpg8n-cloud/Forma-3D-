import {EditableMeshData, SceneObjectRecord, SubElementTarget} from '../types/forma';
import {applyEdgeCrease, loopCutMeshEdge, slideMeshEdge} from './meshEdgeTools';
import {insetMeshFace} from './meshFaceTools';
import {slideMeshVertex} from './meshVertexTools';
import {resolveActiveMirrorPlanes} from './mirrorCatalog';
import {buildMultiPlaneMirroredMesh, findClosestEdgeByMidpoint, findClosestFaceByCentroid} from './mirrorGeometry';

export type ActiveSubToolKind =
  | 'inset' | 'bridgeFace' | 'connectVertex' | 'slideVertex'
  | 'loopCut' | 'slideEdge' | 'bridgeEdge' | 'crease';

export interface SubSliderSession {
  kind: 'inset' | 'slideVertex' | 'loopCut' | 'slideEdge' | 'crease';
  objectId: string;
  objectName: string;
  baseMesh: EditableMeshData;
  value: number;
  faceIndex?: number;
  vertexIndex?: number;
  neighbors?: number[];
  neighborCursor?: number;
  edge?: [number, number];
}

export interface SubPickSecondSession {
  kind: 'bridgeFace' | 'connectVertex' | 'bridgeEdge';
  objectId: string;
  objectName: string;
  firstFaceIndex?: number;
  firstVertexIndex?: number;
  firstEdge?: [number, number];
}

export interface SubToolControls {
  sliderSession: SubSliderSession | null;
  pickSession: SubPickSecondSession | null;
  onStartInset: () => void;
  onStartBridgeFace: () => void;
  onFillHoles: () => void;
  onStartConnectVertex: () => void;
  onStartSlideVertex: () => void;
  onStartLoopCut: () => void;
  onStartSlideEdge: () => void;
  onStartBridgeEdge: () => void;
  onStartCreaseEdge: () => void;
  onBridgeOppositeFace: () => void;
  onCycleSlideDirection: () => void;
  onChangeSlider: (val: number) => void;
  onCommitSlider: () => void;
  onCancel: () => void;
}

export function wrapSubMeshWithMirror(
  obj: SceneObjectRecord,
  mesh: EditableMeshData,
  hintVerts: number[]
): EditableMeshData {
  const planes = resolveActiveMirrorPlanes(obj);
  return planes.length > 0 ? buildMultiPlaneMirroredMesh(mesh, planes, hintVerts) : mesh;
}

export function evaluateSubToolSliderPreview(
  obj: SceneObjectRecord,
  s: SubSliderSession
): {mesh: EditableMeshData; target: SubElementTarget | null} | null {
  if (s.kind === 'inset' && s.faceIndex !== undefined) {
    const r = insetMeshFace(s.baseMesh, s.faceIndex, s.value);
    if (!r) return null;
    const m = wrapSubMeshWithMirror(obj, r.meshData, s.baseMesh.faces[s.faceIndex] ?? []);
    const fi = resolveActiveMirrorPlanes(obj).length > 0 ? findClosestFaceByCentroid(m, r.centroid) : r.insetFaceIndex;
    return {mesh: m, target: m.faces[fi] ? {type: 'face', faceIndex: fi, vertexIndices: [...m.faces[fi]]} : null};
  }
  if (s.kind === 'slideVertex' && s.vertexIndex !== undefined && s.neighbors && s.neighbors.length > 0) {
    const nb = s.neighbors[(s.neighborCursor ?? 0) % s.neighbors.length];
    const next = slideMeshVertex(s.baseMesh, s.vertexIndex, nb, s.value);
    if (!next) return null;
    return {mesh: wrapSubMeshWithMirror(obj, next, [s.vertexIndex]), target: {type: 'vertex', vertexIndex: s.vertexIndex}};
  }
  if (s.kind === 'loopCut' && s.edge) {
    const r = loopCutMeshEdge(s.baseMesh, s.edge, s.value);
    if (!r.ok) return null;
    const m = wrapSubMeshWithMirror(obj, r.meshData, s.edge);
    return {mesh: m, target: r.newEdge ? {type: 'edge', vertices: r.newEdge} : {type: 'edge', vertices: s.edge}};
  }
  if (s.kind === 'slideEdge' && s.edge) {
    const next = slideMeshEdge(s.baseMesh, s.edge, s.value);
    if (!next) return null;
    const m = wrapSubMeshWithMirror(obj, next, s.edge);
    const mid: [number, number, number] = [
      (m.vertices[s.edge[0] * 3] + m.vertices[s.edge[1] * 3]) * 0.5,
      (m.vertices[s.edge[0] * 3 + 1] + m.vertices[s.edge[1] * 3 + 1]) * 0.5,
      (m.vertices[s.edge[0] * 3 + 2] + m.vertices[s.edge[1] * 3 + 2]) * 0.5,
    ];
    return {mesh: m, target: {type: 'edge', vertices: resolveActiveMirrorPlanes(obj).length > 0 ? findClosestEdgeByMidpoint(m, mid) : s.edge}};
  }
  if (s.kind === 'crease' && s.edge) {
    return {mesh: applyEdgeCrease(s.baseMesh, s.edge, s.value), target: {type: 'edge', vertices: s.edge}};
  }
  return null;
}
