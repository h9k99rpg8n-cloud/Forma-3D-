import {MutableRefObject, RefObject, useCallback} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {isCameraKind} from './sceneCameraCatalog';
import {SceneEngineController} from './SceneEngine';
import {applyMaterialSurfaceUpdate, MaterialSurfacePatch} from './sceneObjectUpdates';

export function useSceneMaterialPropsActions(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (next: SceneObjectRecord[], nextSelectedId: string | null) => void;
  setLiveSurfaceProps: (next: {id: string; patch: MaterialSurfacePatch} | null) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}) {
  const {
    objectsRef,
    selectedIdRef,
    controllerRef,
    commitObjects,
    setLiveSurfaceProps,
    recordStep,
  } = params;

  const previewSurfaceProps = useCallback(
    (objectId: string, patch: MaterialSurfacePatch) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || isLightKind(target.kind) || isDelkaKind(target.kind) || isCameraKind(target.kind)) return;
      controllerRef.current?.setObjectSurfaceProps(objectId, patch);
      setLiveSurfaceProps({id: objectId, patch});
    },
    [controllerRef, objectsRef, setLiveSurfaceProps]
  );

  const commitSurfaceProps = useCallback(
    (objectId: string, patch: MaterialSurfacePatch) => {
      setLiveSurfaceProps(null);
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || isLightKind(target.kind) || isDelkaKind(target.kind) || isCameraKind(target.kind)) return;
      const nextObjects = applyMaterialSurfaceUpdate(objectsRef.current, objectId, patch);
      const updatedTarget = nextObjects.find((item) => item.id === objectId);
      if (!updatedTarget) return;

      controllerRef.current?.setObjectSurfaceProps(objectId, {
        roughness: updatedTarget.roughness,
        opacity: updatedTarget.opacity,
        emissiveIntensity: updatedTarget.emissiveIntensity,
        emissiveColor: updatedTarget.emissiveColor,
      });

      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'material_props',
        objectName: target.name,
        objects: nextObjects,
        targetId: objectId,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setLiveSurfaceProps]
  );

  return {previewSurfaceProps, commitSurfaceProps};
}
