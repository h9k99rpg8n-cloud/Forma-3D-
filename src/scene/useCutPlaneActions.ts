import {RefObject, useCallback, useState} from 'react';
import {generateProjectId} from '../projects/projectService';
import {EditableMeshData, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {bisectEditableMesh} from './meshBisect';
import {SceneEngineController} from './SceneEngine';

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
}) {
  const {
    objectsRef, selectedIdRef, controllerRef,
    commitObjects, recordStep, setModelingNotice, clearSubSessions,
  } = params;

  const [cutSession, setCutSession] = useState<CutModeSession | null>(null);

  const startCutMode = useCallback(() => {
    const id = selectedIdRef.current;
    const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
    if (!obj || isLightKind(obj.kind) || isDelkaKind(obj.kind) || obj.visible === false) return;
    clearSubSessions();
    controllerRef.current?.setCutPlaneMode(true, 'move');
    setCutSession({objectId: obj.id, objectName: obj.name, tool: 'move'});
  }, [clearSubSessions, controllerRef, objectsRef, selectedIdRef]);

  const setCutPlaneTool = useCallback(
    (tool: 'move' | 'rotate') => {
      setCutSession((prev) => (prev ? {...prev, tool} : null));
      controllerRef.current?.setToolMode(tool);
    },
    [controllerRef]
  );

  const cancelCutMode = useCallback(() => {
    setCutSession((prev) => {
      if (!prev) return null;
      controllerRef.current?.setCutPlaneMode(false);
      controllerRef.current?.setToolMode('select');
      return null;
    });
  }, [controllerRef]);

  const applyCutPlane = useCallback(() => {
    if (!cutSession) return;
    const obj = objectsRef.current.find((item) => item.id === cutSession.objectId);
    const plane = obj ? controllerRef.current?.getCutPlaneLocalData(obj.id) : null;
    const sourceMesh: EditableMeshData | null =
      obj && !isLightKind(obj.kind) && !isDelkaKind(obj.kind)
        ? obj.meshData
          ? cloneEditableMeshData(obj.meshData)
          : createDefaultEditableMesh(obj.kind)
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
    setCutSession(null);
    controllerRef.current?.syncObjectsSnapshot(nextObjects, part1.id);
    commitObjects(nextObjects, part1.id);
    recordStep({
      actionType: 'cut',
      objectName: obj.name,
      objects: nextObjects,
      targetId: part1.id,
    });
  }, [commitObjects, controllerRef, cutSession, objectsRef, recordStep, setModelingNotice]);

  return {cutSession, setCutSession, startCutMode, setCutPlaneTool, applyCutPlane, cancelCutMode};
}
