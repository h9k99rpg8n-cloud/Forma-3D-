import {RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {isRadiusScalableKind} from '../scene/sceneCameraCatalog';
import {SceneEngineController} from '../scene/SceneEngine';
import {ObjectTransformPayload} from '../scene/transformController';
import {DEFAULT_LIGHT_RADIUS} from '../scene/transformMath';
import {EditorMode, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {ObjectTransformTuple} from './animationTypes';

export function useAnimationTransformBridge(params: {
  editorMode: EditorMode;
  poseResetKey: string;
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  controllerRef: RefObject<SceneEngineController | null>;
  previewModelingLive: (payload: ObjectTransformPayload) => void;
  commitModelingTransform: (payload: ObjectTransformPayload) => void;
}) {
  const {
    editorMode,
    poseResetKey,
    selectedObject,
    selectedGroup,
    controllerRef,
    previewModelingLive,
    commitModelingTransform,
  } = params;

  const [liveAnimPose, setLiveAnimPose] = useState<(ObjectTransformTuple & {id: string}) | null>(null);
  const rafRef = useRef<number>(0);
  const pendingRef = useRef<(ObjectTransformTuple & {id: string}) | null>(null);

  useEffect(() => () => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
  }, []);

  const selectedId = selectedObject?.id ?? selectedGroup?.id ?? null;
  useEffect(() => {
    pendingRef.current = null;
    setLiveAnimPose(null);
  }, [selectedId, editorMode, poseResetKey]);

  const clearLiveAnimPose = useCallback(() => {
    pendingRef.current = null;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setLiveAnimPose(null);
  }, []);

  const handleViewportTransformLive = useCallback(
    (payload: ObjectTransformPayload) => {
      if (editorMode !== 'animation') {
        previewModelingLive(payload);
        return;
      }
      pendingRef.current = {
        id: payload.id,
        position: payload.position,
        rotation: payload.rotation,
        scale: payload.scale,
      };
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        if (pendingRef.current) setLiveAnimPose(pendingRef.current);
      });
    },
    [editorMode, previewModelingLive]
  );

  const handleViewportTransformCommit = useCallback(
    (payload: ObjectTransformPayload) => {
      if (editorMode !== 'animation') {
        commitModelingTransform(payload);
        return;
      }
      pendingRef.current = null;
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      setLiveAnimPose({
        id: payload.id,
        position: [...payload.position],
        rotation: [...payload.rotation],
        scale: [...payload.scale],
      });
    },
    [commitModelingTransform, editorMode]
  );

  const previewAnimNumericTransform = useCallback(
    (
      id: string,
      position: [number, number, number],
      rotation: [number, number, number],
      scale: [number, number, number]
    ) => {
      controllerRef.current?.previewObjectTransform(id, position, rotation, scale);
      setLiveAnimPose({id, position: [...position], rotation: [...rotation], scale: [...scale]});
    },
    [controllerRef]
  );

  const getCurrentPoseForId = useCallback(
    (id: string): ObjectTransformTuple => {
      const fromEngine = controllerRef.current?.getNodeTransform(id);
      if (fromEngine) return fromEngine;
      if (liveAnimPose?.id === id) {
        return {
          position: [...liveAnimPose.position],
          rotation: [...liveAnimPose.rotation],
          scale: [...liveAnimPose.scale],
        };
      }
      const target =
        (selectedObject?.id === id ? selectedObject : null) ??
        (selectedGroup?.id === id ? selectedGroup : null);
      return {
        position: target ? [...target.position] : [0, 0, 0],
        rotation: target?.rotation ? [...target.rotation] : [0, 0, 0],
        scale: target?.scale ? [...target.scale] : [1, 1, 1],
      };
    },
    [controllerRef, liveAnimPose, selectedGroup, selectedObject]
  );

  const commitAnimNumericTransform = useCallback(
    (id: string, mode: 'move' | 'rotate' | 'scale', nextValues: [number, number, number]) => {
      const current = getCurrentPoseForId(id);
      const nextPose: ObjectTransformTuple = {
        position: mode === 'move' ? [...nextValues] : current.position,
        rotation: mode === 'rotate' ? [...nextValues] : current.rotation,
        scale: mode === 'scale' ? [...nextValues] : current.scale,
      };
      previewAnimNumericTransform(id, nextPose.position, nextPose.rotation, nextPose.scale);
    },
    [getCurrentPoseForId, previewAnimNumericTransform]
  );

  const resetAnimTransformGroup = useCallback(
    (id: string, mode: 'move' | 'rotate' | 'scale') => {
      const isRadiusRig = selectedObject?.id === id && isRadiusScalableKind(selectedObject.kind);
      const defaults: [number, number, number] =
        mode === 'scale'
          ? (isRadiusRig ? [DEFAULT_LIGHT_RADIUS, DEFAULT_LIGHT_RADIUS, DEFAULT_LIGHT_RADIUS] : [1, 1, 1])
          : [0, 0, 0];
      commitAnimNumericTransform(id, mode, defaults);
    },
    [commitAnimNumericTransform, selectedObject]
  );

  return {
    liveAnimPose,
    clearLiveAnimPose,
    handleViewportTransformLive,
    handleViewportTransformCommit,
    previewAnimNumericTransform,
    commitAnimNumericTransform,
    resetAnimTransformGroup,
  };
}
