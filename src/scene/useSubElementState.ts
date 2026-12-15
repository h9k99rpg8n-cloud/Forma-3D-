import {RefObject, useCallback, useState} from 'react';
import {
  EditableMeshData,
  SceneObjectRecord,
  SelectionSubMode,
  SubElementTarget,
  SubTransformPayload,
  TransformToolMode,
} from '../types/forma';
import {createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {isTextKind} from './textCatalog';

export interface SubStripValues {
  move: [number, number, number];
  rotate: [number, number, number];
  scale: [number, number, number];
}

function subModeNoun(subMode: Exclude<SelectionSubMode, 'object'>): string {
  return subMode === 'face' ? 'cara' : subMode === 'edge' ? 'arista' : 'vértice';
}

function verticesChanged(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return true;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.abs(a[i] - b[i]) > 1e-5) return true;
  }
  return false;
}

export function useSubElementState(params: {
  objectsRef: RefObject<SceneObjectRecord[]>;
  selectedIdRef: RefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (
    nextObjects: SceneObjectRecord[],
    nextSelectedId: string | null
  ) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}) {
  const {objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep} = params;

  const [subTarget, setSubTarget] = useState<SubElementTarget | null>(null);
  const [subValues, setSubValues] = useState<SubStripValues | null>(null);

  const handleSubSelectChange = useCallback(
    (target: SubElementTarget | null, centroid: [number, number, number] | null) => {
      setSubTarget(target);
      if (target && centroid) {
        setSubValues({
          move: [...centroid] as [number, number, number],
          rotate: [0, 0, 0],
          scale: [1, 1, 1],
        });
      } else {
        setSubValues(null);
      }
    },
    []
  );

  const previewSubTransformLive = useCallback((payload: SubTransformPayload) => {
    setSubValues((prev) => ({
      move:
        payload.mode === 'move'
          ? payload.centroid
          : prev?.move ?? payload.centroid,
      rotate: payload.mode === 'rotate' ? payload.delta : [0, 0, 0],
      scale: payload.mode === 'scale' ? payload.delta : [1, 1, 1],
    }));
  }, []);

  const commitSubTransform = useCallback(
    (payload: SubTransformPayload) => {
      const targetObj = objectsRef.current.find((item) => item.id === payload.objectId);
      if (!targetObj || isLightKind(targetObj.kind) || isDelkaKind(targetObj.kind) || isTextKind(targetObj.kind)) return;
      const prevVerts =
        targetObj.meshData?.vertices ??
        createDefaultEditableMesh(targetObj.kind, targetObj.segments).vertices;
      setSubValues({
        move: [...payload.centroid] as [number, number, number],
        rotate: [0, 0, 0],
        scale: [1, 1, 1],
      });
      if (!verticesChanged(prevVerts, payload.meshData.vertices)) return;
      const nextObjects = applySubTransformMeshUpdate(
        objectsRef.current,
        payload.objectId,
        payload.meshData as EditableMeshData
      );
      commitObjects(nextObjects, selectedIdRef.current);
      const actionType: Exclude<HistoryActionType, 'base'> =
        payload.mode === 'move'
          ? 'sub_move'
          : payload.mode === 'rotate'
            ? 'sub_rotate'
            : 'sub_scale';
      recordStep({
        actionType,
        objectName: `${subModeNoun(payload.subMode)} de ${targetObj.name}`,
        objects: nextObjects,
        targetId: targetObj.id,
      });
    },
    [commitObjects, objectsRef, recordStep, selectedIdRef]
  );

  const previewNumericSubTransform = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>, values: [number, number, number]) => {
      controllerRef.current?.previewSubTransform(mode, values);
    },
    [controllerRef]
  );

  const commitNumericSubTransform = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>, values: [number, number, number]) => {
      controllerRef.current?.commitSubTransform(mode, values);
    },
    [controllerRef]
  );

  const resetSubTransformGroup = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>) => {
      const defaults: [number, number, number] =
        mode === 'scale' ? [1, 1, 1] : [0, 0, 0];
      controllerRef.current?.commitSubTransform(mode, defaults);
    },
    [controllerRef]
  );

  const clearSubUi = useCallback(() => {
    setSubTarget(null);
    setSubValues(null);
  }, []);

  return {
    subTarget,
    subValues,
    handleSubSelectChange,
    previewSubTransformLive,
    commitSubTransform,
    previewNumericSubTransform,
    commitNumericSubTransform,
    resetSubTransformGroup,
    clearSubUi,
  };
}
