import {MutableRefObject, RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {SceneFolderRecord, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {
  createModelFromObjects,
  isCombinableMeshKind,
  joinObjectsIntoOne,
  unifyObjectsMesh,
} from './meshCombineOps';
import {
  SeparateMode,
  separateObjectByLooseParts,
  separateObjectByMaterial,
  separateObjectBySelection,
} from './meshSeparateOps';
import {SceneEngineController} from './SceneEngine';

export interface SeparateSelectSession {
  objectId: string;
  objectName: string;
  faceIndices: number[];
}

export function useSceneCombineActions(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  foldersRef: MutableRefObject<SceneFolderRecord[]>;
  groupsRef: MutableRefObject<SceneGroupRecord[]>;
  controllerRef: RefObject<SceneEngineController | null>;
  clearLiveEdits: () => void;
  clearModelingSessions: () => void;
  exitMultiSelectMode: () => void;
  commitFullState: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    nextSelectedId: string | null
  ) => void;
  applyAndSyncSnapshot: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    preferredId: string | null,
    actionType?: Exclude<HistoryActionType, 'base'>,
    labelName?: string
  ) => void;
}) {
  const {
    objectsRef, foldersRef, groupsRef, controllerRef,
    clearLiveEdits, clearModelingSessions, exitMultiSelectMode,
    commitFullState, applyAndSyncSnapshot,
  } = params;

  const [separateTargetId, setSeparateTargetId] = useState<string | null>(null);
  const [separatePickerOpen, setSeparatePickerOpen] = useState(false);
  const [separateSelectSession, setSeparateSelectSession] = useState<SeparateSelectSession | null>(null);
  const [combineNotice, setCombineNotice] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setCombineNotice(msg);
    timerRef.current = window.setTimeout(() => setCombineNotice(null), 2800);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const clearSeparateSessions = useCallback(() => {
    setSeparatePickerOpen(false);
    setSeparateTargetId(null);
    setSeparateSelectSession(null);
    controllerRef.current?.setExtraSelectedFaces([]);
  }, [controllerRef]);

  const joinSelectedObjects = useCallback(
    (selectedIds: string[]) => {
      const res = joinObjectsIntoOne({
        objects: objectsRef.current,
        groups: groupsRef.current,
        targetIds: selectedIds,
      });
      if (!res.ok) {
        showNotice(res.reason);
        return false;
      }
      setSeparatePickerOpen(false);
      exitMultiSelectMode();
      applyAndSyncSnapshot(
        res.objects,
        foldersRef.current,
        groupsRef.current,
        res.createdObject.id,
        'join',
        res.createdObject.name
      );
      showNotice(`Unidos en 1 objeto · ${res.createdObject.name}`);
      return true;
    },
    [applyAndSyncSnapshot, exitMultiSelectMode, foldersRef, groupsRef, objectsRef, showNotice]
  );

  const createModelFromSelected = useCallback(
    (selectedIds: string[]) => {
      const res = createModelFromObjects({
        objects: objectsRef.current,
        groups: groupsRef.current,
        targetIds: selectedIds,
      });
      if (!res.ok) {
        showNotice(res.reason);
        return false;
      }
      setSeparatePickerOpen(false);
      exitMultiSelectMode();
      applyAndSyncSnapshot(
        res.objects,
        foldersRef.current,
        groupsRef.current,
        res.createdObject.id,
        'create_model',
        res.createdObject.name
      );
      showNotice(`Modelo creado · ${res.createdObject.name}`);
      return true;
    },
    [applyAndSyncSnapshot, exitMultiSelectMode, foldersRef, groupsRef, objectsRef, showNotice]
  );

  const createModelFromSelected = useCallback(
    (selectedIds: string[]) => {
      const res = createModelFromObjects({
        objects: objectsRef.current,
        groups: groupsRef.current,
        targetIds: selectedIds,
      });
      if (!res.ok) {
        showNotice(res.reason);
        return false;
      }
      setSeparatePickerOpen(false);
      exitMultiSelectMode();
      applyAndSyncSnapshot(
        res.objects,
        foldersRef.current,
        groupsRef.current,
        res.createdObject.id,
        'create_model',
        res.createdObject.name
      );
      showNotice(`Modelo creado · ${res.createdObject.name}`);
      return true;
    },
    [applyAndSyncSnapshot, exitMultiSelectMode, foldersRef, groupsRef, objectsRef, showNotice]
  );

  const unifySelectedObjects = useCallback(
    (selectedIds: string[]) => {
      const res = unifyObjectsMesh({
        objects: objectsRef.current,
        groups: groupsRef.current,
        targetIds: selectedIds,
      });
      if (!res.ok) {
        showNotice(res.reason);
        return false;
      }
      setSeparatePickerOpen(false);
      exitMultiSelectMode();
      applyAndSyncSnapshot(
        res.objects,
        foldersRef.current,
        groupsRef.current,
        res.createdObject.id,
        'unify',
        res.createdObject.name
      );
      showNotice(`Unificado · ${res.verticesBefore} → ${res.verticesAfter} vértices`);
      return true;
    },
    [applyAndSyncSnapshot, exitMultiSelectMode, foldersRef, groupsRef, objectsRef, showNotice]
  );

  const requestSeparateSelected = useCallback(
    (selectedIds: string[]) => {
      if (selectedIds.length !== 1) {
        showNotice('Selecciona 1 solo objeto 3D para separar.');
        return;
      }
      const target = objectsRef.current.find((o) => o.id === selectedIds[0]);
      if (!target || !isCombinableMeshKind(target.kind)) {
        showNotice('Solo puedes separar mallas 3D editables.');
        return;
      }
      setSeparateTargetId(target.id);
      setSeparatePickerOpen(true);
    },
    [objectsRef, showNotice]
  );

  const executeSeparateMode = useCallback(
    (mode: SeparateMode) => {
      const targetId = separateTargetId;
      setSeparatePickerOpen(false);
      if (!targetId) return;
      const target = objectsRef.current.find((o) => o.id === targetId);
      if (!target || !isCombinableMeshKind(target.kind)) {
        showNotice('No se encontró la malla a separar.');
        return;
      }

      if (mode === 'selection') {
        clearLiveEdits();
        clearModelingSessions();
        exitMultiSelectMode();
        commitFullState(objectsRef.current, foldersRef.current, groupsRef.current, target.id);
        controllerRef.current?.selectObjectById(target.id);
        controllerRef.current?.setSubMode('face');
        controllerRef.current?.setExtraSelectedFaces([]);
        setSeparateSelectSession({objectId: target.id, objectName: target.name, faceIndices: []});
        return;
      }

      const res =
        mode === 'loose'
          ? separateObjectByLooseParts(objectsRef.current, targetId)
          : separateObjectByMaterial(objectsRef.current, targetId);
      if (!res.ok) {
        showNotice(res.reason);
        return;
      }
      exitMultiSelectMode();
      const label =
        mode === 'loose'
          ? `${target.name} (${res.count} piezas)`
          : `${target.name} (${res.count} materiales)`;
      applyAndSyncSnapshot(
        res.objects, foldersRef.current, groupsRef.current, res.primaryId, 'separate', label
      );
      showNotice(
        mode === 'loose'
          ? `Separado en ${res.count} piezas sueltas`
          : `Separado por material (${res.count} objetos)`
      );
    },
    [
      applyAndSyncSnapshot, clearLiveEdits, clearModelingSessions, commitFullState,
      controllerRef, exitMultiSelectMode, foldersRef, groupsRef, objectsRef, separateTargetId, showNotice,
    ]
  );

  const toggleSeparateFace = useCallback(
    (faceIndex: number) => {
      setSeparateSelectSession((prev) => {
        if (!prev) return null;
        const exists = prev.faceIndices.includes(faceIndex);
        const faceIndices = exists
          ? prev.faceIndices.filter((f) => f !== faceIndex)
          : [...prev.faceIndices, faceIndex];
        controllerRef.current?.setExtraSelectedFaces(faceIndices);
        return {...prev, faceIndices};
      });
    },
    [controllerRef]
  );

  const commitSeparateSelection = useCallback(() => {
    if (!separateSelectSession) return;
    const {objectId, objectName, faceIndices} = separateSelectSession;
    const res = separateObjectBySelection(objectsRef.current, objectId, faceIndices);
    if (!res.ok) {
      showNotice(res.reason);
      return;
    }
    setSeparateSelectSession(null);
    setSeparateTargetId(null);
    controllerRef.current?.setExtraSelectedFaces([]);
    controllerRef.current?.setSubMode('object');
    applyAndSyncSnapshot(
      res.objects, foldersRef.current, groupsRef.current, res.primaryId,
      'separate', `${objectName} (selección)`
    );
    showNotice('Selección separada en un objeto');
  }, [applyAndSyncSnapshot, controllerRef, foldersRef, groupsRef, objectsRef, separateSelectSession, showNotice]);

  const cancelSeparateSelection = useCallback(() => {
    setSeparateSelectSession(null);
    setSeparateTargetId(null);
    controllerRef.current?.setExtraSelectedFaces([]);
    controllerRef.current?.setSubMode('object');
  }, [controllerRef]);

  const separateTargetObject = separateTargetId
    ? objectsRef.current.find((o) => o.id === separateTargetId) ?? null
    : null;

  return {
    separatePickerOpen,
    setSeparatePickerOpen,
    separateTargetObject,
    separateSelectSession,
    combineNotice,
    clearSeparateSessions,
    createModelFromSelected,
    joinSelectedObjects,
    unifySelectedObjects,
    requestSeparateSelected,
    executeSeparateMode,
    toggleSeparateFace,
    commitSeparateSelection,
    cancelSeparateSelection,
  };
}
