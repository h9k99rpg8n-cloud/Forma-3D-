import {MutableRefObject, RefObject, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {makeBoneTrackId} from '../bones/boneTypes';
import {
  AnimationClipRecord,
  EditorMode,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
} from '../types/forma';
import {SceneEngineController} from '../scene/SceneEngine';
import {clampAnimationTime} from './animationEval';
import {cloneAnimationClips, formatSecondsShort, formatTimecodeClock} from './animationSerialization';
import {AnimationBasePoseMap, DEFAULT_ANIMATION_DURATION, DEFAULT_TIMELINE_PX_PER_SEC} from './animationTypes';
import {AnimClipRecordStepFn, useAnimationClipActions} from './useAnimationClipActions';
import {useAnimationKeyframeActions} from './useAnimationKeyframeActions';

export function buildAnimationBasePoseMap(
  objects: SceneObjectRecord[],
  groups: SceneGroupRecord[]
): AnimationBasePoseMap {
  const map: AnimationBasePoseMap = {};
  for (const obj of objects) {
    map[obj.id] = {
      position: [...obj.position],
      rotation: obj.rotation ? [...obj.rotation] : [0, 0, 0],
      scale: obj.scale ? [...obj.scale] : [1, 1, 1],
    };
    if (obj.bones && obj.bones.length > 0) {
      for (const bone of obj.bones) {
        map[makeBoneTrackId(obj.id, bone.id)] = {
          position: [...bone.position],
          rotation: [...bone.rotation],
          scale: [1, 1, 1],
        };
      }
    }
  }
  for (const grp of groups) {
    map[grp.id] = {
      position: [...grp.position],
      rotation: grp.rotation ? [...grp.rotation] : [0, 0, 0],
      scale: grp.scale ? [...grp.scale] : [1, 1, 1],
    };
  }
  return map;
}

export function useSceneAnimationState(params: {
  projectId: string;
  initialAnimations: AnimationClipRecord[] | undefined;
  initialActiveAnimationId: string | null | undefined;
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  foldersRef: MutableRefObject<SceneFolderRecord[]>;
  groupsRef: MutableRefObject<SceneGroupRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  skyRef: MutableRefObject<SkySettings>;
  controllerRef: RefObject<SceneEngineController | null>;
  saveFnRef: MutableRefObject<
    (
      projectId: string,
      objects: SceneObjectRecord[],
      selectedObjectId: string | null,
      sky?: SkySettings,
      thumbnailDataUrl?: string | null,
      folders?: SceneFolderRecord[],
      groups?: SceneGroupRecord[],
      animations?: AnimationClipRecord[],
      activeAnimationId?: string | null
    ) => Promise<void>
  >;
  recordStep: AnimClipRecordStepFn;
  onBeforeEnterAnimation: () => void;
  onAfterExitAnimation: () => void;
}) {
  const {
    projectId, initialAnimations, initialActiveAnimationId,
    objectsRef, foldersRef, groupsRef, selectedIdRef, skyRef, controllerRef,
    saveFnRef, recordStep, onBeforeEnterAnimation, onAfterExitAnimation,
  } = params;

  const initAnims = useMemo(() => cloneAnimationClips(initialAnimations), [initialAnimations]);
  const initActive =
    initialActiveAnimationId && initAnims.some((c) => c.id === initialActiveAnimationId)
      ? initialActiveAnimationId
      : (initAnims[0]?.id ?? null);

  const [editorMode, setEditorMode] = useState<EditorMode>('modeling');
  const [animations, setAnimations] = useState<AnimationClipRecord[]>(initAnims);
  const [activeAnimationId, setActiveAnimationId] = useState<string | null>(initActive);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(null);
  const [animNotice, setAnimNotice] = useState<string | null>(null);

  const editorModeRef = useRef<EditorMode>(editorMode);
  editorModeRef.current = editorMode;
  const animationsRef = useRef<AnimationClipRecord[]>(animations);
  animationsRef.current = animations;
  const activeAnimIdRef = useRef<string | null>(activeAnimationId);
  activeAnimIdRef.current = activeAnimationId;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const playheadElRef = useRef<HTMLDivElement | null>(null);
  const clockTextElRef = useRef<HTMLSpanElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showAnimNotice = useCallback((msg: string) => {
    setAnimNotice(msg);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setAnimNotice(null);
      noticeTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => () => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
  }, []);

  const activeAnimation = useMemo(
    () => animations.find((c) => c.id === activeAnimationId) ?? null,
    [animations, activeAnimationId]
  );

  const buildBasePoses = useCallback(
    () => buildAnimationBasePoseMap(objectsRef.current, groupsRef.current),
    [groupsRef, objectsRef]
  );

  const updateDomTimeVisuals = useCallback((timeSec: number) => {
    currentTimeRef.current = timeSec;
    if (playheadElRef.current) {
      const px = timeSec * DEFAULT_TIMELINE_PX_PER_SEC;
      playheadElRef.current.style.transform = `translate3d(${px.toFixed(2)}px, 0, 0)`;
    }
    if (clockTextElRef.current) {
      clockTextElRef.current.textContent = `${formatTimecodeClock(timeSec)} · ${formatSecondsShort(timeSec)}`;
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) updateDomTimeVisuals(currentTime);
  }, [currentTime, editorMode, activeAnimationId, isPlaying, updateDomTimeVisuals]);

  const persistAnimations = useCallback(
    (nextAnims: AnimationClipRecord[], nextActiveId: string | null) => {
      animationsRef.current = nextAnims;
      activeAnimIdRef.current = nextActiveId;
      setAnimations(nextAnims);
      setActiveAnimationId(nextActiveId);
      void saveFnRef.current(
        projectId, objectsRef.current, selectedIdRef.current, skyRef.current,
        undefined, foldersRef.current, groupsRef.current, nextAnims, nextActiveId
      );
    },
    [foldersRef, groupsRef, objectsRef, projectId, saveFnRef, selectedIdRef, skyRef]
  );

  const syncClipToEngine = useCallback(
    (clip: AnimationClipRecord | null, timeSec: number) => {
      controllerRef.current?.setAnimationClip(clip);
      if (editorModeRef.current === 'animation') {
        controllerRef.current?.seekAnimation(timeSec, buildBasePoses());
      }
    },
    [buildBasePoses, controllerRef]
  );

  const stopPlayback = useCallback((): number => {
    const stoppedAt = controllerRef.current?.stopAnimationPlayback() ?? currentTimeRef.current;
    isPlayingRef.current = false;
    setIsPlaying(false);
    const clamped = clampAnimationTime(stoppedAt, activeAnimation?.duration ?? DEFAULT_ANIMATION_DURATION);
    setCurrentTime(clamped);
    updateDomTimeVisuals(clamped);
    return clamped;
  }, [activeAnimation?.duration, controllerRef, updateDomTimeVisuals]);

  const enterAnimationMode = useCallback(() => {
    if (editorModeRef.current === 'animation') return;
    onBeforeEnterAnimation();
    setEditorMode('animation');
    editorModeRef.current = 'animation';
    const clip = animationsRef.current.find((c) => c.id === activeAnimIdRef.current) ?? null;
    const clamped = clampAnimationTime(currentTimeRef.current, clip?.duration ?? DEFAULT_ANIMATION_DURATION);
    setCurrentTime(clamped);
    controllerRef.current?.setAnimationClip(clip);
    controllerRef.current?.seekAnimation(clamped, buildBasePoses());
  }, [buildBasePoses, controllerRef, onBeforeEnterAnimation]);

  const exitAnimationMode = useCallback(() => {
    if (editorModeRef.current === 'modeling') return;
    if (isPlayingRef.current) stopPlayback();
    else controllerRef.current?.stopAnimationPlayback();
    setEditorMode('modeling');
    editorModeRef.current = 'modeling';
    setSelectedKeyframeId(null);
    controllerRef.current?.restoreAnimationBasePoses(buildBasePoses());
    onAfterExitAnimation();
  }, [buildBasePoses, controllerRef, onAfterExitAnimation, stopPlayback]);

  const toggleEditorMode = useCallback(() => {
    if (editorModeRef.current === 'animation') exitAnimationMode();
    else enterAnimationMode();
  }, [enterAnimationMode, exitAnimationMode]);

  const seekTime = useCallback(
    (timeSec: number) => {
      if (isPlayingRef.current) stopPlayback();
      const nextT = clampAnimationTime(timeSec, activeAnimation?.duration ?? DEFAULT_ANIMATION_DURATION);
      setCurrentTime(nextT);
      updateDomTimeVisuals(nextT);
      controllerRef.current?.setAnimationClip(activeAnimation);
      controllerRef.current?.seekAnimation(nextT, buildBasePoses());
      const selId = selectedIdRef.current;
      const track = selId && activeAnimation ? activeAnimation.tracks[selId] : undefined;
      const match = track?.find((kf) => Math.abs(kf.time - nextT) <= 0.03);
      setSelectedKeyframeId(match ? match.id : null);
    },
    [activeAnimation, buildBasePoses, controllerRef, selectedIdRef, stopPlayback, updateDomTimeVisuals]
  );

  const togglePlayback = useCallback(() => {
    if (!activeAnimation) {
      showAnimNotice('Crea una animación con + para reproducir');
      return;
    }
    if (isPlayingRef.current) {
      stopPlayback();
      return;
    }
    setSelectedKeyframeId(null);
    controllerRef.current?.setAnimationClip(activeAnimation);
    isPlayingRef.current = true;
    setIsPlaying(true);
    controllerRef.current?.startAnimationPlayback(currentTimeRef.current, updateDomTimeVisuals);
  }, [activeAnimation, controllerRef, showAnimNotice, stopPlayback, updateDomTimeVisuals]);

  const clipActions = useAnimationClipActions({
    animationsRef, activeAnimIdRef, currentTimeRef, isPlayingRef, objectsRef, selectedIdRef,
    activeAnimation, setCurrentTime, setSelectedKeyframeId, stopPlayback,
    persistAnimations, syncClipToEngine, recordStep, showAnimNotice,
  });

  const keyframeActions = useAnimationKeyframeActions({
    animationsRef, activeAnimIdRef, currentTimeRef, isPlayingRef, objectsRef, groupsRef,
    controllerRef, activeAnimation, selectedKeyframeId,
    setAnimations, setActiveAnimationId, setCurrentTime, setSelectedKeyframeId,
    stopPlayback, updateDomTimeVisuals, persistAnimations, syncClipToEngine,
    buildBasePoses, recordStep, showAnimNotice,
  });

  const appendImportedClips = useCallback(
    (incomingClips: AnimationClipRecord[]) => {
      if (incomingClips.length === 0) return;
      const cloned = cloneAnimationClips(incomingClips);
      const nextAnims = [...animationsRef.current, ...cloned];
      const nextActive = activeAnimIdRef.current ?? cloned[0]?.id ?? null;
      persistAnimations(nextAnims, nextActive);
      const activeClip = nextAnims.find((c) => c.id === nextActive) ?? null;
      syncClipToEngine(activeClip, currentTimeRef.current);
      showAnimNotice(
        cloned.length === 1
          ? `Animación «${cloned[0].name}» importada`
          : `${cloned.length} animaciones importadas`
      );
    },
    [persistAnimations, showAnimNotice, syncClipToEngine]
  );

  const clearSelectedKeyframe = useCallback(() => setSelectedKeyframeId(null), []);

  return {
    editorMode, animations, animationsRef, activeAnimationId, activeAnimIdRef,
    activeAnimation, currentTime, isPlaying, selectedKeyframeId, animNotice,
    playheadElRef, clockTextElRef,
    enterAnimationMode, exitAnimationMode, toggleEditorMode,
    seekTime, togglePlayback, stopPlayback, clearSelectedKeyframe, appendImportedClips,
    ...clipActions,
    ...keyframeActions,
  };
}
