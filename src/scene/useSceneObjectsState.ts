import {MutableRefObject, RefObject, useCallback, useMemo, useRef, useState} from 'react';
import {AnimationClipRecord, PrimitiveKind, SceneFolderRecord, SceneGroupRecord, SceneObjectRecord, SkySettings} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {buildNewPrimitiveRecord, mergeLiveObjectState, LightPropsPatch, MaterialSurfacePatch} from './sceneObjectUpdates';
import {SceneEngineController} from './SceneEngine';
import {TextPropsPatch} from './textCatalog';
import {ObjectTransformPayload} from './transformController';
import {useSceneCameraActions} from './useSceneCameraActions';
import {useSceneCombineActions} from './useSceneCombineActions';
import {useSceneDelkaActions} from './useSceneDelkaActions';
import {mergeLiveGroupState, useSceneHierarchyActions} from './useSceneHierarchyActions';
import {useSceneHistoryBridge} from './useSceneHistoryBridge';
import {useSceneImportActions} from './useSceneImportActions';
import {useSceneLightActions} from './useSceneLightActions';
import {useSceneListActions} from './useSceneListActions';
import {useSceneMaterialPropsActions} from './useSceneMaterialPropsActions';
import {useSceneModelingActions} from './useSceneModelingActions';
import {useSceneSegmentsActions} from './useSceneSegmentsActions';
import {useSceneTextActions} from './useSceneTextActions';
import {useSceneTextureActions} from './useSceneTextureActions';
import {useSceneTransformOps} from './useSceneTransformOps';
import {useSkyState} from './useSkyState';
import {useSubElementState} from './useSubElementState';

export interface SceneAnimationHistoryBridge {
  getCurrent: () => {animations: AnimationClipRecord[]; activeAnimationId: string | null};
  applyFromHistory: (animations: AnimationClipRecord[], activeAnimationId: string | null) => void;
}

type SaveProjectFn = (
  projectId: string, objects: SceneObjectRecord[], selectedObjectId: string | null,
  sky?: SkySettings, thumbnailDataUrl?: string | null, folders?: SceneFolderRecord[],
  groups?: SceneGroupRecord[], animations?: AnimationClipRecord[], activeAnimationId?: string | null
) => Promise<void>;

export function useSceneObjectsState(params: {
  projectId: string;
  initialProjectObjects: SceneObjectRecord[] | undefined;
  initialProjectFolders: SceneFolderRecord[] | undefined;
  initialProjectGroups: SceneGroupRecord[] | undefined;
  initialProjectAnimations?: AnimationClipRecord[] | undefined;
  initialActiveAnimationId?: string | null | undefined;
  initialSelectedObjectId: string | null | undefined;
  initialProjectSky: SkySettings | undefined;
  controllerRef: RefObject<SceneEngineController | null>;
  animBridgeRef?: MutableRefObject<SceneAnimationHistoryBridge | null>;
  appendImportedAnimationsRef?: MutableRefObject<(clips: AnimationClipRecord[]) => void>;
  onDuplicateSelectMoveRef?: MutableRefObject<(() => void) | null>;
  onSaveProjectObjects: SaveProjectFn;
}) {
  const {
    projectId, initialProjectObjects, initialProjectFolders, initialProjectGroups,
    initialProjectAnimations, initialActiveAnimationId, initialSelectedObjectId,
    initialProjectSky, controllerRef, animBridgeRef, appendImportedAnimationsRef, onDuplicateSelectMoveRef, onSaveProjectObjects,
  } = params;
  const initial = initialProjectObjects ?? [];
  const initFolders = initialProjectFolders ?? [];
  const initGroups = initialProjectGroups ?? [];
  const validInitialSelected =
    initialSelectedObjectId &&
    (initial.some((item) => item.id === initialSelectedObjectId && item.visible !== false) ||
      initGroups.some((g) => g.id === initialSelectedObjectId && g.visible !== false))
      ? initialSelectedObjectId
      : null;

  const objectsRef = useRef<SceneObjectRecord[]>(initial);
  const initialObjectsRef = useRef<SceneObjectRecord[]>(initial);
  const initialFoldersRef = useRef<SceneFolderRecord[]>(initFolders);
  const initialGroupsRef = useRef<SceneGroupRecord[]>(initGroups);
  const initialSelectedRef = useRef<string | null>(validInitialSelected);
  const selectedIdRef = useRef<string | null>(validInitialSelected);
  const saveFnRef = useRef(onSaveProjectObjects);
  saveFnRef.current = onSaveProjectObjects;
  const recordStepRef = useRef<(step: {
    actionType: Exclude<HistoryActionType, 'base'>; objectName: string; objects: SceneObjectRecord[];
    folders?: SceneFolderRecord[]; groups?: SceneGroupRecord[]; animations?: AnimationClipRecord[];
    activeAnimationId?: string | null; targetId: string | null; sky?: SkySettings;
  }) => void>(() => {});

  const [objects, setObjects] = useState<SceneObjectRecord[]>(initial);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(validInitialSelected);
  const [liveTransform, setLiveTransform] = useState<ObjectTransformPayload | null>(null);
  const [liveColor, setLiveColor] = useState<{id: string; color: string} | null>(null);
  const [liveLightProps, setLiveLightProps] = useState<{id: string; patch: LightPropsPatch} | null>(null);
  const [liveSurfaceProps, setLiveSurfaceProps] = useState<{id: string; patch: MaterialSurfacePatch} | null>(null);
  const [liveTextProps, setLiveTextProps] = useState<{id: string; patch: TextPropsPatch} | null>(null);
  const clearSegmentsRef = useRef<() => void>(() => {});
  const clearLiveEdits = useCallback(() => {
    setLiveTransform(null); setLiveColor(null); setLiveLightProps(null);
    setLiveSurfaceProps(null); setLiveTextProps(null); clearSegmentsRef.current();
  }, []);

  const skyState = useSkyState({projectId, initialProjectSky, objectsRef, selectedIdRef, controllerRef, saveFnRef, recordStepRef});
  const hierarchyFoldersRef = useRef<SceneFolderRecord[]>(initFolders);
  const hierarchyGroupsRef = useRef<SceneGroupRecord[]>(initGroups);

  const commitFullState = useCallback(
    (nextObjects: SceneObjectRecord[], nextFolders: SceneFolderRecord[], nextGroups: SceneGroupRecord[], nextSelectedId: string | null) => {
      objectsRef.current = nextObjects;
      hierarchyFoldersRef.current = nextFolders;
      hierarchyGroupsRef.current = nextGroups;
      selectedIdRef.current = nextSelectedId;
      setObjects(nextObjects);
      setSelectedObjectId(nextSelectedId);
      const anim = animBridgeRef?.current?.getCurrent();
      void saveFnRef.current(projectId, nextObjects, nextSelectedId, skyState.skyRef.current, undefined, nextFolders, nextGroups, anim?.animations, anim?.activeAnimationId);
    },
    [animBridgeRef, projectId, skyState.skyRef]
  );

  const commitObjects = useCallback(
    (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => {
      commitFullState(nextObjects, hierarchyFoldersRef.current, hierarchyGroupsRef.current, nextSelectedId);
    },
    [commitFullState]
  );

  const clearModelingRef = useRef<() => void>(() => {});
  const applySkyFromHistory = skyState.applySkyFromHistory;
  const setFoldersStateRef = useRef<(f: SceneFolderRecord[]) => void>(() => {});
  const setGroupsStateRef = useRef<(g: SceneGroupRecord[]) => void>(() => {});

  const handleApplyHistorySnapshot = useCallback(
    (
      nextObjects: SceneObjectRecord[], nextFolders: SceneFolderRecord[], nextGroups: SceneGroupRecord[],
      preferredSelectedId: string | null, nextSky: SkySettings,
      nextAnimations: AnimationClipRecord[], nextActiveAnimationId: string | null
    ) => {
      clearLiveEdits();
      clearModelingRef.current();
      const resolvedId = controllerRef.current?.syncObjectsSnapshot(nextObjects, preferredSelectedId, nextFolders, nextGroups) ?? null;
      applySkyFromHistory(nextSky);
      objectsRef.current = nextObjects;
      hierarchyFoldersRef.current = nextFolders;
      hierarchyGroupsRef.current = nextGroups;
      setFoldersStateRef.current(nextFolders);
      setGroupsStateRef.current(nextGroups);
      selectedIdRef.current = resolvedId;
      setObjects(nextObjects);
      setSelectedObjectId(resolvedId);
      animBridgeRef?.current?.applyFromHistory(nextAnimations, nextActiveAnimationId);
      void saveFnRef.current(projectId, nextObjects, resolvedId, nextSky, undefined, nextFolders, nextGroups, nextAnimations, nextActiveAnimationId);
    },
    [animBridgeRef, applySkyFromHistory, clearLiveEdits, controllerRef, projectId]
  );

  const history = useSceneHistoryBridge({
    initialObjects: initial, initialFolders: initFolders, initialGroups: initGroups,
    initialAnimations: initialProjectAnimations ?? [], initialActiveAnimationId: initialActiveAnimationId ?? null,
    initialSky: skyState.initialSkyRef.current, getCurrentSky: () => skyState.skyRef.current,
    getCurrentFolders: () => hierarchyFoldersRef.current, getCurrentGroups: () => hierarchyGroupsRef.current,
    getCurrentAnimations: () => animBridgeRef?.current?.getCurrent() ?? {animations: [], activeAnimationId: null},
    onApplySnapshot: handleApplyHistorySnapshot,
  });
  recordStepRef.current = history.recordStep;

  const hierarchy = useSceneHierarchyActions({
    initialFolders: initFolders, initialGroups: initGroups, objectsRef, selectedIdRef, controllerRef,
    clearLiveEdits, clearModelingSessions: () => clearModelingRef.current(), onDuplicateSelectMoveRef,
    commitFullState, recordStep: history.recordStep,
  });
  hierarchyFoldersRef.current = hierarchy.folders;
  hierarchyGroupsRef.current = hierarchy.groups;
  setFoldersStateRef.current = hierarchy.setFolders;
  setGroupsStateRef.current = hierarchy.setGroups;

  const multiSelectActiveRef = useRef(false);
  multiSelectActiveRef.current = hierarchy.multiSelectMode;
  const toggleMultiSelectRef = useRef(hierarchy.toggleMultiSelectId);
  toggleMultiSelectRef.current = hierarchy.toggleMultiSelectId;

  const handleViewportSelect = useCallback(
    (nextId: string | null) => {
      if (multiSelectActiveRef.current) {
        if (nextId) toggleMultiSelectRef.current(nextId);
        return;
      }
      if (selectedIdRef.current === nextId) return;
      selectedIdRef.current = nextId;
      clearLiveEdits();
      setSelectedObjectId(nextId);
      const anim = animBridgeRef?.current?.getCurrent();
      void saveFnRef.current(projectId, objectsRef.current, nextId, skyState.skyRef.current, undefined, hierarchyFoldersRef.current, hierarchyGroupsRef.current, anim?.animations, anim?.activeAnimationId);
    },
    [animBridgeRef, clearLiveEdits, projectId, skyState.skyRef]
  );

  const recordHistoryStep = history.recordStep;
  const addPrimitive = useCallback(
    (kind: PrimitiveKind) => {
      const record = buildNewPrimitiveRecord(kind, objectsRef.current);
      const nextObjects = [...objectsRef.current, record];
      clearLiveEdits();
      commitObjects(nextObjects, record.id);
      controllerRef.current?.addPrimitiveMesh(record, true);
      recordHistoryStep({actionType: 'add', objectName: record.name, objects: nextObjects, targetId: record.id});
    },
    [clearLiveEdits, commitObjects, controllerRef, recordHistoryStep]
  );

  const lightActions = useSceneLightActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, clearLiveEdits,
    setLiveColor, setLiveLightProps, recordStep: history.recordStep,
  });
  const cameraActions = useSceneCameraActions({objectsRef, selectedIdRef, controllerRef, commitObjects, clearLiveEdits, recordStep: history.recordStep});
  const textureActions = useSceneTextureActions({objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep: history.recordStep});
  const delkaActions = useSceneDelkaActions({objectsRef, selectedIdRef, controllerRef, commitObjects, clearLiveEdits, recordStep: history.recordStep});
  const textActions = useSceneTextActions({objectsRef, selectedIdRef, controllerRef, commitObjects, clearLiveEdits, setLiveTextProps, recordStep: history.recordStep});
  const surfacePropsActions = useSceneMaterialPropsActions({objectsRef, selectedIdRef, controllerRef, commitObjects, setLiveSurfaceProps, recordStep: history.recordStep});
  const segmentsActions = useSceneSegmentsActions({objectsRef, controllerRef, commitObjects, recordStep: history.recordStep});
  clearSegmentsRef.current = segmentsActions.clearLiveSegments;
  const subState = useSubElementState({objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep: history.recordStep});
  const modeling = useSceneModelingActions({objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep: history.recordStep});
  const combine = useSceneCombineActions({
    objectsRef, foldersRef: hierarchy.foldersRef, groupsRef: hierarchy.groupsRef, controllerRef, clearLiveEdits,
    clearModelingSessions: modeling.clearAllModelingSessions, exitMultiSelectMode: hierarchy.exitMultiSelectMode,
    commitFullState, applyAndSyncSnapshot: hierarchy.applyAndSyncSnapshot,
  });
  const fallbackImportAnimRef = useRef<(clips: AnimationClipRecord[]) => void>(() => {});
  const importActions = useSceneImportActions({
    objectsRef, foldersRef: hierarchy.foldersRef, groupsRef: hierarchy.groupsRef, controllerRef,
    clearLiveEdits, clearModelingSessions: () => clearModelingRef.current(),
    commitFullState, setGroupsState: hierarchy.setGroups, recordStep: history.recordStep,
    appendImportedAnimationsRef: appendImportedAnimationsRef ?? fallbackImportAnimRef,
  });
  clearModelingRef.current = () => { modeling.clearAllModelingSessions(); combine.clearSeparateSessions(); };

  const transformOps = useSceneTransformOps({
    objectsRef, foldersRef: hierarchy.foldersRef, groupsRef: hierarchy.groupsRef, selectedIdRef,
    controllerRef, setLiveTransform, setGroups: hierarchy.setGroups, commitObjects, commitFullState, recordStep: history.recordStep,
  });

  const handleSubSelectChangeWithMerge = useCallback(
    (target: Parameters<typeof subState.handleSubSelectChange>[0], centroid: Parameters<typeof subState.handleSubSelectChange>[1]) => {
      if (combine.separateSelectSession) {
        if (target?.type === 'face') combine.toggleSeparateFace(target.faceIndex);
        return;
      }
      if (modeling.mergeSession && target?.type === 'vertex' && target.vertexIndex !== modeling.mergeSession.sourceIndex) {
        modeling.executeMergeWithTarget(target.vertexIndex);
        return;
      }
      if (modeling.subToolPick && modeling.handlePickSecondSubTarget(target)) return;
      subState.handleSubSelectChange(target, centroid);
    },
    [combine, modeling, subState]
  );

  const saveWithSkyRef = useRef((pid: string, objs: SceneObjectRecord[], sel: string | null) => {
    const anim = animBridgeRef?.current?.getCurrent();
    return saveFnRef.current(pid, objs, sel, skyState.skyRef.current, undefined, hierarchyFoldersRef.current, hierarchyGroupsRef.current, anim?.animations, anim?.activeAnimationId);
  });
  saveWithSkyRef.current = (pid, objs, sel) => {
    const anim = animBridgeRef?.current?.getCurrent();
    return saveFnRef.current(pid, objs, sel, skyState.skyRef.current, undefined, hierarchyFoldersRef.current, hierarchyGroupsRef.current, anim?.animations, anim?.activeAnimationId);
  };

  const {selectFromSceneList, deselectObject} = useSceneListActions({
    projectId, objectsRef, foldersRef: hierarchy.foldersRef, groupsRef: hierarchy.groupsRef,
    selectedIdRef, controllerRef, saveFnRef: saveWithSkyRef,
    setSelectedObjectId, setOpenedGroupId: hierarchy.setOpenedGroupId, clearLiveEdits,
  });

  const flushSave = useCallback(
    async (thumbnailDataUrl?: string | null) => {
      const anim = animBridgeRef?.current?.getCurrent();
      await saveFnRef.current(projectId, objectsRef.current, selectedIdRef.current, skyState.skyRef.current, thumbnailDataUrl, hierarchyFoldersRef.current, hierarchyGroupsRef.current, anim?.animations, anim?.activeAnimationId);
    },
    [animBridgeRef, projectId, skyState.skyRef]
  );

  const selectedObject = useMemo(
    () => mergeLiveObjectState(objects, selectedObjectId, liveTransform, liveColor, liveLightProps, liveSurfaceProps, liveTextProps, segmentsActions.liveSegments),
    [objects, selectedObjectId, liveTransform, liveColor, liveLightProps, liveSurfaceProps, liveTextProps, segmentsActions.liveSegments]
  );
  const selectedGroup = useMemo(
    () => mergeLiveGroupState(hierarchy.groups, selectedObjectId, liveTransform),
    [hierarchy.groups, selectedObjectId, liveTransform]
  );
  const selectedLocked = hierarchy.isSelectedNodeLocked(selectedObjectId);

  return {
    objects, objectsRef, selectedIdRef, saveFnRef, initialObjectsRef, initialFoldersRef, initialGroupsRef, initialSelectedRef,
    selectedObjectId, selectedObject, selectedGroup, selectedLocked,
    handleViewportSelect, deselectObject, selectFromSceneList,
    canUndo: history.canUndo, canRedo: history.canRedo,
    historyEntries: history.historyEntries, historyCursor: history.historyCursor, historyNotice: history.historyNotice,
    addPrimitive, ...lightActions, ...cameraActions, ...textActions, ...transformOps, ...segmentsActions,
    commitObjects, undo: history.undo, redo: history.redo, jumpToHistory: history.jumpToHistory, recordStep: history.recordStep, flushSave,
    ...delkaActions, ...textureActions, ...surfacePropsActions, ...skyState, ...subState,
    ...modeling, ...combine, ...importActions,
    modelingNotice: combine.combineNotice ?? modeling.modelingNotice,
    ...hierarchy,
    handleSubSelectChange: handleSubSelectChangeWithMerge,
  };
}
