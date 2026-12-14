import {MutableRefObject, RefObject, useCallback} from 'react';
import {SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';
import {
  applyTextPropsUpdate,
  buildNewTextRecord,
  isTextKind,
  resolveTextProps,
  sanitizeTextPropsPatch,
  TextPropsPatch,
} from './textCatalog';

export function useSceneTextActions(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (next: SceneObjectRecord[], nextSelectedId: string | null) => void;
  clearLiveEdits: () => void;
  setLiveTextProps: (
    updater:
      | {id: string; patch: TextPropsPatch}
      | null
      | ((prev: {id: string; patch: TextPropsPatch} | null) => {id: string; patch: TextPropsPatch} | null)
  ) => void;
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
    clearLiveEdits,
    setLiveTextProps,
    recordStep,
  } = params;

  const addText3d = useCallback(() => {
    const record = buildNewTextRecord(objectsRef.current);
    const nextObjects = [...objectsRef.current, record];
    clearLiveEdits();
    commitObjects(nextObjects, record.id);
    controllerRef.current?.addTextMesh(record, true);
    recordStep({
      actionType: 'add',
      objectName: record.name,
      objects: nextObjects,
      targetId: record.id,
    });
  }, [clearLiveEdits, commitObjects, controllerRef, objectsRef, recordStep]);

  const previewTextProps = useCallback(
    (objectId: string, patch: TextPropsPatch) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || !isTextKind(target.kind)) return;
      controllerRef.current?.setTextProps(objectId, patch);
      setLiveTextProps((prev) => ({
        id: objectId,
        patch: prev?.id === objectId ? {...prev.patch, ...patch} : patch,
      }));
    },
    [controllerRef, objectsRef, setLiveTextProps]
  );

  const commitTextProps = useCallback(
    (objectId: string, patch: TextPropsPatch) => {
      setLiveTextProps(null);
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || !isTextKind(target.kind)) return;

      const prevResolved = resolveTextProps(target);
      const cleanPatch = sanitizeTextPropsPatch(patch);
      const nextObjects = applyTextPropsUpdate(objectsRef.current, objectId, cleanPatch);
      const updated = nextObjects.find((item) => item.id === objectId);
      if (!updated) return;
      const nextResolved = resolveTextProps(updated);

      controllerRef.current?.setTextProps(objectId, nextResolved);

      const changed =
        prevResolved.textContent !== nextResolved.textContent ||
        Math.abs(prevResolved.textSize - nextResolved.textSize) > 1e-4 ||
        Math.abs(prevResolved.textDepth - nextResolved.textDepth) > 1e-4 ||
        Math.abs(prevResolved.textAngleDeg - nextResolved.textAngleDeg) > 1e-3 ||
        prevResolved.textFontWeight !== nextResolved.textFontWeight ||
        Math.abs(prevResolved.textLetterSpacing - nextResolved.textLetterSpacing) > 1e-4;
      if (!changed) return;

      commitObjects(nextObjects, selectedIdRef.current);
      const label =
        'textContent' in cleanPatch
          ? `Texto de ${target.name}`
          : 'textFontWeight' in cleanPatch
            ? `Estilo de ${target.name}`
            : 'textLetterSpacing' in cleanPatch
              ? `Espaciado de ${target.name}`
              : 'textAngleDeg' in cleanPatch
                ? `Ángulo de ${target.name}`
                : `Medidas de ${target.name}`;
      recordStep({
        actionType: 'text_props',
        objectName: label,
        objects: nextObjects,
        targetId: objectId,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setLiveTextProps]
  );

  return {addText3d, previewTextProps, commitTextProps};
}
