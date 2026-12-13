import {RefObject, useCallback, useEffect, useState} from 'react';
import {
  EditableMeshData,
  SceneObjectRecord,
  SubElementTarget,
} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {extrudeMeshFace} from './meshExtrude';
import {subdivideEditableMeshSimple} from './meshSubdivide';
import {
  findNearestVertexIndex,
  mergeMeshVertices,
  VertexMergePositionMode,
} from './meshVertexMerge';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {CutModeSession, useCutPlaneActions} from './useCutPlaneActions';

export type {CutModeSession};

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
  const [mergeSession, setMergeSession] = useState<VertexMergeSession | null>(null);
  const [modelingNotice, setModelingNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!modelingNotice) return;
    const t = window.setTimeout(() => setModelingNotice(null), 2800);
    return () => window.clearTimeout(t);
  }, [modelingNotice]);

  const clearSubSessions = useCallback(() => {
    setExtrudeSession(null);
    setMergeSession(null);
  }, []);

  const {
    cutSession,
    setCutSession,
    startCutMode,
    setCutPlaneTool,
    applyCutPlane,
    cancelCutMode,
  } = useCutPlaneActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects,
    recordStep, setModelingNotice, clearSubSessions,
  });

  const getEditableMeshForObject = useCallback((obj: SceneObjectRecord): EditableMeshData | null => {
    if (isLightKind(obj.kind) || isDelkaKind(obj.kind)) return null;
    return obj.meshData ? cloneEditableMeshData(obj.meshData) : createDefaultEditableMesh(obj.kind);
  }, []);

  const previewExtrude = useCallback(
    (objectId: string, baseMesh: EditableMeshData, faceIndex: number, dist: number) => {
      const res = extrudeMeshFace(baseMesh, faceIndex, dist);
      if (!res) return null;
      controllerRef.current?.previewObjectMeshData(objectId, res.meshData);
      controllerRef.current?.setSubTarget({
        type: 'face',
        faceIndex: res.extrudedFaceIndex,
        vertexIndices: res.vertexIndices,
      });
      return res;
    },
    [controllerRef]
  );

  const startExtrude = useCallback(
    (target: SubElementTarget | null) => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || target?.type !== 'face') {
        setModelingNotice('Toca primero una cara para extruir.');
        return;
      }
      const baseMesh = getEditableMeshForObject(obj);
      if (!baseMesh) return;
      const initialDist = 0.35;
      if (!previewExtrude(obj.id, baseMesh, target.faceIndex, initialDist)) return;
      setMergeSession(null);
      setExtrudeSession({
        objectId: obj.id,
        objectName: obj.name,
        faceIndex: target.faceIndex,
        baseMesh,
        distance: initialDist,
      });
    },
    [getEditableMeshForObject, objectsRef, previewExtrude, selectedIdRef]
  );

  const updateExtrudeDistance = useCallback(
    (rawDistance: number) => {
      setExtrudeSession((prev) => {
        if (!prev) return null;
        const clamped = Math.max(-2.5, Math.min(2.5, Math.round(rawDistance * 100) / 100));
        previewExtrude(prev.objectId, prev.baseMesh, prev.faceIndex, clamped);
        return {...prev, distance: clamped};
      });
    },
    [previewExtrude]
  );

  const cancelExtrude = useCallback(() => {
    setExtrudeSession((prev) => {
      if (!prev) return null;
      controllerRef.current?.previewObjectMeshData(prev.objectId, prev.baseMesh);
      const faceVerts = prev.baseMesh.faces[prev.faceIndex];
      if (faceVerts) {
        controllerRef.current?.setSubTarget({
          type: 'face',
          faceIndex: prev.faceIndex,
          vertexIndices: [...faceVerts],
        });
      }
      return null;
    });
  }, [controllerRef]);

  const commitExtrude = useCallback(() => {
    setExtrudeSession((prev) => {
      if (!prev) return null;
      if (Math.abs(prev.distance) < 1e-4) {
        controllerRef.current?.previewObjectMeshData(prev.objectId, prev.baseMesh);
        return null;
      }
      const res = extrudeMeshFace(prev.baseMesh, prev.faceIndex, prev.distance);
      if (!res) return null;
      const nextObjects = applySubTransformMeshUpdate(objectsRef.current, prev.objectId, res.meshData);
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'sub_extrude',
        objectName: `cara de ${prev.objectName}`,
        objects: nextObjects,
        targetId: prev.objectId,
      });
      return null;
    });
  }, [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]);

  const startVertexMerge = useCallback(
    (target: SubElementTarget | null) => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || target?.type !== 'vertex') {
        setModelingNotice('Toca primero un vértice para fusionar.');
        return;
      }
      setExtrudeSession(null);
      setMergeSession({
        objectId: obj.id,
        objectName: obj.name,
        sourceIndex: target.vertexIndex,
        mode: 'center',
      });
    },
    [objectsRef, selectedIdRef]
  );

  const setMergeMode = useCallback((mode: VertexMergePositionMode) => {
    setMergeSession((prev) => (prev ? {...prev, mode} : null));
  }, []);

  const executeMergeWithTarget = useCallback(
    (targetIndex: number) => {
      if (!mergeSession) return;
      const obj = objectsRef.current.find((item) => item.id === mergeSession.objectId);
      const meshData = obj ? getEditableMeshForObject(obj) : null;
      if (!obj || !meshData) {
        setMergeSession(null);
        return;
      }
      if (targetIndex === mergeSession.sourceIndex) return;
      const res = mergeMeshVertices(meshData, mergeSession.sourceIndex, targetIndex, mergeSession.mode);
      if (!res.ok) {
        setModelingNotice(res.reason);
        return;
      }
      setMergeSession(null);
      controllerRef.current?.previewObjectMeshData(obj.id, res.meshData);
      controllerRef.current?.setSubTarget({type: 'vertex', vertexIndex: res.mergedVertexIndex});
      const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, res.meshData);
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
    if (nearest === null) {
      setModelingNotice('No hay otro vértice disponible para fusionar.');
      return;
    }
    executeMergeWithTarget(nearest);
  }, [executeMergeWithTarget, getEditableMeshForObject, mergeSession, objectsRef]);

  const cancelVertexMerge = useCallback(() => {
    setMergeSession(null);
  }, []);

  const subdivideSelectedObject = useCallback(() => {
    const id = selectedIdRef.current;
    const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
    const meshData = obj ? getEditableMeshForObject(obj) : null;
    if (!obj || !meshData) return;

    const res = subdivideEditableMeshSimple(meshData);
    if (!res.ok) {
      setModelingNotice(res.reason);
      return;
    }

    clearSubSessions();
    controllerRef.current?.previewObjectMeshData(obj.id, res.meshData);
    const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, res.meshData);
    commitObjects(nextObjects, obj.id);
    recordStep({
      actionType: 'subdivide',
      objectName: obj.name,
      objects: nextObjects,
      targetId: obj.id,
    });
    setModelingNotice(`Subdividido · ${res.meshData.faces.length} caras`);
  }, [clearSubSessions, commitObjects, controllerRef, getEditableMeshForObject, objectsRef, recordStep, selectedIdRef]);

  const clearAllModelingSessions = useCallback(() => {
    clearSubSessions();
    setCutSession((prev) => {
      if (prev) controllerRef.current?.setCutPlaneMode(false);
      return null;
    });
  }, [clearSubSessions, controllerRef, setCutSession]);

  return {
    extrudeSession,
    mergeSession,
    cutSession,
    modelingNotice,
    startExtrude,
    updateExtrudeDistance,
    commitExtrude,
    cancelExtrude,
    startVertexMerge,
    setMergeMode,
    executeMergeWithTarget,
    mergeWithNearestVertex,
    cancelVertexMerge,
    subdivideSelectedObject,
    startCutMode,
    setCutPlaneTool,
    applyCutPlane,
    cancelCutMode,
    clearAllModelingSessions,
  };
}
