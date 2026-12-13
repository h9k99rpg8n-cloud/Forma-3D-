import {MutableRefObject, RefObject, useCallback} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';

interface SceneHistoryStepInput {
  actionType: Exclude<HistoryActionType, 'base'>;
  objectName: string;
  objects: SceneObjectRecord[];
  targetId: string | null;
}

interface UseSceneListActionsParams {
  projectId: string;
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  saveFnRef: MutableRefObject<
    (
      projectId: string,
      objects: SceneObjectRecord[],
      selectedObjectId: string | null
    ) => Promise<void>
  >;
  commitObjects: (
    nextObjects: SceneObjectRecord[],
    nextSelectedId: string | null
  ) => void;
  setSelectedObjectId: (id: string | null) => void;
  clearLiveEdits: () => void;
  recordStep: (input: SceneHistoryStepInput) => void;
}

export function useSceneListActions({
  projectId,
  objectsRef,
  selectedIdRef,
  controllerRef,
  saveFnRef,
  commitObjects,
  setSelectedObjectId,
  clearLiveEdits,
  recordStep,
}: UseSceneListActionsParams) {
  const selectFromSceneList = useCallback(
    (objectId: string) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || target.visible === false) return;
      clearLiveEdits();
      selectedIdRef.current = objectId;
      controllerRef.current?.selectObjectById(objectId);
      setSelectedObjectId(objectId);
      void saveFnRef.current(projectId, objectsRef.current, objectId);
    },
    [
      clearLiveEdits,
      controllerRef,
      objectsRef,
      projectId,
      saveFnRef,
      selectedIdRef,
      setSelectedObjectId,
    ]
  );

  const deselectObject = useCallback(() => {
    clearLiveEdits();
    selectedIdRef.current = null;
    controllerRef.current?.selectObjectById(null);
    setSelectedObjectId(null);
    void saveFnRef.current(projectId, objectsRef.current, null);
  }, [
    clearLiveEdits,
    controllerRef,
    objectsRef,
    projectId,
    saveFnRef,
    selectedIdRef,
    setSelectedObjectId,
  ]);

  const renameObject = useCallback(
    (objectId: string, nextName: string) => {
      const cleaned = nextName.trim();
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!cleaned || !target || target.name === cleaned) return;
      controllerRef.current?.renameObjectMesh(objectId, cleaned);
      const nextObjects = objectsRef.current.map((item) =>
        item.id === objectId ? {...item, name: cleaned} : item
      );
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'rename',
        objectName: `${target.name} → ${cleaned}`,
        objects: nextObjects,
        targetId: target.id,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]
  );

  const toggleVisibility = useCallback(
    (objectId: string) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target) return;
      const nextVisible = target.visible === false;
      clearLiveEdits();
      controllerRef.current?.setObjectVisibility(objectId, nextVisible);
      const nextObjects = objectsRef.current.map((item) =>
        item.id === objectId ? {...item, visible: nextVisible} : item
      );
      const nextSelected =
        !nextVisible && selectedIdRef.current === objectId
          ? null
          : selectedIdRef.current;
      commitObjects(nextObjects, nextSelected);
      recordStep({
        actionType: nextVisible ? 'show' : 'hide',
        objectName: target.name,
        objects: nextObjects,
        targetId: target.id,
      });
    },
    [
      clearLiveEdits,
      commitObjects,
      controllerRef,
      objectsRef,
      recordStep,
      selectedIdRef,
    ]
  );

  return {
    selectFromSceneList,
    deselectObject,
    renameObject,
    toggleVisibility,
  };
}
