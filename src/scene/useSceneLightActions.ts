import {MutableRefObject, RefObject, useCallback} from 'react';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {clampColorTempK} from './colorTemperature';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';
import {
  applyColorToObjects,
  applyLightColorTempToObjects,
  applyLightPropsUpdate,
  buildNewLightRecord,
  LightPropsPatch,
  sanitizeLightPropsPatch,
} from './sceneObjectUpdates';
import {normalizeHexColor} from './transformMath';

interface UseSceneLightActionsParams {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (
    nextObjects: SceneObjectRecord[],
    nextSelectedId: string | null
  ) => void;
  clearLiveEdits: () => void;
  setLiveColor: (val: {id: string; color: string} | null) => void;
  setLiveLightProps: (val: {id: string; patch: LightPropsPatch} | null) => void;
  recordStep: (input: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}

export function useSceneLightActions({
  objectsRef,
  selectedIdRef,
  controllerRef,
  commitObjects,
  clearLiveEdits,
  setLiveColor,
  setLiveLightProps,
  recordStep,
}: UseSceneLightActionsParams) {
  const addLight = useCallback(
    (kind: LightKind) => {
      const record = buildNewLightRecord(kind, objectsRef.current);
      const nextObjects = [...objectsRef.current, record];
      clearLiveEdits();
      commitObjects(nextObjects, record.id);
      controllerRef.current?.addLightRig(record, true);
      recordStep({
        actionType: 'add',
        objectName: record.name,
        objects: nextObjects,
        targetId: record.id,
      });
    },
    [clearLiveEdits, commitObjects, controllerRef, objectsRef, recordStep]
  );

  const previewLightProps = useCallback(
    (objectId: string, patch: LightPropsPatch) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target) return;
      const clean = sanitizeLightPropsPatch(target, patch);
      if (Object.keys(clean).length === 0) return;
      controllerRef.current?.setLightProps(objectId, clean);
      setLiveLightProps({id: objectId, patch: clean});
    },
    [controllerRef, objectsRef, setLiveLightProps]
  );

  const commitLightProps = useCallback(
    (objectId: string, patch: LightPropsPatch) => {
      setLiveLightProps(null);
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target) return;
      const clean = sanitizeLightPropsPatch(target, patch);
      const changed = Object.entries(clean).some(
        ([k, v]) => target[k as keyof SceneObjectRecord] !== v
      );
      if (!changed) return;
      controllerRef.current?.setLightProps(objectId, clean);
      const nextObjects = applyLightPropsUpdate(objectsRef.current, objectId, clean);
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'light_props',
        objectName: target.name,
        objects: nextObjects,
        targetId: target.id,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setLiveLightProps]
  );

  const previewColor = useCallback(
    (objectId: string, hex: string) => {
      const normalized = normalizeHexColor(hex);
      controllerRef.current?.setObjectColor(objectId, normalized);
      setLiveColor({id: objectId, color: normalized});
    },
    [controllerRef, setLiveColor]
  );

  const commitColor = useCallback(
    (objectId: string, nextHex: string) => {
      setLiveColor(null);
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target) return;
      const normalized = normalizeHexColor(nextHex);
      if (normalizeHexColor(target.color) === normalized) {
        return;
      }
      controllerRef.current?.setObjectColor(objectId, normalized);
      const nextObjects = applyColorToObjects(objectsRef.current, objectId, normalized);
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'color',
        objectName: target.name,
        objects: nextObjects,
        targetId: target.id,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setLiveColor]
  );

  const previewColorTemp = useCallback(
    (objectId: string, kelvin: number | undefined) => {
      const cleanK =
        typeof kelvin === 'number' ? clampColorTempK(kelvin) : undefined;
      controllerRef.current?.setLightProps(objectId, {colorTemperatureK: cleanK});
      setLiveLightProps({id: objectId, patch: {colorTemperatureK: cleanK}});
    },
    [controllerRef, setLiveLightProps]
  );

  const commitColorTemp = useCallback(
    (objectId: string, kelvin: number | undefined) => {
      setLiveLightProps(null);
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target) return;
      const cleanK =
        typeof kelvin === 'number' ? clampColorTempK(kelvin) : undefined;
      if (target.colorTemperatureK === cleanK) {
        return;
      }
      controllerRef.current?.setLightProps(objectId, {colorTemperatureK: cleanK});
      const nextObjects = applyLightColorTempToObjects(
        objectsRef.current,
        objectId,
        cleanK
      );
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'light_props',
        objectName: cleanK ? `${target.name} (${cleanK}K)` : `${target.name} (sin K)`,
        objects: nextObjects,
        targetId: target.id,
      });
    },
    [
      commitObjects,
      controllerRef,
      objectsRef,
      recordStep,
      selectedIdRef,
      setLiveLightProps,
    ]
  );

  return {
    addLight,
    previewLightProps,
    commitLightProps,
    previewColor,
    commitColor,
    previewColorTemp,
    commitColorTemp,
  };
}
