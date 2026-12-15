import {RefObject, useCallback, useRef, useState} from 'react';
import {EditableMeshData, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {HistoryActionType} from './historyCommands';
import {cloneMirrorPlane, isMirrorEligibleObject} from './mirrorCatalog';
import {buildMirroredEditableMesh} from './mirrorGeometry';
import {SceneEngineController} from './SceneEngine';

export interface MirrorModeSession {
  objectId: string;
  objectName: string;
  tool: 'move' | 'rotate';
  isRepositioning: boolean;
}

export function useMirrorActions(params: {
  objectsRef: RefObject<SceneObjectRecord[]>;
  selectedIdRef: RefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (next: SceneObjectRecord[], nextSelectedId: string | null) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
  setModelingNotice: (msg: string | null) => void;
  clearSubSessions: () => void;
}) {
  const {
    objectsRef,
    selectedIdRef,
    controllerRef,
    commitObjects,
    recordStep,
    setModelingNotice,
    clearSubSessions,
  } = params;

  const [mirrorSession, setMirrorSession] = useState<MirrorModeSession | null>(null);
  const mirrorSessionRef = useRef<MirrorModeSession | null>(null);

  const setMirrorState = useCallback((next: MirrorModeSession | null) => {
    mirrorSessionRef.current = next;
    setMirrorSession(next);
  }, []);

  const clearMirrorSession = useCallback(() => {
    if (!mirrorSessionRef.current) return;
    mirrorSessionRef.current = null;
    setMirrorSession(null);
    controllerRef.current?.setMirrorPlacementMode(false);
  }, [controllerRef]);

  const startMirrorPlacement = useCallback(() => {
    const id = selectedIdRef.current;
    const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
    if (!obj || obj.visible === false || !isMirrorEligibleObject(obj)) return;
    clearSubSessions();
    const existing = obj.mirrorEnabled && obj.mirrorPlane ? obj.mirrorPlane : undefined;
    controllerRef.current?.setMirrorPlacementMode(true, 'move', existing);
    setMirrorState({
      objectId: obj.id,
      objectName: obj.name,
      tool: 'move',
      isRepositioning: Boolean(existing),
    });
  }, [clearSubSessions, controllerRef, objectsRef, selectedIdRef, setMirrorState]);

  const setMirrorLineTool = useCallback(
    (tool: 'move' | 'rotate') => {
      if (!mirrorSessionRef.current) return;
      setMirrorState({...mirrorSessionRef.current, tool});
      controllerRef.current?.setToolMode(tool);
    },
    [controllerRef, setMirrorState]
  );

  const acceptMirrorPlacement = useCallback(() => {
    const session = mirrorSessionRef.current;
    if (!session) return;
    const obj = objectsRef.current.find((item) => item.id === session.objectId);
    const plane = obj ? controllerRef.current?.getMirrorPlacementLocalPlane(obj.id) : null;
    if (!obj || !plane || !isMirrorEligibleObject(obj)) return;

    const sourceMesh: EditableMeshData = obj.meshData
      ? cloneEditableMeshData(obj.meshData)
      : createDefaultEditableMesh(obj.kind as PrimitiveKind, obj.segments);
    const mirroredMesh = buildMirroredEditableMesh(sourceMesh, plane, 1);

    setMirrorState(null);
    controllerRef.current?.setMirrorPlacementMode(false);
    controllerRef.current?.setToolMode('select');

    const savedPlane = cloneMirrorPlane(plane);
    const nextObjects = objectsRef.current.map((item) =>
      item.id === obj.id
        ? {
            ...item,
            meshData: mirroredMesh,
            mirrorEnabled: true,
            mirrorPlane: savedPlane,
          }
        : item
    );

    controllerRef.current?.syncObjectsSnapshot(nextObjects, obj.id);
    commitObjects(nextObjects, obj.id);
    recordStep({
      actionType: session.isRepositioning ? 'mirror_line' : 'mirror_on',
      objectName: obj.name,
      objects: nextObjects,
      targetId: obj.id,
    });
    setModelingNotice(
      session.isRepositioning
        ? `Línea de espejo actualizada en ${obj.name}`
        : `Espejo activo en ${obj.name}`
    );
  }, [commitObjects, controllerRef, objectsRef, recordStep, setMirrorState, setModelingNotice]);

  const cancelMirrorPlacement = useCallback(() => {
    if (!mirrorSessionRef.current) return;
    setMirrorState(null);
    controllerRef.current?.setMirrorPlacementMode(false);
    controllerRef.current?.setToolMode('select');
  }, [controllerRef, setMirrorState]);

  const disableMirror = useCallback(
    (targetObjectId?: string) => {
      const id =
        targetObjectId ??
        mirrorSessionRef.current?.objectId ??
        selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (mirrorSessionRef.current) {
        setMirrorState(null);
        controllerRef.current?.setMirrorPlacementMode(false);
        controllerRef.current?.setToolMode('select');
      }
      if (!obj || !obj.mirrorEnabled) return;

      const nextObjects = objectsRef.current.map((item) =>
        item.id === obj.id
          ? {...item, mirrorEnabled: false, mirrorPlane: undefined}
          : item
      );
      controllerRef.current?.syncObjectsSnapshot(nextObjects, selectedIdRef.current);
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'mirror_off',
        objectName: obj.name,
        objects: nextObjects,
        targetId: obj.id,
      });
      setModelingNotice(`Espejo desactivado · ${obj.name} conserva su forma`);
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setMirrorState, setModelingNotice]
  );

  return {
    mirrorSession,
    clearMirrorSession,
    startMirrorPlacement,
    setMirrorLineTool,
    acceptMirrorPlacement,
    cancelMirrorPlacement,
    disableMirror,
  };
}
