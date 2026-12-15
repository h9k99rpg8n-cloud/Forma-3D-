import {RefObject, useCallback, useRef, useState} from 'react';
import {generateProjectId} from '../projects/projectService';
import {EditableMeshData, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {bisectEditableMesh} from './meshBisect';
import {SceneEngineController} from './SceneEngine';
import {isTextKind} from './textCatalog';

export interface CutModeSession {
  objectId: string;
  objectName: string;
  tool: 'move' | 'rotate';
}

function generateCutPartNames(
  targetName: string,
  existingObjects: SceneObjectRecord[],
  count: 1 | 2
): string[] {
  const match = targetName.match(/^(.*?)\s+parte\s+(\d+)$/i);
  const baseName = match ? match[1].trim() : targetName.trim();
  const used = new Set(existingObjects.map((item) => item.name.toLowerCase()));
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

export function useCutPlaneActions(params: {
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
  clearSubSessions: () => void;
  clearMirrorSession?: () => void;
}) {
  const {
    objectsRef, selectedIdRef, controllerRef,
    commitObjects, recordStep, setModelingNotice, clearSubSessions, clearMirrorSession,
  } = params;

  const [cutSession, setCutSession] = useState<CutModeSession | null>(null);
  const cutSessionRef = useRef<CutModeSession | null>(null);

  const setCutState = useCallback((next: CutModeSession | null) => {
    cutSessionRef.current = next;
    setCutSession(next);
  }, []);

  const clearCutSession = useCallback(() => {
    if (!cutSessionRef.current) return;
    cutSessionRef.current = null;
    setCutSession(null);
    controllerRef.current?.setCutPlaneMode(false);
  }, [controllerRef]);

  const startCutMode = useCallback(() => {
    const id = selectedIdRef.current;
    const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
    if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || isTextKind(obj.kind) || obj.visible === false) return;
    clearSubSessions();
    clearMirrorSession?.();
    controllerRef.current?.setCutPlaneMode(true, 'move');
    setCutState({objectId: obj.id, objectName: obj.name, tool: 'move'});
  }, [clearMirrorSession, clearSubSessions, controllerRef, objectsRef, selectedIdRef, setCutState]);

  const setCutPlaneTool = useCallback(
    (tool: 'move' | 'rotate') => {
      if (!cutSessionRef.current) return;
      setCutState({...cutSessionRef.current, tool});
      controllerRef.current?.setToolMode(tool);
    },
    [controllerRef, setCutState]
  );

  const cancelCutMode = useCallback(() => {
    if (!cutSessionRef.current) return;
    setCutState(null);
    controllerRef.current?.setCutPlaneMode(false);
    controllerRef.current?.setToolMode('select');
  }, [controllerRef, setCutState]);

  const applyCutPlane = useCallback(() => {
    const activeCut = cutSessionRef.current;
    if (!activeCut) return;
    const obj = objectsRef.current.find((item) => item.id === activeCut.objectId);
    const plane = obj ? controllerRef.current?.getCutPlaneLocalData(obj.id) : null;
    const sourceMesh: EditableMeshData | null =
      obj && !isLightKind(obj.kind) && !isDelkaKind(obj.kind) && !isTextKind(obj.kind)
        ? obj.meshData
          ? cloneEditableMeshData(obj.meshData)
          : createDefaultEditableMesh(obj.kind, obj.segments)
        : null;
    if (!obj || !plane || !sourceMesh) return;

    const result = bisectEditableMesh(sourceMesh, plane.point, plane.normal);
    if (!result.didSplit) {
      setModelingNotice(result.reason);
      return;
    }

    const isAlreadyPart = /^(.*?)\s+parte\s+\d+$/i.test(obj.name);
    const names = generateCutPartNames(obj.name, objectsRef.current, isAlreadyPart ? 1 : 2);
    const part1: SceneObjectRecord = {
      ...obj,
      name: isAlreadyPart ? obj.name : names[0],
      meshData: result.positiveMesh,
    };
    const part2: SceneObjectRecord = {
      ...obj,
      id: generateProjectId(),
      name: isAlreadyPart ? names[0] : names[1],
      createdAt: Date.now(),
      meshData: result.negativeMesh,
    };

    const nextObjects: SceneObjectRecord[] = [];
    for (const item of objectsRef.current) {
      if (item.id === obj.id) nextObjects.push(part1, part2);
      else nextObjects.push(item);
    }

    controllerRef.current?.setCutPlaneMode(false);
    controllerRef.current?.setToolMode('select');
    setCutState(null);
    controllerRef.current?.syncObjectsSnapshot(nextObjects, part1.id);
    commitObjects(nextObjects, part1.id);
    recordStep({
      actionType: 'cut',
      objectName: obj.name,
      objects: nextObjects,
      targetId: part1.id,
    });
  }, [commitObjects, controllerRef, objectsRef, recordStep, setCutState, setModelingNotice]);

  return {
    cutSession,
    clearCutSession,
    startCutMode,
    setCutPlaneTool,
    applyCutPlane,
    cancelCutMode,
  };
}
