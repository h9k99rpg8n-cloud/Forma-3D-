import {RefObject, useCallback, useRef, useState} from 'react';
import {MirrorAxis, SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {isMirrorEligibleObject} from './mirrorCatalog';
import {
  buildFreeMirrorAcceptResult,
  buildMirrorAxisToggleResult,
  buildMirrorBisectResult,
  buildMirrorClippingToggleResult,
  buildMirrorDisableResult,
} from './mirrorRecordOps';
import {SceneEngineController} from './SceneEngine';

export interface MirrorModeSession {
  objectId: string;
  objectName: string;
  mode: 'axes' | 'free';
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
    controllerRef.current?.setMirrorPlacementMode(false);
    setMirrorState({
      objectId: obj.id,
      objectName: obj.name,
      mode: 'axes',
      tool: 'move',
      isRepositioning: Boolean(obj.mirrorEnabled),
    });
  }, [clearSubSessions, controllerRef, objectsRef, selectedIdRef, setMirrorState]);

  const enterFreeMirrorPlane = useCallback(() => {
    const session = mirrorSessionRef.current;
    if (!session) return;
    const obj = objectsRef.current.find((item) => item.id === session.objectId);
    if (!obj || obj.visible === false || !isMirrorEligibleObject(obj)) return;
    const existing = obj.mirrorEnabled && obj.mirrorPlane ? obj.mirrorPlane : undefined;
    controllerRef.current?.setMirrorPlacementMode(true, 'move', existing);
    setMirrorState({
      ...session,
      mode: 'free',
      tool: 'move',
      isRepositioning: Boolean(obj.mirrorEnabled),
    });
  }, [controllerRef, objectsRef, setMirrorState]);

  const toggleMirrorAxis = useCallback(
    (axis: MirrorAxis) => {
      const session = mirrorSessionRef.current;
      const id = session?.objectId ?? selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || obj.visible === false || !isMirrorEligibleObject(obj)) return;

      if (session?.mode === 'free') {
        controllerRef.current?.setMirrorPlacementMode(false);
        controllerRef.current?.setToolMode('select');
      }

      const {nextObjects, nextAxes, turnAllOff, wasMirrorOn} =
        buildMirrorAxisToggleResult(objectsRef.current, obj, axis);

      if (session) {
        setMirrorState({...session, mode: 'axes', tool: 'move', isRepositioning: !turnAllOff});
      }
      controllerRef.current?.syncObjectsSnapshot(nextObjects, obj.id);
      commitObjects(nextObjects, obj.id);

      const axesLabel = nextAxes.map((a) => a.toUpperCase()).join(', ');
      recordStep({
        actionType: turnAllOff ? 'mirror_off' : wasMirrorOn ? 'mirror_line' : 'mirror_on',
        objectName: turnAllOff ? obj.name : `${obj.name} (${axesLabel})`,
        objects: nextObjects,
        targetId: obj.id,
      });
      setModelingNotice(
        turnAllOff
          ? `Espejo desactivado · ${obj.name} conserva su forma`
          : `Espejo ${axesLabel} activo en ${obj.name}`
      );
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setMirrorState, setModelingNotice]
  );

  const setMirrorLineTool = useCallback(
    (tool: 'move' | 'rotate') => {
      if (!mirrorSessionRef.current || mirrorSessionRef.current.mode !== 'free') return;
      setMirrorState({...mirrorSessionRef.current, tool});
      controllerRef.current?.setToolMode(tool);
    },
    [controllerRef, setMirrorState]
  );

  const acceptMirrorPlacement = useCallback(() => {
    const session = mirrorSessionRef.current;
    if (!session) return;

    if (session.mode === 'axes') {
      setMirrorState(null);
      controllerRef.current?.setMirrorPlacementMode(false);
      controllerRef.current?.setToolMode('select');
      return;
    }

    const obj = objectsRef.current.find((item) => item.id === session.objectId);
    const plane = obj ? controllerRef.current?.getMirrorPlacementLocalPlane(obj.id) : null;
    if (!obj || !plane || !isMirrorEligibleObject(obj)) return;

    const nextObjects = buildFreeMirrorAcceptResult(objectsRef.current, obj, plane);
    setMirrorState(null);
    controllerRef.current?.setMirrorPlacementMode(false);
    controllerRef.current?.setToolMode('select');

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
    const session = mirrorSessionRef.current;
    if (!session) return;
    if (session.mode === 'free') {
      controllerRef.current?.setMirrorPlacementMode(false);
      controllerRef.current?.setToolMode('select');
      setMirrorState({...session, mode: 'axes', tool: 'move'});
      return;
    }
    setMirrorState(null);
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

      const nextObjects = buildMirrorDisableResult(objectsRef.current, obj.id);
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

  const toggleMirrorClipping = useCallback(
    (targetObjectId?: string) => {
      const id = targetObjectId ?? mirrorSessionRef.current?.objectId ?? selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || !obj.mirrorEnabled) {
        setModelingNotice('Activa primero un eje o plano de espejo para usar recorte.');
        return;
      }
      const {nextObjects, clipping} = buildMirrorClippingToggleResult(objectsRef.current, obj);
      controllerRef.current?.syncObjectsSnapshot(nextObjects, obj.id);
      commitObjects(nextObjects, obj.id);
      setModelingNotice(clipping ? `Recorte del espejo activado en ${obj.name}` : `Recorte del espejo desactivado en ${obj.name}`);
    },
    [commitObjects, controllerRef, objectsRef, selectedIdRef, setModelingNotice]
  );

  const bisectMirrorSeam = useCallback(
    (targetObjectId?: string) => {
      const id = targetObjectId ?? mirrorSessionRef.current?.objectId ?? selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      if (!obj || !obj.mirrorEnabled) {
        setModelingNotice('Activa primero un eje o plano de espejo para hacer bisección.');
        return;
      }
      const nextObjects = buildMirrorBisectResult(objectsRef.current, obj);
      if (!nextObjects) return;
      controllerRef.current?.syncObjectsSnapshot(nextObjects, obj.id);
      commitObjects(nextObjects, obj.id);
      recordStep({
        actionType: 'mirror_bisect',
        objectName: obj.name,
        objects: nextObjects,
        targetId: obj.id,
      });
      setModelingNotice(`Bisección de espejo aplicada en ${obj.name}`);
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef, setModelingNotice]
  );

  return {
    mirrorSession,
    clearMirrorSession,
    startMirrorPlacement,
    enterFreeMirrorPlane,
    toggleMirrorAxis,
    setMirrorLineTool,
    acceptMirrorPlacement,
    cancelMirrorPlacement,
    disableMirror,
    toggleMirrorClipping,
    bisectMirrorSeam,
  };
}
