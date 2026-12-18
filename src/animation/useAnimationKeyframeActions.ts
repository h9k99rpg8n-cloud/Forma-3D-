import {MutableRefObject, RefObject, useCallback, useState} from 'react';
import {
  AnimationClipRecord,
  AnimationCurveMode,
  AnimationKeyframe,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {SceneEngineController} from '../scene/SceneEngine';
import {
  clampAnimationTime,
  deleteTrackKeyframe,
  duplicateTrackKeyframe,
  moveTrackKeyframe,
  updateTrackKeyframeCurve,
  upsertTrackKeyframe,
} from './animationEval';
import {
  cloneAnimationClips,
  createAnimationClipRecord,
  formatSecondsShort,
} from './animationSerialization';
import {AnimationBasePoseMap, DEFAULT_ANIMATION_DURATION, ObjectTransformTuple} from './animationTypes';
import {AnimClipRecordStepFn} from './useAnimationClipActions';

export interface CopiedKeyframePayload {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  curveMode?: AnimationCurveMode;
  curveTension?: number;
}

export function useAnimationKeyframeActions(params: {
  animationsRef: MutableRefObject<AnimationClipRecord[]>;
  activeAnimIdRef: MutableRefObject<string | null>;
  currentTimeRef: MutableRefObject<number>;
  isPlayingRef: MutableRefObject<boolean>;
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  groupsRef: MutableRefObject<SceneGroupRecord[]>;
  controllerRef: RefObject<SceneEngineController | null>;
  activeAnimation: AnimationClipRecord | null;
  selectedKeyframeId: string | null;
  setAnimations: (anims: AnimationClipRecord[]) => void;
  setActiveAnimationId: (id: string | null) => void;
  setCurrentTime: (time: number) => void;
  setSelectedKeyframeId: (id: string | null) => void;
  stopPlayback: () => number;
  updateDomTimeVisuals: (timeSec: number) => void;
  persistAnimations: (nextAnims: AnimationClipRecord[], nextActiveId: string | null) => void;
  syncClipToEngine: (clip: AnimationClipRecord | null, timeSec: number) => void;
  buildBasePoses: () => AnimationBasePoseMap;
  recordStep: AnimClipRecordStepFn;
  showAnimNotice: (msg: string) => void;
}) {
  const {
    animationsRef,
    activeAnimIdRef,
    currentTimeRef,
    isPlayingRef,
    objectsRef,
    controllerRef,
    activeAnimation,
    selectedKeyframeId,
    setAnimations,
    setActiveAnimationId,
    setCurrentTime,
    setSelectedKeyframeId,
    stopPlayback,
    updateDomTimeVisuals,
    persistAnimations,
    syncClipToEngine,
    buildBasePoses,
    recordStep,
    showAnimNotice,
  } = params;

  const [copiedKeyframe, setCopiedKeyframe] = useState<CopiedKeyframePayload | null>(null);

  const addKeyframeAtCurrentTime = useCallback(
    (nodeId: string, nodeName: string, fallbackPose: ObjectTransformTuple) => {
      if (isPlayingRef.current) stopPlayback();
      const livePose = controllerRef.current?.getNodeTransform(nodeId) ?? fallbackPose;
      let workingAnims = animationsRef.current;
      let targetClip = workingAnims.find((c) => c.id === activeAnimIdRef.current) ?? null;

      if (!targetClip) {
        targetClip = createAnimationClipRecord('', DEFAULT_ANIMATION_DURATION, workingAnims);
        workingAnims = [...workingAnims, targetClip];
      }

      const res = upsertTrackKeyframe(targetClip, nodeId, currentTimeRef.current, livePose);
      const nextClip: AnimationClipRecord = {
        ...targetClip,
        duration: res.duration,
        tracks: res.tracks,
      };
      const nextAnims = workingAnims.map((c) => (c.id === nextClip.id ? nextClip : c));

      setSelectedKeyframeId(res.keyframeId);
      persistAnimations(nextAnims, nextClip.id);
      syncClipToEngine(nextClip, currentTimeRef.current);
      recordStep({
        actionType: 'anim_keyframe',
        objectName: nodeName,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextClip.id,
        targetId: nodeId,
      });
      showAnimNotice(
        `${res.updatedExisting ? 'Keyframe actualizado' : 'Keyframe'} en ${formatSecondsShort(currentTimeRef.current)}`
      );
    },
    [
      activeAnimIdRef, animationsRef, controllerRef, currentTimeRef, isPlayingRef,
      objectsRef, persistAnimations, recordStep, setSelectedKeyframeId, showAnimNotice,
      stopPlayback, syncClipToEngine,
    ]
  );

  const selectKeyframe = useCallback(
    (kf: AnimationKeyframe) => {
      if (isPlayingRef.current) stopPlayback();
      setSelectedKeyframeId(kf.id);
      setCurrentTime(kf.time);
      updateDomTimeVisuals(kf.time);
      controllerRef.current?.setAnimationClip(activeAnimation);
      controllerRef.current?.seekAnimation(kf.time, buildBasePoses());
    },
    [
      activeAnimation, buildBasePoses, controllerRef, isPlayingRef,
      setCurrentTime, setSelectedKeyframeId, stopPlayback, updateDomTimeVisuals,
    ]
  );

  const copyKeyframe = useCallback(
    (kf: AnimationKeyframe) => {
      setCopiedKeyframe({
        position: [...kf.position],
        rotation: [...kf.rotation],
        scale: [...kf.scale],
        curveMode: kf.curveMode,
        curveTension: kf.curveTension,
      });
      showAnimNotice(`Pose de ${formatSecondsShort(kf.time)} copiada`);
    },
    [showAnimNotice]
  );

  const pasteKeyframeAtCurrentTime = useCallback(
    (nodeId: string, nodeName: string) => {
      if (!copiedKeyframe) return;
      if (isPlayingRef.current) stopPlayback();
      const targetClip = animationsRef.current.find((c) => c.id === activeAnimIdRef.current);
      if (!targetClip) return;
      const res = upsertTrackKeyframe(targetClip, nodeId, currentTimeRef.current, copiedKeyframe);
      const trackWithCurve = updateTrackKeyframeCurve(
        {...targetClip, duration: res.duration, tracks: res.tracks},
        nodeId,
        res.keyframeId,
        copiedKeyframe.curveMode ?? 'normal',
        copiedKeyframe.curveTension
      );
      const nextClip: AnimationClipRecord = {
        ...targetClip,
        duration: res.duration,
        tracks: trackWithCurve,
      };
      const nextAnims = animationsRef.current.map((c) => (c.id === nextClip.id ? nextClip : c));
      setSelectedKeyframeId(res.keyframeId);
      persistAnimations(nextAnims, nextClip.id);
      syncClipToEngine(nextClip, currentTimeRef.current);
      recordStep({
        actionType: 'anim_keyframe',
        objectName: `Pegar keyframe en ${nodeName}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextClip.id,
        targetId: nodeId,
      });
      showAnimNotice(`Keyframe pegado en ${formatSecondsShort(currentTimeRef.current)}`);
    },
    [
      activeAnimIdRef, animationsRef, copiedKeyframe, currentTimeRef, isPlayingRef,
      objectsRef, persistAnimations, recordStep, setSelectedKeyframeId, showAnimNotice,
      stopPlayback, syncClipToEngine,
    ]
  );

  const duplicateKeyframeById = useCallback(
    (nodeId: string, nodeName: string, keyframeId: string) => {
      if (isPlayingRef.current) stopPlayback();
      const clip = animationsRef.current.find((c) => c.id === activeAnimIdRef.current);
      const sourceKf = clip?.tracks[nodeId]?.find((k) => k.id === keyframeId);
      if (!clip || !sourceKf) return;
      const dup = duplicateTrackKeyframe(clip, nodeId, sourceKf);
      const nextClip: AnimationClipRecord = {...clip, tracks: dup.tracks};
      const nextAnims = animationsRef.current.map((c) => (c.id === nextClip.id ? nextClip : c));
      setSelectedKeyframeId(dup.createdId);
      setCurrentTime(dup.createdTime);
      updateDomTimeVisuals(dup.createdTime);
      persistAnimations(nextAnims, nextClip.id);
      syncClipToEngine(nextClip, dup.createdTime);
      recordStep({
        actionType: 'anim_keyframe',
        objectName: `Duplicar keyframe en ${nodeName}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextClip.id,
        targetId: nodeId,
      });
      showAnimNotice(`Duplicado en ${formatSecondsShort(dup.createdTime)}`);
    },
    [
      activeAnimIdRef, animationsRef, isPlayingRef, objectsRef, persistAnimations,
      recordStep, setCurrentTime, setSelectedKeyframeId, showAnimNotice, stopPlayback,
      syncClipToEngine, updateDomTimeVisuals,
    ]
  );

  const setKeyframeCurve = useCallback(
    (nodeId: string, nodeName: string, keyframeId: string, curveMode: AnimationCurveMode, curveTension?: number) => {
      const clip = animationsRef.current.find((c) => c.id === activeAnimIdRef.current);
      if (!clip) return;
      const nextTracks = updateTrackKeyframeCurve(clip, nodeId, keyframeId, curveMode, curveTension);
      const nextClip: AnimationClipRecord = {...clip, tracks: nextTracks};
      const nextAnims = animationsRef.current.map((c) => (c.id === nextClip.id ? nextClip : c));
      persistAnimations(nextAnims, nextClip.id);
      syncClipToEngine(nextClip, currentTimeRef.current);
      recordStep({
        actionType: 'anim_keyframe',
        objectName: `Curva ${curveMode} · ${nodeName}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextClip.id,
        targetId: nodeId,
      });
    },
    [
      activeAnimIdRef, animationsRef, currentTimeRef, objectsRef,
      persistAnimations, recordStep, syncClipToEngine,
    ]
  );

  const previewMoveKeyframe = useCallback(
    (nodeId: string, keyframeId: string, nextTimeSec: number) => {
      if (!activeAnimation) return;
      const nextTrack = moveTrackKeyframe(activeAnimation, nodeId, keyframeId, nextTimeSec);
      const nextClip: AnimationClipRecord = {
        ...activeAnimation,
        tracks: {...activeAnimation.tracks, [nodeId]: nextTrack},
      };
      const moved = nextTrack.find((k) => k.id === keyframeId);
      const timeAfter = moved ? moved.time : clampAnimationTime(nextTimeSec, activeAnimation.duration);
      const nextAnims = animationsRef.current.map((c) => (c.id === nextClip.id ? nextClip : c));
      animationsRef.current = nextAnims;
      setAnimations(nextAnims);
      setSelectedKeyframeId(keyframeId);
      setCurrentTime(timeAfter);
      updateDomTimeVisuals(timeAfter);
      syncClipToEngine(nextClip, timeAfter);
    },
    [
      activeAnimation, animationsRef, setAnimations, setCurrentTime,
      setSelectedKeyframeId, syncClipToEngine, updateDomTimeVisuals,
    ]
  );

  const commitMoveKeyframe = useCallback(
    (nodeId: string, nodeName: string, keyframeId: string, nextTimeSec: number) => {
      const clip = animationsRef.current.find((c) => c.id === activeAnimIdRef.current);
      if (!clip) return;
      const nextTrack = moveTrackKeyframe(clip, nodeId, keyframeId, nextTimeSec);
      const nextClip: AnimationClipRecord = {
        ...clip,
        tracks: {...clip.tracks, [nodeId]: nextTrack},
      };
      const nextAnims = animationsRef.current.map((c) => (c.id === nextClip.id ? nextClip : c));
      const moved = nextTrack.find((k) => k.id === keyframeId);
      const timeAfter = moved ? moved.time : currentTimeRef.current;
      setCurrentTime(timeAfter);
      persistAnimations(nextAnims, nextClip.id);
      syncClipToEngine(nextClip, timeAfter);
      recordStep({
        actionType: 'anim_move_kf',
        objectName: nodeName,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextClip.id,
        targetId: nodeId,
      });
    },
    [
      activeAnimIdRef, animationsRef, currentTimeRef, objectsRef, persistAnimations,
      recordStep, setCurrentTime, syncClipToEngine,
    ]
  );

  const deleteKeyframeById = useCallback(
    (nodeId: string, nodeName: string, keyframeId: string) => {
      if (isPlayingRef.current) stopPlayback();
      const clip = animationsRef.current.find((c) => c.id === activeAnimIdRef.current);
      if (!clip) return;
      const nextTracks = deleteTrackKeyframe(clip, nodeId, keyframeId);
      const nextClip: AnimationClipRecord = {...clip, tracks: nextTracks};
      const nextAnims = animationsRef.current.map((c) => (c.id === nextClip.id ? nextClip : c));
      if (selectedKeyframeId === keyframeId) setSelectedKeyframeId(null);
      persistAnimations(nextAnims, nextClip.id);
      syncClipToEngine(nextClip, currentTimeRef.current);
      recordStep({
        actionType: 'anim_delete_kf',
        objectName: nodeName,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextClip.id,
        targetId: nodeId,
      });
      showAnimNotice('Keyframe eliminado');
    },
    [
      activeAnimIdRef, animationsRef, currentTimeRef, isPlayingRef, objectsRef,
      persistAnimations, recordStep, selectedKeyframeId, setSelectedKeyframeId,
      showAnimNotice, stopPlayback, syncClipToEngine,
    ]
  );

  const applyAnimationSnapshotFromHistory = useCallback(
    (nextAnims: AnimationClipRecord[], nextActiveId: string | null) => {
      if (isPlayingRef.current) stopPlayback();
      const cloned = cloneAnimationClips(nextAnims);
      const resolvedId =
        nextActiveId && cloned.some((c) => c.id === nextActiveId)
          ? nextActiveId
          : (cloned[0]?.id ?? null);
      animationsRef.current = cloned;
      activeAnimIdRef.current = resolvedId;
      setAnimations(cloned);
      setActiveAnimationId(resolvedId);
      setSelectedKeyframeId(null);
      const active = cloned.find((c) => c.id === resolvedId) ?? null;
      const nextT = clampAnimationTime(currentTimeRef.current, active?.duration ?? DEFAULT_ANIMATION_DURATION);
      setCurrentTime(nextT);
      syncClipToEngine(active, nextT);
    },
    [
      activeAnimIdRef, animationsRef, currentTimeRef, isPlayingRef, setActiveAnimationId,
      setAnimations, setCurrentTime, setSelectedKeyframeId, stopPlayback, syncClipToEngine,
    ]
  );

  const syncAfterExternalAnimationsChange = useCallback(
    (nextAnims: AnimationClipRecord[]) => {
      const resolvedId =
        activeAnimIdRef.current && nextAnims.some((c) => c.id === activeAnimIdRef.current)
          ? activeAnimIdRef.current
          : (nextAnims[0]?.id ?? null);
      animationsRef.current = nextAnims;
      activeAnimIdRef.current = resolvedId;
      setAnimations(nextAnims);
      setActiveAnimationId(resolvedId);
    },
    [activeAnimIdRef, animationsRef, setActiveAnimationId, setAnimations]
  );

  return {
    copiedKeyframe,
    addKeyframeAtCurrentTime,
    selectKeyframe,
    copyKeyframe,
    pasteKeyframeAtCurrentTime,
    duplicateKeyframeById,
    setKeyframeCurve,
    previewMoveKeyframe,
    commitMoveKeyframe,
    deleteKeyframeById,
    applyAnimationSnapshotFromHistory,
    syncAfterExternalAnimationsChange,
  };
}
