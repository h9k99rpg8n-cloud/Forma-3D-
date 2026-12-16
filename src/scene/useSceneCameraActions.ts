import {MutableRefObject, RefObject, useCallback} from 'react';
import {DelkaFilterId, SceneObjectRecord} from '../types/forma';
import {getDelkaFilterLabel, normalizeDelkaFilterId} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {applyCameraFilterUpdate, buildNewCameraRecord, isCameraKind} from './sceneCameraCatalog';
import {SceneEngineController} from './SceneEngine';

interface UseSceneCameraActionsParams {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => void;
  clearLiveEdits: () => void;
  recordStep: (input: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}

export function useSceneCameraActions({
  objectsRef,
  selectedIdRef,
  controllerRef,
  commitObjects,
  clearLiveEdits,
  recordStep,
}: UseSceneCameraActionsParams) {
  const addCamera = useCallback(() => {
    const record = buildNewCameraRecord(objectsRef.current);
    const nextObjects = [...objectsRef.current, record];
    clearLiveEdits();
    commitObjects(nextObjects, record.id);
    controllerRef.current?.addCameraRig(record, true);
    recordStep({
      actionType: 'add',
      objectName: record.name,
      objects: nextObjects,
      targetId: record.id,
    });
  }, [clearLiveEdits, commitObjects, controllerRef, objectsRef, recordStep]);

  const setCameraFilter = useCallback(
    (objectId: string, filterId: DelkaFilterId) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || !isCameraKind(target.kind)) return;
      const clean = normalizeDelkaFilterId(filterId);
      if (normalizeDelkaFilterId(target.cameraFilter) === clean) return;
      controllerRef.current?.setCameraFilter(objectId, clean);
      const nextObjects = applyCameraFilterUpdate(objectsRef.current, objectId, clean);
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'delka_filter',
        objectName: `${target.name} · ${getDelkaFilterLabel(clean)}`,
        objects: nextObjects,
        targetId: target.id,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]
  );

  return {addCamera, setCameraFilter};
}
