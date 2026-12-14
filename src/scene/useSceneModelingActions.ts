import {RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {EditableMeshData, SceneObjectRecord, SubElementTarget} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {extrudeMeshFace} from './meshExtrude';
import {subdivideEditableMeshSimple} from './meshSubdivide';
import {findNearestVertexIndex, mergeMeshVertices, VertexMergePositionMode} from './meshVertexMerge';
import {buildMirroredEditableMesh, detectEditedPlaneSide, findClosestFaceByCentroid} from './mirrorGeometry';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {isTextKind} from './textCatalog';
import {CutModeSession, useCutPlaneActions} from './useCutPlaneActions';
import {MirrorModeSession, useMirrorActions} from './useMirrorActions';

export type {CutModeSession, MirrorModeSession};

export interface ExtrudeSession {
  objectId: string;
  objectName: string;
  faceIndex: number;
  baseMesh: EditableMeshData;
  distance: number;
}

export interface VertexMergeSession {
  objectId: string;
  objectName: string;
  sourceIndex: number;
  mode: VertexMergePositionMode;
}

function findClosestVertexIndex(vertices: number[], target: [number, number, number]): number {
  const count = Math.floor(vertices.length / 3);
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < count; i++) {
    const dx = vertices[i * 3] - target[0];
    const dy = vertices[i * 3 + 1] - target[1];
    const dz = vertices[i * 3 + 2] - target[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  return best;
}

export function useSceneModelingActions(params: {
  objectsRef: RefObject<SceneObjectRecord[]>;
  selectedIdRef: RefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (next: SceneObjectRecord[], nextSelectedId: string | null) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}) {
  const {objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep} = params;

  const [extrudeSession, setExtrudeSession] = useState<ExtrudeSession | null>(null);
  const extrudeSessionRef = useRef<ExtrudeSession | null>(null);
  const [mergeSession, setMergeSession] = useState<VertexMergeSession | null>(null);
  const [modelingNotice, setModelingNotice] = useState<string | null>(null);

  const setExtrudeState = useCallback((next: ExtrudeSession | null) => {
    extrudeSessionRef.current = next;
    setExtrudeSession(next);
  }, []);

  useEffect(() => {
    if (!modelingNotice) return;
    const t = window.setTimeout(() => setModelingNotice(null), 2800);
    return () => window.clearTimeout(t);
  }, [modelingNotice]);

  const clearSubSessions = useCallback(() => {
    setExtrudeState(null);
    setMergeSession(null);
  }, [setExtrudeState]);

  const mirror = useMirrorActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects,
    recordStep, setModelingNotice, clearSubSessions,
  });

  const cut = useCutPlaneActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects,
    recordStep, setModelingNotice, clearSubSessions,
    clearMirrorSession: mirror.clearMirrorSession,
  });

  const getEditableMeshForObject = useCallback((obj: SceneObjectRecord): EditableMeshData | null => {
    if (isLightKind(obj.kind) || isDelkaKind(obj.kind) || isTextKind(obj.kind)) return null;
    return obj.meshData ? cloneEditableMeshData(obj.meshData) : createDefaultEditableMesh(obj.kind);
  }, []);

  const buildMirroredExtrude = useCallback(
    (objectId: string, baseMesh: EditableMeshData, faceIndex: number, dist: number) => {
      const res = extrudeMeshFace(baseMesh, faceIndex, dist);
      if (!res) return null;
      const obj = objectsRef.current.find((item) => item.id === objectId);
      if (obj?.mirrorEnabled && obj.mirrorPlane) {
        const side = detectEditedPlaneSide(baseMesh, baseMesh.faces[faceIndex] ?? [], obj.mirrorPlane);
        const mirroredMesh = buildMirroredEditableMesh(res.meshData, obj.mirrorPlane, side);
        const targetFaceIdx = findClosestFaceByCentroid(mirroredMesh, res.centroid);
        return {
          meshData: mirroredMesh, extrudedFaceIndex: targetFaceIdx,
          vertexIndices: mirroredMesh.faces[targetFaceIdx] ? [...mirroredMesh.faces[targetFaceIdx]] : [],
        };
      }
      return {meshData: res.meshData, extrudedFaceIndex: res.extrudedFaceIndex, vertexIndices: res.vertexIndices};
    },
    [objectsRef]
  );

  const previewExtrude = useCallback(
    (objectId: string, baseMesh: EditableMeshData, faceIndex: number, dist: number) => {
      const res = buildMirroredExtrude(objectId, baseMesh, faceIndex, dist);
      if (!res) return null;
      controllerRef.current?.previewObjectMeshData(objectId, res.meshData);
      controllerRef.current?.setSubTarget({
        type: 'face',
        faceIndex: res.extrudedFaceIndex,
        vertexIndices: res.vertexIndices,
      });
      return res;
    },
    [buildMirroredExtrude, controllerRef]
  );

  const startExtrude = useCallback(
    (target: SubElementTarget | null) => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || isTextKind(obj.kind) || target?.type !== 'face') {
        setModelingNotice('Toca primero una cara para extruir.');
        return;
      }
      const baseMesh = getEditableMeshForObject(obj);
      if (!baseMesh) return;
      const initialDist = 0.35;
      if (!previewExtrude(obj.id, baseMesh, target.faceIndex, initialDist)) return;
      setMergeSession(null);
      setExtrudeState({
        objectId: obj.id, objectName: obj.name,
        faceIndex: target.faceIndex, baseMesh, distance: initialDist,
      });
    },
    [getEditableMeshForObject, objectsRef, previewExtrude, selectedIdRef, setExtrudeState]
  );

  const updateExtrudeDistance = useCallback(
    (rawDistance: number) => {
      const prev = extrudeSessionRef.current;
      if (!prev) return;
      const clamped = Math.max(-2.5, Math.min(2.5, Math.round(rawDistance * 100) / 100));
      previewExtrude(prev.objectId, prev.baseMesh, prev.faceIndex, clamped);
      setExtrudeState({...prev, distance: clamped});
    },
    [previewExtrude, setExtrudeState]
  );

  const cancelExtrude = useCallback(() => {
    const prev = extrudeSessionRef.current;
    if (!prev) return;
    setExtrudeState(null);
    controllerRef.current?.previewObjectMeshData(prev.objectId, prev.baseMesh);
    const faceVerts = prev.baseMesh.faces[prev.faceIndex];
    if (faceVerts) {
      controllerRef.current?.setSubTarget({type: 'face', faceIndex: prev.faceIndex, vertexIndices: [...faceVerts]});
    }
  }, [controllerRef, setExtrudeState]);

  const commitExtrude = useCallback(() => {
    const prev = extrudeSessionRef.current;
    if (!prev) return;
    setExtrudeState(null);
    if (Math.abs(prev.distance) < 1e-4) {
      controllerRef.current?.previewObjectMeshData(prev.objectId, prev.baseMesh);
      return;
    }
    const res = buildMirroredExtrude(prev.objectId, prev.baseMesh, prev.faceIndex, prev.distance);
    if (!res) return;
    const nextObjects = applySubTransformMeshUpdate(objectsRef.current, prev.objectId, res.meshData);
    commitObjects(nextObjects, selectedIdRef.current);
    recordStep({
      actionType: 'sub_extrude',
      objectName: `cara de ${prev.objectName}`,
      objects: nextObjects,
      targetId: prev.objectId,
    });
  }, [buildMirroredExtrude, commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setExtrudeState]);

  const startVertexMerge = useCallback(
    (target: SubElementTarget | null) => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || isTextKind(obj.kind) || target?.type !== 'vertex') {
        setModelingNotice('Toca primero un vértice para fusionar.');
        return;
      }
      setExtrudeState(null);
      setMergeSession({objectId: obj.id, objectName: obj.name, sourceIndex: target.vertexIndex, mode: 'center'});
    },
    [objectsRef, selectedIdRef, setExtrudeState]
  );

  const setMergeMode = useCallback((mode: VertexMergePositionMode) => {
    setMergeSession((prev) => (prev ? {...prev, mode} : null));
  }, []);

  const executeMergeWithTarget = useCallback(
    (targetIndex: number) => {
      if (!mergeSession) return;
      const obj = objectsRef.current.find((item) => item.id === mergeSession.objectId);
      const meshData = obj ? getEditableMeshForObject(obj) : null;
      if (!obj || !meshData) { setMergeSession(null); return; }
      if (targetIndex === mergeSession.sourceIndex) return;
      const res = mergeMeshVertices(meshData, mergeSession.sourceIndex, targetIndex, mergeSession.mode);
      if (!res.ok) { setModelingNotice(res.reason); return; }

      let finalMesh = res.meshData;
      let finalVertexIdx = res.mergedVertexIndex;
      if (obj.mirrorEnabled && obj.mirrorPlane) {
        const side = detectEditedPlaneSide(meshData, [mergeSession.sourceIndex, targetIndex], obj.mirrorPlane);
        finalMesh = buildMirroredEditableMesh(res.meshData, obj.mirrorPlane, side);
        finalVertexIdx = findClosestVertexIndex(finalMesh.vertices, res.centroid);
      }

      setMergeSession(null);
      controllerRef.current?.previewObjectMeshData(obj.id, finalMesh);
      controllerRef.current?.setSubTarget({type: 'vertex', vertexIndex: finalVertexIdx});
      const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, finalMesh);
      commitObjects(nextObjects, obj.id);
      recordStep({
        actionType: 'sub_merge',
        objectName: `vértices de ${obj.name}`,
        objects: nextObjects,
        targetId: obj.id,
      });
    },
    [commitObjects, controllerRef, getEditableMeshForObject, mergeSession, objectsRef, recordStep]
  );

  const mergeWithNearestVertex = useCallback(() => {
    if (!mergeSession) return;
    const obj = objectsRef.current.find((item) => item.id === mergeSession.objectId);
    const meshData = obj ? getEditableMeshForObject(obj) : null;
    if (!meshData) return;
    const nearest = findNearestVertexIndex(meshData.vertices, mergeSession.sourceIndex);
    if (nearest === null) { setModelingNotice('No hay otro vértice disponible para fusionar.'); return; }
    executeMergeWithTarget(nearest);
  }, [executeMergeWithTarget, getEditableMeshForObject, mergeSession, objectsRef]);

  const cancelVertexMerge = useCallback(() => setMergeSession(null), []);

  const subdivideSelectedObject = useCallback(() => {
    const id = selectedIdRef.current;
    const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
    const meshData = obj ? getEditableMeshForObject(obj) : null;
    if (!obj || !meshData) return;
    const res = subdivideEditableMeshSimple(meshData);
    if (!res.ok) { setModelingNotice(res.reason); return; }

    clearSubSessions();
    controllerRef.current?.previewObjectMeshData(obj.id, res.meshData);
    const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, res.meshData);
    commitObjects(nextObjects, obj.id);
    recordStep({actionType: 'subdivide', objectName: obj.name, objects: nextObjects, targetId: obj.id});
    setModelingNotice(`Subdividido · ${res.meshData.faces.length} caras`);
  }, [clearSubSessions, commitObjects, controllerRef, getEditableMeshForObject, objectsRef, recordStep, selectedIdRef]);

  const clearAllModelingSessions = useCallback(() => {
    clearSubSessions();
    cut.clearCutSession();
    mirror.clearMirrorSession();
  }, [clearSubSessions, cut, mirror]);

  return {
    extrudeSession, mergeSession, cutSession: cut.cutSession, mirrorSession: mirror.mirrorSession, modelingNotice,
    startExtrude, updateExtrudeDistance, commitExtrude, cancelExtrude,
    startVertexMerge, setMergeMode, executeMergeWithTarget, mergeWithNearestVertex, cancelVertexMerge,
    subdivideSelectedObject,
    startCutMode: cut.startCutMode, setCutPlaneTool: cut.setCutPlaneTool,
    applyCutPlane: cut.applyCutPlane, cancelCutMode: cut.cancelCutMode,
    startMirrorPlacement: mirror.startMirrorPlacement, setMirrorLineTool: mirror.setMirrorLineTool,
    acceptMirrorPlacement: mirror.acceptMirrorPlacement, cancelMirrorPlacement: mirror.cancelMirrorPlacement,
    disableMirror: mirror.disableMirror,
    clearAllModelingSessions,
  };
}
