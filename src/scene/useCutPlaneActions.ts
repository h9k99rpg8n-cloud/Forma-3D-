import {RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {generateProjectId} from '../projects/projectService';
import {EditableMeshData, MirrorAxis, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {HistoryActionType} from './historyCommands';
import {bisectEditableMesh, sliceMeshByPlaneInPlace} from './meshBisect';
import {sliceMeshByKnifePoints} from './meshKnifeCut';
import {mirrorAxisToNormal} from './mirrorCatalog';
import {isEditablePrimitiveKind} from './sceneCameraCatalog';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';

export interface CutModeSession {
  objectId: string;
  objectName: string;
  mode: 'plane' | 'knife';
  tool: 'move' | 'rotate';
  cutThrough: boolean;
  knifeCount: number;
}

function generateCutPartNames(targetName: string, existing: SceneObjectRecord[], count: 1 | 2): string[] {
  const match = targetName.match(/^(.*?)\s+parte\s+(\d+)$/i);
  const baseName = match ? match[1].trim() : targetName.trim();
  const used = new Set(existing.map((item) => item.name.toLowerCase()));
  const nextNames: string[] = [];
  let n = 1;
  while (nextNames.length < count && n < 1000) {
    const candidate = `${baseName} parte ${n}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      nextNames.push(candidate);
    }
    n += 1;
  }
  return nextNames;
}

function computeLocalBoundsCenter(mesh: EditableMeshData): [number, number, number] {
  const vCount = Math.floor(mesh.vertices.length / 3);
  if (vCount === 0) return [0, 0, 0];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const x = mesh.vertices[i * 3] ?? 0, y = mesh.vertices[i * 3 + 1] ?? 0, z = mesh.vertices[i * 3 + 2] ?? 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5];
}

export function useCutPlaneActions(params: {
  objectsRef: RefObject<SceneObjectRecord[]>;
  selectedIdRef: RefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (next: SceneObjectRecord[], nextSelectedId: string | null) => void;
  recordStep: (step: {actionType: Exclude<HistoryActionType, 'base'>; objectName: string; objects: SceneObjectRecord[]; targetId: string | null}) => void;
  setModelingNotice: (msg: string | null) => void;
  clearSubSessions: () => void;
  clearMirrorSession?: () => void;
}) {
  const {objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep, setModelingNotice, clearSubSessions, clearMirrorSession} = params;
  const [cutSession, setCutSession] = useState<CutModeSession | null>(null);
  const cutSessionRef = useRef<CutModeSession | null>(null);

  const setCutState = useCallback((next: CutModeSession | null) => {
    cutSessionRef.current = next;
    setCutSession(next);
  }, []);

  useEffect(() => {
    controllerRef.current?.setKnifePointsListener((count) => {
      const prev = cutSessionRef.current;
      if (prev && prev.knifeCount !== count) {
        setCutState({...prev, knifeCount: count});
      }
    });
    return () => controllerRef.current?.setKnifePointsListener(null);
  }, [controllerRef, setCutState]);

  const clearCutSession = useCallback(() => {
    if (!cutSessionRef.current) return;
    cutSessionRef.current = null;
    setCutSession(null);
    controllerRef.current?.setCutPlaneMode(false);
  }, [controllerRef]);

  const startCutMode = useCallback(() => {
    const id = selectedIdRef.current;
    const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
    if (!obj || !isEditablePrimitiveKind(obj.kind) || obj.visible === false) return;
    clearSubSessions();
    clearMirrorSession?.();
    controllerRef.current?.setKnifePointsListener((count) => {
      const prev = cutSessionRef.current;
      if (prev && prev.knifeCount !== count) setCutState({...prev, knifeCount: count});
    });
    controllerRef.current?.setCutPlaneMode(true, 'move');
    setCutState({objectId: obj.id, objectName: obj.name, mode: 'plane', tool: 'move', cutThrough: true, knifeCount: 0});
  }, [clearMirrorSession, clearSubSessions, controllerRef, objectsRef, selectedIdRef, setCutState]);

  const setCutPlaneTool = useCallback((tool: 'move' | 'rotate') => {
    if (!cutSessionRef.current || cutSessionRef.current.mode !== 'plane') return;
    setCutState({...cutSessionRef.current, tool});
    controllerRef.current?.setToolMode(tool);
  }, [controllerRef, setCutState]);

  const setCutModeKind = useCallback((mode: 'plane' | 'knife') => {
    const prev = cutSessionRef.current;
    if (!prev || prev.mode === mode) return;
    controllerRef.current?.setCutModeKind(mode);
    setCutState({
      ...prev,
      mode,
      tool: 'move',
      cutThrough: mode === 'plane' ? true : false,
      knifeCount: 0,
    });
  }, [controllerRef, setCutState]);

  const toggleCutThrough = useCallback(() => {
    const prev = cutSessionRef.current;
    if (!prev) return;
    setCutState({...prev, cutThrough: !prev.cutThrough});
  }, [setCutState]);

  const undoKnifePoint = useCallback(() => {
    const prev = cutSessionRef.current;
    if (!prev || prev.mode !== 'knife') return;
    const count = controllerRef.current?.undoCutKnifePoint() ?? Math.max(0, prev.knifeCount - 1);
    setCutState({...prev, knifeCount: count});
  }, [controllerRef, setCutState]);

  const cancelCutMode = useCallback(() => {
    if (!cutSessionRef.current) return;
    setCutState(null);
    controllerRef.current?.setCutPlaneMode(false);
    controllerRef.current?.setToolMode('select');
  }, [controllerRef, setCutState]);

  const commitInPlaceSlice = useCallback((obj: SceneObjectRecord, meshData: EditableMeshData, label: string, notice: string) => {
    controllerRef.current?.setCutPlaneMode(false);
    controllerRef.current?.setToolMode('select');
    setCutState(null);
    const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, meshData);
    controllerRef.current?.syncObjectsSnapshot(nextObjects, obj.id);
    commitObjects(nextObjects, obj.id);
    recordStep({actionType: 'cut', objectName: label, objects: nextObjects, targetId: obj.id});
    setModelingNotice(notice);
  }, [commitObjects, controllerRef, objectsRef, recordStep, setCutState, setModelingNotice]);

  const executeCut = useCallback((axisLabel?: MirrorAxis) => {
    const activeCut = cutSessionRef.current;
    if (!activeCut) return;
    const obj = objectsRef.current.find((item) => item.id === activeCut.objectId);
    const sourceMesh: EditableMeshData | null =
      obj && isEditablePrimitiveKind(obj.kind)
        ? obj.meshData ? cloneEditableMeshData(obj.meshData) : createDefaultEditableMesh(obj.kind, obj.segments)
        : null;
    if (!obj || !sourceMesh) return;

    if (activeCut.mode === 'knife' && !axisLabel) {
      const kData = controllerRef.current?.getCutKnifeData(obj.id);
      if (!kData || kData.points.length < 2) {
        setModelingNotice('Toca al menos 2 puntos sobre la pieza para cortar con el cuchillo.');
        return;
      }
      const res = sliceMeshByKnifePoints(sourceMesh, kData.points, activeCut.cutThrough, kData.viewDir);
      if (!res.ok) { setModelingNotice(res.reason); return; }
      commitInPlaceSlice(
        obj, res.meshData, `${obj.name} (cuchillo${activeCut.cutThrough ? ' a través' : ''})`,
        `Cuchillo aplicado en ${obj.name} (${res.cutsMade} cortes)`
      );
      return;
    }

    if (axisLabel) controllerRef.current?.snapCutPlaneAxis(axisLabel);
    const plane = controllerRef.current?.getCutPlaneLocalData(obj.id) ??
      (axisLabel ? {point: computeLocalBoundsCenter(sourceMesh), normal: mirrorAxisToNormal(axisLabel)} : null);
    if (!plane) return;

    if (!activeCut.cutThrough) {
      const loopRes = sliceMeshByPlaneInPlace(sourceMesh, plane.point, plane.normal);
      if (!loopRes.ok) { setModelingNotice(loopRes.reason); return; }
      commitInPlaceSlice(obj, loopRes.meshData, `${obj.name} (corte superficial)`, `Corte marcado en ${obj.name}`);
      return;
    }

    const result = bisectEditableMesh(sourceMesh, plane.point, plane.normal);
    if (!result.didSplit) { setModelingNotice(result.reason); return; }

    const isAlreadyPart = /^(.*?)\s+parte\s+\d+$/i.test(obj.name);
    const names = generateCutPartNames(obj.name, objectsRef.current, isAlreadyPart ? 1 : 2);
    const clearMirror = {mirrorEnabled: undefined, mirrorAxes: undefined, mirrorPivot: undefined, mirrorPlane: undefined, mirrorClipping: undefined};
    const part1: SceneObjectRecord = {...obj, ...clearMirror, name: isAlreadyPart ? obj.name : names[0], meshData: result.positiveMesh};
    const part2: SceneObjectRecord = {...obj, ...clearMirror, id: generateProjectId(), name: isAlreadyPart ? names[0] : names[1], createdAt: Date.now(), meshData: result.negativeMesh};
    const nextObjects = objectsRef.current.flatMap((item) => (item.id === obj.id ? [part1, part2] : [item]));

    controllerRef.current?.setCutPlaneMode(false);
    controllerRef.current?.setToolMode('select');
    setCutState(null);
    controllerRef.current?.syncObjectsSnapshot(nextObjects, part1.id);
    commitObjects(nextObjects, part1.id);
    recordStep({actionType: 'cut', objectName: axisLabel ? `${obj.name} (eje ${axisLabel.toUpperCase()})` : obj.name, objects: nextObjects, targetId: part1.id});
    if (axisLabel) setModelingNotice(`${obj.name} cortado en eje ${axisLabel.toUpperCase()}`);
  }, [commitInPlaceSlice, commitObjects, controllerRef, objectsRef, recordStep, setCutState, setModelingNotice]);

  const applyCutPlane = useCallback(() => executeCut(), [executeCut]);
  const applyCutByAxis = useCallback((axis: MirrorAxis) => executeCut(axis), [executeCut]);

  return {
    cutSession, clearCutSession, startCutMode, setCutPlaneTool, setCutModeKind,
    toggleCutThrough, undoKnifePoint, applyCutPlane, applyCutByAxis, cancelCutMode,
  };
}
