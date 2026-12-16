import {MutableRefObject, RefObject, useCallback, useEffect, useRef} from 'react';
import {
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {didObjectTransformChange, HistoryActionType} from './historyCommands';
import {isRadiusScalableKind} from './sceneCameraCatalog';
import {
  applyTransformPayload,
  buildTransformPayloadForGroup,
} from './sceneObjectUpdates';
import {SceneEngineController} from './SceneEngine';
import {ObjectTransformPayload} from './transformController';
import {DEFAULT_LIGHT_RADIUS} from './transformMath';

export function useSceneTransformOps(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  foldersRef: MutableRefObject<SceneFolderRecord[]>;
  groupsRef: MutableRefObject<SceneGroupRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  setLiveTransform: (payload: ObjectTransformPayload | null) => void;
  setGroups: (groups: SceneGroupRecord[]) => void;
  commitObjects: (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => void;
  commitFullState: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    nextSelectedId: string | null
  ) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    folders?: SceneFolderRecord[];
    groups?: SceneGroupRecord[];
    targetId: string | null;
  }) => void;
}) {
  const {
    objectsRef,
    foldersRef,
    groupsRef,
    selectedIdRef,
    controllerRef,
    setLiveTransform,
    setGroups,
    commitObjects,
    commitFullState,
    recordStep,
  } = params;

  const liveRafRef = useRef<number>(0);
  const pendingLiveRef = useRef<ObjectTransformPayload | null>(null);

  useEffect(
    () => () => {
      if (liveRafRef.current) window.cancelAnimationFrame(liveRafRef.current);
    },
    []
  );

  const previewTransformLive = useCallback(
    (payload: ObjectTransformPayload) => {
      pendingLiveRef.current = payload;
      if (liveRafRef.current) return;
      liveRafRef.current = window.requestAnimationFrame(() => {
        liveRafRef.current = 0;
        const latest = pendingLiveRef.current;
        if (latest) setLiveTransform(latest);
      });
    },
    [setLiveTransform]
  );

  const commitTransform = useCallback(
    (payload: ObjectTransformPayload) => {
      pendingLiveRef.current = null;
      if (liveRafRef.current) {
        window.cancelAnimationFrame(liveRafRef.current);
        liveRafRef.current = 0;
      }
      setLiveTransform(null);
      const targetObj = objectsRef.current.find((item) => item.id === payload.id);
      if (targetObj) {
        if (!didObjectTransformChange(targetObj, payload)) {
          controllerRef.current?.previewObjectTransform(
            targetObj.id,
            targetObj.position,
            targetObj.rotation ?? [0, 0, 0],
            targetObj.scale ?? [1, 1, 1]
          );
          return;
        }
        const nextObjects = applyTransformPayload(objectsRef.current, payload);
        commitObjects(nextObjects, selectedIdRef.current);
        recordStep({
          actionType: payload.mode,
          objectName: targetObj.name,
          objects: nextObjects,
          targetId: targetObj.id,
        });
        return;
      }

      const targetGrp = groupsRef.current.find((g) => g.id === payload.id);
      if (!targetGrp) return;
      if (!didObjectTransformChange(targetGrp, payload)) {
        controllerRef.current?.previewObjectTransform(
          targetGrp.id,
          targetGrp.position,
          targetGrp.rotation ?? [0, 0, 0],
          targetGrp.scale ?? [1, 1, 1]
        );
        return;
      }
      const nextGroups = groupsRef.current.map((g) =>
        g.id === targetGrp.id
          ? {
              ...g,
              position: [...payload.position] as [number, number, number],
              rotation: [...payload.rotation] as [number, number, number],
              scale: [...payload.scale] as [number, number, number],
            }
          : g
      );
      setGroups(nextGroups);
      commitFullState(objectsRef.current, foldersRef.current, nextGroups, selectedIdRef.current);
      recordStep({
        actionType: payload.mode,
        objectName: targetGrp.name,
        objects: objectsRef.current,
        groups: nextGroups,
        targetId: targetGrp.id,
      });
    },
    [
      commitFullState,
      commitObjects,
      controllerRef,
      foldersRef,
      groupsRef,
      objectsRef,
      recordStep,
      selectedIdRef,
      setGroups,
      setLiveTransform,
    ]
  );

  const previewNumericTransform = useCallback(
    (
      id: string,
      pos: [number, number, number],
      rot: [number, number, number],
      scale: [number, number, number]
    ) => {
      controllerRef.current?.previewObjectTransform(id, pos, rot, scale);
      setLiveTransform({id, mode: 'move', position: pos, rotation: rot, scale});
    },
    [controllerRef, setLiveTransform]
  );

  const commitNumericTransform = useCallback(
    (id: string, mode: 'move' | 'rotate' | 'scale', nextValues: [number, number, number]) => {
      const targetObj = objectsRef.current.find((item) => item.id === id);
      const targetGrp = targetObj ? null : groupsRef.current.find((g) => g.id === id);
      const target = targetObj ?? targetGrp;
      if (!target) return;
      const payload = buildTransformPayloadForGroup(target as SceneObjectRecord, mode, nextValues);
      controllerRef.current?.previewObjectTransform(
        id,
        payload.position,
        payload.rotation,
        payload.scale
      );
      commitTransform(payload);
    },
    [commitTransform, controllerRef, groupsRef, objectsRef]
  );

  const resetTransformGroup = useCallback(
    (id: string, mode: 'move' | 'rotate' | 'scale') => {
      const target = objectsRef.current.find((item) => item.id === id);
      const isRadiusRig = target ? isRadiusScalableKind(target.kind) : false;
      const defaults: [number, number, number] =
        mode === 'scale'
          ? (isRadiusRig ? [DEFAULT_LIGHT_RADIUS, DEFAULT_LIGHT_RADIUS, DEFAULT_LIGHT_RADIUS] : [1, 1, 1])
          : [0, 0, 0];
      commitNumericTransform(id, mode, defaults);
    },
    [commitNumericTransform, objectsRef]
  );

  return {
    previewTransformLive,
    commitTransform,
    previewNumericTransform,
    commitNumericTransform,
    resetTransformGroup,
  };
}
