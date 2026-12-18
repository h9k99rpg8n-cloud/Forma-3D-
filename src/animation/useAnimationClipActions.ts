import {MutableRefObject, useCallback} from 'react';
import {AnimationClipRecord, SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from '../scene/historyCommands';
import {clampAnimationDuration, clampAnimationTime, trimAnimationClipDuration} from './animationEval';
import {createAnimationClipRecord, formatSecondsShort} from './animationSerialization';
import {DEFAULT_ANIMATION_DURATION} from './animationTypes';

export interface AnimClipRecordStepFn {
  (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    animations?: AnimationClipRecord[];
    activeAnimationId?: string | null;
    targetId: string | null;
  }): void;
}

export function useAnimationClipActions(params: {
  animationsRef: MutableRefObject<AnimationClipRecord[]>;
  activeAnimIdRef: MutableRefObject<string | null>;
  currentTimeRef: MutableRefObject<number>;
  isPlayingRef: MutableRefObject<boolean>;
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  activeAnimation: AnimationClipRecord | null;
  setCurrentTime: (time: number) => void;
  setSelectedKeyframeId: (id: string | null) => void;
  stopPlayback: () => number;
  persistAnimations: (nextAnims: AnimationClipRecord[], nextActiveId: string | null) => void;
  syncClipToEngine: (clip: AnimationClipRecord | null, timeSec: number) => void;
  recordStep: AnimClipRecordStepFn;
  showAnimNotice: (msg: string) => void;
}) {
  const {
    animationsRef,
    activeAnimIdRef,
    currentTimeRef,
    isPlayingRef,
    objectsRef,
    selectedIdRef,
    activeAnimation,
    setCurrentTime,
    setSelectedKeyframeId,
    stopPlayback,
    persistAnimations,
    syncClipToEngine,
    recordStep,
    showAnimNotice,
  } = params;

  const createAnimation = useCallback(
    (rawName: string, duration = DEFAULT_ANIMATION_DURATION) => {
      if (isPlayingRef.current) stopPlayback();
      const clip = createAnimationClipRecord(rawName, duration, animationsRef.current);
      const nextAnims = [...animationsRef.current, clip];
      setCurrentTime(0);
      setSelectedKeyframeId(null);
      persistAnimations(nextAnims, clip.id);
      syncClipToEngine(clip, 0);
      recordStep({
        actionType: 'anim_clip',
        objectName: `Nueva animación ${clip.name}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: clip.id,
        targetId: selectedIdRef.current,
      });
      showAnimNotice(`Animación «${clip.name}» creada`);
      return clip;
    },
    [
      animationsRef, isPlayingRef, objectsRef, persistAnimations, recordStep,
      selectedIdRef, setCurrentTime, setSelectedKeyframeId, showAnimNotice,
      stopPlayback, syncClipToEngine,
    ]
  );

  const selectAnimation = useCallback(
    (clipId: string) => {
      if (isPlayingRef.current) stopPlayback();
      const target = animationsRef.current.find((c) => c.id === clipId);
      if (!target) return;
      const nextT = clampAnimationTime(currentTimeRef.current, target.duration);
      setCurrentTime(nextT);
      setSelectedKeyframeId(null);
      persistAnimations(animationsRef.current, target.id);
      syncClipToEngine(target, nextT);
    },
    [
      animationsRef, currentTimeRef, isPlayingRef, persistAnimations,
      setCurrentTime, setSelectedKeyframeId, stopPlayback, syncClipToEngine,
    ]
  );

  const updateAnimationMeta = useCallback(
    (clipId: string, patch: {name?: string; duration?: number}) => {
      if (isPlayingRef.current) stopPlayback();
      let updatedClip: AnimationClipRecord | null = null;
      const nextAnims = animationsRef.current.map((clip) => {
        if (clip.id !== clipId) return clip;
        const nextName = patch.name !== undefined && patch.name.trim() ? patch.name.trim() : clip.name;
        const nextDur = patch.duration !== undefined ? clampAnimationDuration(patch.duration) : clip.duration;
        updatedClip = {...clip, name: nextName, duration: nextDur};
        return updatedClip;
      });
      if (!updatedClip) return;
      const updated = updatedClip as AnimationClipRecord;
      const nextT = clampAnimationTime(currentTimeRef.current, updated.duration);
      setCurrentTime(nextT);
      persistAnimations(nextAnims, activeAnimIdRef.current);
      syncClipToEngine(
        updated.id === activeAnimIdRef.current ? updated : activeAnimation,
        nextT
      );
      recordStep({
        actionType: 'anim_clip',
        objectName: `Editar animación ${updated.name}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: activeAnimIdRef.current,
        targetId: selectedIdRef.current,
      });
    },
    [
      activeAnimIdRef, activeAnimation, animationsRef, currentTimeRef, isPlayingRef,
      objectsRef, persistAnimations, recordStep, selectedIdRef, setCurrentTime,
      stopPlayback, syncClipToEngine,
    ]
  );

  const trimAnimation = useCallback(
    (cutTimeSec: number) => {
      if (isPlayingRef.current) stopPlayback();
      const target = animationsRef.current.find((c) => c.id === activeAnimIdRef.current);
      if (!target) return;
      const trimmed = trimAnimationClipDuration(target, cutTimeSec);
      const nextAnims = animationsRef.current.map((c) => (c.id === trimmed.id ? trimmed : c));
      const nextT = clampAnimationTime(currentTimeRef.current, trimmed.duration);
      setCurrentTime(nextT);
      persistAnimations(nextAnims, trimmed.id);
      syncClipToEngine(trimmed, nextT);
      recordStep({
        actionType: 'anim_clip',
        objectName: `Cortar animación ${trimmed.name}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: trimmed.id,
        targetId: selectedIdRef.current,
      });
      showAnimNotice(`Clip cortado a ${formatSecondsShort(trimmed.duration)}`);
    },
    [
      activeAnimIdRef, animationsRef, currentTimeRef, isPlayingRef, objectsRef,
      persistAnimations, recordStep, selectedIdRef, setCurrentTime, showAnimNotice,
      stopPlayback, syncClipToEngine,
    ]
  );

  const deleteAnimation = useCallback(
    (clipId: string) => {
      if (isPlayingRef.current) stopPlayback();
      const target = animationsRef.current.find((c) => c.id === clipId);
      if (!target) return;
      const nextAnims = animationsRef.current.filter((c) => c.id !== clipId);
      const nextActive =
        activeAnimIdRef.current === clipId ? (nextAnims[0]?.id ?? null) : activeAnimIdRef.current;
      const nextClip = nextAnims.find((c) => c.id === nextActive) ?? null;
      const nextT = clampAnimationTime(currentTimeRef.current, nextClip?.duration ?? DEFAULT_ANIMATION_DURATION);
      setCurrentTime(nextT);
      setSelectedKeyframeId(null);
      persistAnimations(nextAnims, nextActive);
      syncClipToEngine(nextClip, nextT);
      recordStep({
        actionType: 'anim_clip',
        objectName: `Eliminar animación ${target.name}`,
        objects: objectsRef.current,
        animations: nextAnims,
        activeAnimationId: nextActive,
        targetId: selectedIdRef.current,
      });
      showAnimNotice(`Animación «${target.name}» eliminada`);
    },
    [
      activeAnimIdRef, animationsRef, currentTimeRef, isPlayingRef, objectsRef,
      persistAnimations, recordStep, selectedIdRef, setCurrentTime,
      setSelectedKeyframeId, showAnimNotice, stopPlayback, syncClipToEngine,
    ]
  );

  return {createAnimation, selectAnimation, updateAnimationMeta, trimAnimation, deleteAnimation};
}
