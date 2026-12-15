import {RefObject, useCallback, useEffect, useState} from 'react';
import {EditableMeshData, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {isDelkaKind} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {isLightKind} from './lightCatalog';
import {subdivideEditableMesh, SubdivideLevel, SubdivideMode} from './meshSubdivide';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {isTextKind} from './textCatalog';
import {CutModeSession, useCutPlaneActions} from './useCutPlaneActions';
import {BevelSession, useEdgeBevelActions} from './useEdgeBevelActions';
import {ExtrudeSession, useExtrudeMergeActions, VertexMergeSession} from './useExtrudeMergeActions';
import {MirrorModeSession, useMirrorActions} from './useMirrorActions';

export type {BevelSession, CutModeSession, ExtrudeSession, MirrorModeSession, VertexMergeSession};

export function useSceneModelingActions(params: {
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
}) {
  const {objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep} = params;
  const [modelingNotice, setModelingNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!modelingNotice) return;
    const t = window.setTimeout(() => setModelingNotice(null), 2800);
    return () => window.clearTimeout(t);
  }, [modelingNotice]);

  let clearBevelFn = () => {};
  const extrudeMerge = useExtrudeMergeActions({
    objectsRef,
    selectedIdRef,
    controllerRef,
    commitObjects,
    recordStep,
    setModelingNotice,
    clearBevelSession: () => clearBevelFn(),
  });

  const bevel = useEdgeBevelActions({
    objectsRef,
    selectedIdRef,
    controllerRef,
    commitObjects,
    recordStep,
    setModelingNotice,
    clearExtrudeAndMerge: extrudeMerge.clearExtrudeAndMerge,
  });
  clearBevelFn = bevel.clearBevelSession;

  const clearSubSessions = useCallback(() => {
    extrudeMerge.clearExtrudeAndMerge();
    bevel.clearBevelSession();
  }, [bevel, extrudeMerge]);

  const mirror = useMirrorActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects,
    recordStep, setModelingNotice, clearSubSessions,
  });

  const cut = useCutPlaneActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects,
    recordStep, setModelingNotice, clearSubSessions,
    clearMirrorSession: mirror.clearMirrorSession,
  });

  const getEditableMesh = useCallback((obj: SceneObjectRecord): EditableMeshData | null => {
    if (isLightKind(obj.kind) || isDelkaKind(obj.kind) || isTextKind(obj.kind)) return null;
    return obj.meshData
      ? cloneEditableMeshData(obj.meshData)
      : createDefaultEditableMesh(obj.kind, obj.segments);
  }, []);

  const subdivideSelectedObject = useCallback(
    (mode: SubdivideMode = 'simple', level: SubdivideLevel = 1): boolean => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      const meshData = obj ? getEditableMesh(obj) : null;
      if (!obj || !meshData) return false;
      const res = subdivideEditableMesh(meshData, mode, level);
      if (!res.ok) {
        setModelingNotice(res.reason);
        return false;
      }

      clearSubSessions();
      controllerRef.current?.previewObjectMeshData(obj.id, res.meshData);
      const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, res.meshData);
      commitObjects(nextObjects, obj.id);
      const modeLabel = mode === 'rounded' ? 'Redondeada' : 'Simple';
      recordStep({
        actionType: 'subdivide',
        objectName: `${obj.name} (${modeLabel} nivel ${level})`,
        objects: nextObjects,
        targetId: obj.id,
      });
      setModelingNotice(`${modeLabel} · Nivel ${level} · ${res.meshData.faces.length} caras`);
      return true;
    },
    [clearSubSessions, commitObjects, controllerRef, getEditableMesh, objectsRef, recordStep, selectedIdRef]
  );

  const clearAllModelingSessions = useCallback(() => {
    clearSubSessions();
    cut.clearCutSession();
    mirror.clearMirrorSession();
  }, [clearSubSessions, cut, mirror]);

  return {
    ...extrudeMerge,
    ...bevel,
    cutSession: cut.cutSession,
    mirrorSession: mirror.mirrorSession,
    modelingNotice,
    subdivideSelectedObject,
    startCutMode: cut.startCutMode,
    setCutPlaneTool: cut.setCutPlaneTool,
    applyCutPlane: cut.applyCutPlane,
    cancelCutMode: cut.cancelCutMode,
    startMirrorPlacement: mirror.startMirrorPlacement,
    setMirrorLineTool: mirror.setMirrorLineTool,
    acceptMirrorPlacement: mirror.acceptMirrorPlacement,
    cancelMirrorPlacement: mirror.cancelMirrorPlacement,
    disableMirror: mirror.disableMirror,
    clearAllModelingSessions,
  };
}
