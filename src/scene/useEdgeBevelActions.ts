import {RefObject, useCallback, useRef, useState} from 'react';
import {EditableMeshData, SceneObjectRecord, SubElementTarget} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {bevelMeshEdge} from './meshBevel';
import {
  buildMirroredEditableMesh,
  detectEditedPlaneSide,
  findClosestEdgeByMidpoint,
} from './mirrorGeometry';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {isTextKind} from './textCatalog';

export interface BevelSession {
  objectId: string;
  objectName: string;
  edge: [number, number];
  baseMesh: EditableMeshData;
  amount: number;
  maxAmount: number;
  segments: number;
}

export function useEdgeBevelActions(params: {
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
  setModelingNotice: (msg: string | null) => void;
  clearExtrudeAndMerge: () => void;
}) {
  const {
    objectsRef, selectedIdRef, controllerRef, commitObjects,
    recordStep, setModelingNotice, clearExtrudeAndMerge,
  } = params;

  const [bevelSession, setBevelSession] = useState<BevelSession | null>(null);
  const bevelSessionRef = useRef<BevelSession | null>(null);

  const setBevelState = useCallback((next: BevelSession | null) => {
    bevelSessionRef.current = next;
    setBevelSession(next);
  }, []);

  const buildMirroredBevel = useCallback(
    (objectId: string, baseMesh: EditableMeshData, edge: [number, number], amount: number, segments: number) => {
      const res = bevelMeshEdge(baseMesh, edge, amount, segments);
      if (!res.ok) return res;
      const obj = objectsRef.current.find((item) => item.id === objectId);
      if (obj?.mirrorEnabled && obj.mirrorPlane) {
        const side = detectEditedPlaneSide(baseMesh, edge, obj.mirrorPlane);
        const mirroredMesh = buildMirroredEditableMesh(res.meshData, obj.mirrorPlane, side);
        const ax = res.meshData.vertices[res.previewEdge[0] * 3] ?? 0;
        const ay = res.meshData.vertices[res.previewEdge[0] * 3 + 1] ?? 0;
        const az = res.meshData.vertices[res.previewEdge[0] * 3 + 2] ?? 0;
        const bx = res.meshData.vertices[res.previewEdge[1] * 3] ?? 0;
        const by = res.meshData.vertices[res.previewEdge[1] * 3 + 1] ?? 0;
        const bz = res.meshData.vertices[res.previewEdge[1] * 3 + 2] ?? 0;
        const mid: [number, number, number] = [(ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5];
        return {
          ...res,
          meshData: mirroredMesh,
          previewEdge: findClosestEdgeByMidpoint(mirroredMesh, mid),
        };
      }
      return res;
    },
    [objectsRef]
  );

  const previewBevel = useCallback(
    (objectId: string, baseMesh: EditableMeshData, edge: [number, number], amount: number, segments: number) => {
      const res = buildMirroredBevel(objectId, baseMesh, edge, amount, segments);
      if (!res.ok) {
        setModelingNotice(res.reason);
        return null;
      }
      controllerRef.current?.previewObjectMeshData(objectId, res.meshData);
      controllerRef.current?.setSubTarget({type: 'edge', vertices: res.previewEdge});
      return res;
    },
    [buildMirroredBevel, controllerRef, setModelingNotice]
  );

  const startBevel = useCallback(
    (target: SubElementTarget | null) => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || isTextKind(obj.kind) || target?.type !== 'edge') {
        setModelingNotice('Toca primero una arista para biselar.');
        return;
      }
      const baseMesh = obj.meshData
        ? cloneEditableMeshData(obj.meshData)
        : createDefaultEditableMesh(obj.kind, obj.segments);
      const segments = 3;
      const initialProbe = bevelMeshEdge(baseMesh, target.vertices, 0.12, segments);
      if (!initialProbe.ok) {
        setModelingNotice(initialProbe.reason);
        return;
      }
      const initialAmount = Math.min(0.12, initialProbe.maxAmount);
      const previewed = previewBevel(obj.id, baseMesh, target.vertices, initialAmount, segments);
      if (!previewed) return;
      clearExtrudeAndMerge();
      setBevelState({
        objectId: obj.id,
        objectName: obj.name,
        edge: [target.vertices[0], target.vertices[1]],
        baseMesh,
        amount: previewed.amount,
        maxAmount: previewed.maxAmount,
        segments,
      });
    },
    [clearExtrudeAndMerge, objectsRef, previewBevel, selectedIdRef, setBevelState, setModelingNotice]
  );

  const updateBevel = useCallback(
    (rawAmount: number, nextSegments?: number) => {
      const prev = bevelSessionRef.current;
      if (!prev) return;
      const seg = nextSegments !== undefined ? Math.max(1, Math.min(3, Math.round(nextSegments))) : prev.segments;
      const rounded = Math.round(Math.max(0, Math.min(prev.maxAmount, rawAmount)) * 100) / 100;
      const res = previewBevel(prev.objectId, prev.baseMesh, prev.edge, rounded, seg);
      if (!res) return;
      setBevelState({...prev, amount: res.amount, segments: seg});
    },
    [previewBevel, setBevelState]
  );

  const adjustBevelByDelta = useCallback(
    (deltaAmount: number) => {
      const prev = bevelSessionRef.current;
      if (!prev) return;
      const next = Math.max(0, Math.min(prev.maxAmount, prev.amount + deltaAmount * prev.maxAmount));
      const rounded = Math.round(next * 100) / 100;
      if (Math.abs(rounded - prev.amount) < 0.005) return;
      const res = previewBevel(prev.objectId, prev.baseMesh, prev.edge, rounded, prev.segments);
      if (!res) return;
      setBevelState({...prev, amount: res.amount});
    },
    [previewBevel, setBevelState]
  );

  const cancelBevel = useCallback(() => {
    const prev = bevelSessionRef.current;
    if (!prev) return;
    setBevelState(null);
    controllerRef.current?.previewObjectMeshData(prev.objectId, prev.baseMesh);
    controllerRef.current?.setSubTarget({type: 'edge', vertices: prev.edge});
  }, [controllerRef, setBevelState]);

  const commitBevel = useCallback(() => {
    const prev = bevelSessionRef.current;
    if (!prev) return;
    setBevelState(null);
    if (prev.amount <= 1e-4) {
      controllerRef.current?.previewObjectMeshData(prev.objectId, prev.baseMesh);
      controllerRef.current?.setSubTarget({type: 'edge', vertices: prev.edge});
      return;
    }
    const res = buildMirroredBevel(prev.objectId, prev.baseMesh, prev.edge, prev.amount, prev.segments);
    if (!res.ok) return;
    controllerRef.current?.previewObjectMeshData(prev.objectId, res.meshData);
    controllerRef.current?.setSubTarget({type: 'edge', vertices: res.previewEdge});
    const nextObjects = applySubTransformMeshUpdate(objectsRef.current, prev.objectId, res.meshData);
    commitObjects(nextObjects, selectedIdRef.current);
    recordStep({
      actionType: 'sub_bevel',
      objectName: `arista de ${prev.objectName}`,
      objects: nextObjects,
      targetId: prev.objectId,
    });
  }, [buildMirroredBevel, commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setBevelState]);

  const clearBevelSession = useCallback(() => setBevelState(null), [setBevelState]);

  return {
    bevelSession,
    startBevel,
    updateBevel,
    adjustBevelByDelta,
    commitBevel,
    cancelBevel,
    clearBevelSession,
  };
}
