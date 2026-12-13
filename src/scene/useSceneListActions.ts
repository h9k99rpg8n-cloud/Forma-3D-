import {MutableRefObject, RefObject, useCallback} from 'react';
import {
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {
  isGroupEffectivelyVisible,
  isObjectEffectivelyVisible,
} from './hierarchyMath';
import {SceneEngineController} from './SceneEngine';

interface UseSceneListActionsParams {
  projectId: string;
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  foldersRef: MutableRefObject<SceneFolderRecord[]>;
  groupsRef: MutableRefObject<SceneGroupRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  saveFnRef: MutableRefObject<
    (
      projectId: string,
      objects: SceneObjectRecord[],
      selectedObjectId: string | null
    ) => Promise<void>
  >;
  setSelectedObjectId: (id: string | null) => void;
  setOpenedGroupId: (id: string | null) => void;
  clearLiveEdits: () => void;
}

export function useSceneListActions({
  projectId,
  objectsRef,
  foldersRef,
  groupsRef,
  selectedIdRef,
  controllerRef,
  saveFnRef,
  setSelectedObjectId,
  setOpenedGroupId,
  clearLiveEdits,
}: UseSceneListActionsParams) {
  const selectFromSceneList = useCallback(
    (nodeId: string) => {
      const obj = objectsRef.current.find((item) => item.id === nodeId);
      if (obj) {
        if (!isObjectEffectivelyVisible(obj, foldersRef.current, groupsRef.current)) return;
        const targetGroupId = obj.groupId ?? null;
        setOpenedGroupId(targetGroupId);
        controllerRef.current?.setOpenedGroupId(targetGroupId);
        clearLiveEdits();
        selectedIdRef.current = nodeId;
        controllerRef.current?.selectObjectById(nodeId);
        setSelectedObjectId(nodeId);
        void saveFnRef.current(projectId, objectsRef.current, nodeId);
        return;
      }
      const grp = groupsRef.current.find((g) => g.id === nodeId);
      if (grp && isGroupEffectivelyVisible(grp, foldersRef.current)) {
        setOpenedGroupId(null);
        controllerRef.current?.setOpenedGroupId(null);
        clearLiveEdits();
        selectedIdRef.current = nodeId;
        controllerRef.current?.selectObjectById(nodeId);
        setSelectedObjectId(nodeId);
        void saveFnRef.current(projectId, objectsRef.current, nodeId);
      }
    },
    [
      clearLiveEdits,
      controllerRef,
      foldersRef,
      groupsRef,
      objectsRef,
      projectId,
      saveFnRef,
      selectedIdRef,
      setOpenedGroupId,
      setSelectedObjectId,
    ]
  );

  const deselectObject = useCallback(() => {
    clearLiveEdits();
    selectedIdRef.current = null;
    controllerRef.current?.selectObjectById(null);
    setSelectedObjectId(null);
    void saveFnRef.current(projectId, objectsRef.current, null);
  }, [clearLiveEdits, controllerRef, objectsRef, projectId, saveFnRef, selectedIdRef, setSelectedObjectId]);

  return {selectFromSceneList, deselectObject};
}
