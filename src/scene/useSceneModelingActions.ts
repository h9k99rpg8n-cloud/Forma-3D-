import {RefObject, useCallback, useEffect, useState} from 'react';
import {EditableMeshData, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {HistoryActionType} from './historyCommands';
import {subdivideEditableMesh, SubdivideLevel, SubdivideMode} from './meshSubdivide';
import {isEditablePrimitiveKind} from './sceneCameraCatalog';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {CutModeSession, useCutPlaneActions} from './useCutPlaneActions';
import {BevelSession, useEdgeBevelActions} from './useEdgeBevelActions';
import {ExtrudeSession, useExtrudeMergeActions, VertexMergeSession} from './useExtrudeMergeActions';
import {MirrorModeSession, useMirrorActions} from './useMirrorActions';
import {SubPickSecondSession, SubSliderSession, SubToolControls, useSubToolActions} from './useSubToolActions';

export type {
  BevelSession, CutModeSession, ExtrudeSession, MirrorModeSession,
  SubPickSecondSession, SubSliderSession, SubToolControls, VertexMergeSession,
};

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
  let clearExtraSubFn = () => {};
  const extrudeMerge = useExtrudeMergeActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep, setModelingNotice,
    clearBevelSession: () => { clearBevelFn(); clearExtraSubFn(); },
  });

  const bevel = useEdgeBevelActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep, setModelingNotice,
    clearExtrudeAndMerge: () => { extrudeMerge.clearExtrudeAndMerge(); clearExtraSubFn(); },
  });
  clearBevelFn = bevel.clearBevelSession;

  const extraSub = useSubToolActions({
    objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep, setModelingNotice,
    clearOtherSessions: () => { extrudeMerge.clearExtrudeAndMerge(); bevel.clearBevelSession(); },
  });
  clearExtraSubFn = extraSub.clearSubToolSessions;

  const clearSubSessions = useCallback(() => {
    extrudeMerge.clearExtrudeAndMerge();
    bevel.clearBevelSession();
    extraSub.clearSubToolSessions();
  }, [bevel, extraSub, extrudeMerge]);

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
    if (!isEditablePrimitiveKind(obj.kind)) return null;
    return obj.meshData ? cloneEditableMeshData(obj.meshData) : createDefaultEditableMesh(obj.kind, obj.segments);
  }, []);

  const subdivideSelectedObject = useCallback(
    (mode: SubdivideMode = 'simple', level: SubdivideLevel = 1, amount?: number): boolean => {
      const id = selectedIdRef.current;
      const obj = id ? objectsRef.current.find((item) => item.id === id) : null;
      const meshData = obj ? getEditableMesh(obj) : null;
      if (!obj || !meshData) return false;
      const res = subdivideEditableMesh(meshData, mode, level, amount);
      if (!res.ok) { setModelingNotice(res.reason); return false; }

      clearSubSessions();
      controllerRef.current?.previewObjectMeshData(obj.id, res.meshData);
      const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, res.meshData);
      commitObjects(nextObjects, obj.id);
      const modeLabel = mode === 'blender' ? 'Suave Blender' : mode === 'rounded' ? 'Redondeada' : 'Simple';
      const pctSuffix = amount !== undefined ? ` · ${amount}%` : '';
      recordStep({actionType: 'subdivide', objectName: `${obj.name} (${modeLabel} nivel ${level}${pctSuffix})`, objects: nextObjects, targetId: obj.id});
      setModelingNotice(`${modeLabel} · Nivel ${level}${pctSuffix} · ${res.meshData.faces.length} caras`);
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
    subToolSlider: extraSub.sliderSession,
    subToolPick: extraSub.pickSession,
    startSubInset: extraSub.startInset,
    startSubBridgeFace: extraSub.startBridgeFace,
    executeSubFillHoles: extraSub.executeFillHoles,
    startSubConnectVertex: extraSub.startConnectVertex,
    startSubSlideVertex: extraSub.startSlideVertex,
    startSubLoopCut: extraSub.startLoopCut,
    startSubSlideEdge: extraSub.startSlideEdge,
    startSubBridgeEdge: extraSub.startBridgeEdge,
    startSubCreaseEdge: extraSub.startCreaseEdge,
    updateSubToolSlider: extraSub.updateSliderValue,
    cycleSubSlideDirection: extraSub.cycleSlideDirection,
    commitSubToolSlider: extraSub.commitSlider,
    cancelSubTool: extraSub.cancelSubTool,
    handlePickSecondSubTarget: extraSub.handlePickSecondTarget,
    bridgeOppositeSubFace: extraSub.bridgeOppositeFace,
    cutSession: cut.cutSession,
    mirrorSession: mirror.mirrorSession,
    modelingNotice,
    subdivideSelectedObject,
    startCutMode: cut.startCutMode,
    setCutPlaneTool: cut.setCutPlaneTool,
    setCutModeKind: cut.setCutModeKind,
    toggleCutThrough: cut.toggleCutThrough,
    undoKnifePoint: cut.undoKnifePoint,
    applyCutPlane: cut.applyCutPlane,
    applyCutByAxis: cut.applyCutByAxis,
    cancelCutMode: cut.cancelCutMode,
    startMirrorPlacement: mirror.startMirrorPlacement,
    enterFreeMirrorPlane: mirror.enterFreeMirrorPlane,
    toggleMirrorAxis: mirror.toggleMirrorAxis,
    setMirrorLineTool: mirror.setMirrorLineTool,
    toggleMirrorClipping: mirror.toggleMirrorClipping,
    bisectMirrorSeam: mirror.bisectMirrorSeam,
    acceptMirrorPlacement: mirror.acceptMirrorPlacement,
    cancelMirrorPlacement: mirror.cancelMirrorPlacement,
    disableMirror: mirror.disableMirror,
    clearAllModelingSessions,
  };
}
