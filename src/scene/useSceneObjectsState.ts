import {RefObject, useCallback, useMemo, useRef, useState} from 'react';
import {PrimitiveKind, SceneObjectRecord, SkySettings} from '../types/forma';
import {didObjectTransformChange, HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {
  applyTransformPayload,
  buildNewPrimitiveRecord,
  buildTransformPayloadForGroup,
  LightPropsPatch,
  mergeLiveObjectState,
} from './sceneObjectUpdates';
import {SceneEngineController} from './SceneEngine';
import {ObjectTransformPayload} from './transformController';
import {useSceneHistoryBridge} from './useSceneHistoryBridge';
import {useSceneLightActions} from './useSceneLightActions';
import {useSceneListActions} from './useSceneListActions';
import {useSceneModelingActions} from './useSceneModelingActions';
import {useSceneTextureActions} from './useSceneTextureActions';
import {useSkyState} from './useSkyState';
import {useSubElementState} from './useSubElementState';

export function useSceneObjectsState(params: {
  projectId: string;
  initialProjectObjects: SceneObjectRecord[] | undefined;
  initialSelectedObjectId: string | null | undefined;
  initialProjectSky: SkySettings | undefined;
  controllerRef: RefObject<SceneEngineController | null>;
  onSaveProjectObjects: (
    projectId: string,
    objects: SceneObjectRecord[],
    selectedObjectId: string | null,
    sky?: SkySettings
  ) => Promise<void>;
}) {
  const {
    projectId, initialProjectObjects, initialSelectedObjectId,
    initialProjectSky, controllerRef, onSaveProjectObjects,
  } = params;
  const initial = initialProjectObjects ?? [];
  const validInitialSelected =
    initialSelectedObjectId &&
    initial.some((item) => item.id === initialSelectedObjectId && item.visible !== false)
      ? initialSelectedObjectId
      : null;

  const objectsRef = useRef<SceneObjectRecord[]>(initial);
  const initialObjectsRef = useRef<SceneObjectRecord[]>(initial);
  const initialSelectedRef = useRef<string | null>(validInitialSelected);
  const selectedIdRef = useRef<string | null>(validInitialSelected);
  const saveFnRef = useRef(onSaveProjectObjects);
  saveFnRef.current = onSaveProjectObjects;
  const recordStepRef = useRef<
    (step: {
      actionType: Exclude<HistoryActionType, 'base'>;
      objectName: string;
      objects: SceneObjectRecord[];
      targetId: string | null;
      sky?: SkySettings;
    }) => void
  >(() => {});

  const [objects, setObjects] = useState<SceneObjectRecord[]>(initial);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(validInitialSelected);
  const [liveTransform, setLiveTransform] = useState<ObjectTransformPayload | null>(null);
  const [liveColor, setLiveColor] = useState<{id: string; color: string} | null>(null);
  const [liveLightProps, setLiveLightProps] = useState<{id: string; patch: LightPropsPatch} | null>(null);

  const clearLiveEdits = useCallback(() => {
    setLiveTransform(null);
    setLiveColor(null);
    setLiveLightProps(null);
  }, []);

  const skyState = useSkyState({
    projectId, initialProjectSky, objectsRef, selectedIdRef, controllerRef, saveFnRef, recordStepRef,
  });

  const commitObjects = useCallback(
    (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => {
      objectsRef.current = nextObjects;
      selectedIdRef.current = nextSelectedId;
      setObjects(nextObjects);
      setSelectedObjectId(nextSelectedId);
      void saveFnRef.current(projectId, nextObjects, nextSelectedId, skyState.skyRef.current);
    },
    [projectId, skyState.skyRef]
  );

  const handleViewportSelect = useCallback(
    (nextId: string | null) => {
      if (selectedIdRef.current === nextId) return;
      selectedIdRef.current = nextId;
      clearLiveEdits();
      setSelectedObjectId(nextId);
      void saveFnRef.current(projectId, objectsRef.current, nextId, skyState.skyRef.current);
    },
    [clearLiveEdits, projectId, skyState.skyRef]
  );

  const clearModelingRef = useRef<() => void>(() => {});
  const handleApplyHistorySnapshot = useCallback(
    (nextObjects: SceneObjectRecord[], preferredSelectedId: string | null, nextSky: SkySettings) => {
      clearLiveEdits();
      clearModelingRef.current();
      const resolvedId = controllerRef.current?.syncObjectsSnapshot(nextObjects, preferredSelectedId) ?? null;
      skyState.applySkyFromHistory(nextSky);
      objectsRef.current = nextObjects;
      selectedIdRef.current = resolvedId;
      setObjects(nextObjects);
      setSelectedObjectId(resolvedId);
      void saveFnRef.current(projectId, nextObjects, resolvedId, nextSky);
    },
    [clearLiveEdits, controllerRef, projectId, skyState]
  );

  const history = useSceneHistoryBridge({
    initialObjects: initial,
    initialSky: skyState.initialSkyRef.current,
    getCurrentSky: () => skyState.skyRef.current,
    onApplySnapshot: handleApplyHistorySnapshot,
  });
  recordStepRef.current = history.recordStep;

  const addPrimitive = useCallback(
    (kind: PrimitiveKind) => {
      const record = buildNewPrimitiveRecord(kind, objectsRef.current);
      const nextObjects = [...objectsRef.current, record];
      clearLiveEdits();
      commitObjects(nextObjects, record.id);
      controllerRef.current?.addPrimitiveMesh(record, true);
      history.recordStep({actionType: 'add', objectName: record.name, objects: nextObjects, targetId: record.id});
    },
    [clearLiveEdits, commitObjects, controllerRef, history]
  );

  const {
    addLight, previewLightProps, commitLightProps,
    previewColor, commitColor, previewColorTemp, commitColorTemp,
  } = useSceneLightActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, clearLiveEdits,
    setLiveColor, setLiveLightProps, recordStep: history.recordStep,
  });

  const textureActions = useSceneTextureActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep: history.recordStep,
  });

  const subState = useSubElementState({
    objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep: history.recordStep,
  });

  const modeling = useSceneModelingActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep: history.recordStep,
  });
  clearModelingRef.current = modeling.clearAllModelingSessions;

  const handleSubSelectChangeWithMerge = useCallback(
    (target: Parameters<typeof subState.handleSubSelectChange>[0], centroid: Parameters<typeof subState.handleSubSelectChange>[1]) => {
      if (modeling.mergeSession && target?.type === 'vertex') {
        if (target.vertexIndex !== modeling.mergeSession.sourceIndex) {
          modeling.executeMergeWithTarget(target.vertexIndex);
          return;
        }
      }
      subState.handleSubSelectChange(target, centroid);
    },
    [modeling, subState]
  );

  const previewTransformLive = useCallback((payload: ObjectTransformPayload) => {
    setLiveTransform(payload);
  }, []);

  const commitTransform = useCallback(
    (payload: ObjectTransformPayload) => {
      setLiveTransform(null);
      const target = objectsRef.current.find((item) => item.id === payload.id);
      if (!target || !didObjectTransformChange(target, payload)) {
        if (target) {
          controllerRef.current?.previewObjectTransform(
            target.id, target.position, target.rotation ?? [0, 0, 0], target.scale ?? [1, 1, 1]
          );
        }
        return;
      }
      const nextObjects = applyTransformPayload(objectsRef.current, payload);
      commitObjects(nextObjects, selectedIdRef.current);
      history.recordStep({actionType: payload.mode, objectName: target.name, objects: nextObjects, targetId: target.id});
    },
    [commitObjects, controllerRef, history]
  );

  const previewNumericTransform = useCallback(
    (id: string, pos: [number, number, number], rot: [number, number, number], scale: [number, number, number]) => {
      controllerRef.current?.previewObjectTransform(id, pos, rot, scale);
      setLiveTransform({id, mode: 'move', position: pos, rotation: rot, scale});
    },
    [controllerRef]
  );

  const commitNumericTransform = useCallback(
    (objectId: string, mode: 'move' | 'rotate' | 'scale', nextValues: [number, number, number]) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target) return;
      const payload = buildTransformPayloadForGroup(target, mode, nextValues);
      controllerRef.current?.previewObjectTransform(objectId, payload.position, payload.rotation, payload.scale);
      commitTransform(payload);
    },
    [commitTransform, controllerRef]
  );

  const resetTransformGroup = useCallback(
    (objectId: string, mode: 'move' | 'rotate' | 'scale') => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      const isLight = target ? isLightKind(target.kind) : false;
      const defaults: [number, number, number] =
        mode === 'scale' ? (isLight ? [0.35, 0.35, 0.35] : [1, 1, 1]) : [0, 0, 0];
      commitNumericTransform(objectId, mode, defaults);
    },
    [commitNumericTransform]
  );

  const saveWithSkyRef = useRef((pid: string, objs: SceneObjectRecord[], sel: string | null) =>
    saveFnRef.current(pid, objs, sel, skyState.skyRef.current)
  );
  saveWithSkyRef.current = (pid, objs, sel) =>
    saveFnRef.current(pid, objs, sel, skyState.skyRef.current);

  const {selectFromSceneList, deselectObject, renameObject, toggleVisibility} =
    useSceneListActions({
      projectId, objectsRef, selectedIdRef, controllerRef,
      saveFnRef: saveWithSkyRef, commitObjects, setSelectedObjectId,
      clearLiveEdits, recordStep: history.recordStep,
    });

  const flushSave = useCallback(async () => {
    await saveFnRef.current(projectId, objectsRef.current, selectedIdRef.current, skyState.skyRef.current);
  }, [projectId, skyState.skyRef]);

  const selectedObject = useMemo(
    () => mergeLiveObjectState(objects, selectedObjectId, liveTransform, liveColor, liveLightProps),
    [objects, selectedObjectId, liveTransform, liveColor, liveLightProps]
  );

  return {
    objects, initialObjectsRef, initialSelectedRef, selectedObjectId, selectedObject,
    handleViewportSelect, deselectObject,
    canUndo: history.canUndo, canRedo: history.canRedo,
    historyEntries: history.historyEntries, historyCursor: history.historyCursor, historyNotice: history.historyNotice,
    addPrimitive, addLight, previewLightProps, commitLightProps,
    previewTransformLive, commitTransform, previewNumericTransform, commitNumericTransform, resetTransformGroup,
    previewColor, commitColor, previewColorTemp, commitColorTemp,
    selectFromSceneList, renameObject, toggleVisibility,
    undo: history.undo, redo: history.redo, jumpToHistory: history.jumpToHistory, flushSave,
    ...textureActions, ...skyState, ...subState, ...modeling,
    handleSubSelectChange: handleSubSelectChangeWithMerge,
  };
}
