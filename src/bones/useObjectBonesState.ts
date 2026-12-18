import {Dispatch, MutableRefObject, RefObject, SetStateAction, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ObjectTransformTuple} from '../animation/animationTypes';
import {HistoryActionType} from '../scene/historyCommands';
import {SceneEngineController} from '../scene/SceneEngine';
import {SceneAnimationHistoryBridge} from '../scene/useSceneObjectsState';
import {
  AnimationClipRecord, EditorMode, SceneFolderRecord, SceneGroupRecord,
  SceneObjectRecord, SkySettings, TransformToolMode,
} from '../types/forma';
import {BoneControllerPayload, BoneEditMode} from './boneSceneController';
import {
  addBoneToObjectsList,
  BonePropPatch,
  deleteBoneFromObjectsList,
  updateBonePropsInObjectsList,
  updateBoneRestInObjectsList,
} from './boneStateMutations';
import {isBoneEligibleKind, makeBoneTrackId, ObjectBoneRecord} from './boneTypes';

export type {BonePropPatch};

type RecordBoneStepFn = (step: {
  actionType: Exclude<HistoryActionType, 'base'>;
  objectName: string;
  objects: SceneObjectRecord[];
  folders?: SceneFolderRecord[];
  groups?: SceneGroupRecord[];
  animations?: AnimationClipRecord[];
  activeAnimationId?: string | null;
  targetId: string | null;
  sky?: SkySettings;
}) => void;

export function useObjectBonesState(params: {
  objects: SceneObjectRecord[];
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedObject: SceneObjectRecord | null;
  selectedObjectId: string | null;
  selectedLocked: boolean;
  multiSelectMode: boolean;
  editorMode: EditorMode;
  boneModeOpen: boolean;
  setBoneModeOpen: (open: boolean) => void;
  animPoseResetKey: string;
  ready: boolean;
  controllerRef: RefObject<SceneEngineController | null>;
  animBridgeRef?: MutableRefObject<SceneAnimationHistoryBridge | null>;
  selectObjectById: (objectId: string | null) => void;
  commitObjects: (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => void;
  recordStep: RecordBoneStepFn;
  setActiveTool: Dispatch<SetStateAction<TransformToolMode>>;
}) {
  const {
    objects, objectsRef, selectedObject, selectedObjectId, selectedLocked, multiSelectMode,
    editorMode, boneModeOpen, setBoneModeOpen, animPoseResetKey, ready, controllerRef,
    animBridgeRef, selectObjectById, commitObjects, recordStep, setActiveTool,
  } = params;

  const [selectedBoneId, setSelectedBoneId] = useState<string | null>(null);
  const [boneEditorOpen, setBoneEditorOpen] = useState(false);
  const [liveBoneRest, setLiveBoneRest] = useState<BoneControllerPayload | null>(null);
  const [liveBoneAnimPose, setLiveBoneAnimPose] = useState<BoneControllerPayload | null>(null);

  const pendingBoneSelectRef = useRef<{objectId: string; boneId: string} | null>(null);
  const animRafRef = useRef<number>(0);
  const pendingAnimRef = useRef<BoneControllerPayload | null>(null);
  const prevBonesMapRef = useRef<Map<string, ObjectBoneRecord[] | undefined>>(new Map());

  useEffect(() => () => { if (animRafRef.current) window.cancelAnimationFrame(animRafRef.current); }, []);

  useEffect(() => {
    const pending = pendingBoneSelectRef.current;
    if (pending && pending.objectId === selectedObjectId) {
      pendingBoneSelectRef.current = null;
      setSelectedBoneId(pending.boneId);
    } else {
      setSelectedBoneId(null);
    }
    setLiveBoneRest(null);
    setLiveBoneAnimPose(null);
  }, [selectedObjectId]);

  useEffect(() => {
    setLiveBoneRest(null);
    setLiveBoneAnimPose(null);
    if (editorMode === 'modeling') setBoneEditorOpen(false);
  }, [editorMode]);

  useEffect(() => {
    pendingAnimRef.current = null;
    setLiveBoneAnimPose(null);
  }, [animPoseResetKey]);

  useEffect(() => {
    if (selectedBoneId && !selectedObject?.bones?.some((b) => b.id === selectedBoneId)) {
      setSelectedBoneId(null);
    }
  }, [selectedBoneId, selectedObject?.bones]);

  useEffect(() => {
    if (!ready) return;
    let changed = false;
    const nextMap = new Map<string, ObjectBoneRecord[] | undefined>();
    for (const obj of objects) {
      nextMap.set(obj.id, obj.bones);
      if (prevBonesMapRef.current.get(obj.id) !== obj.bones) changed = true;
    }
    if (prevBonesMapRef.current.size !== nextMap.size) changed = true;
    prevBonesMapRef.current = nextMap;
    if (changed) controllerRef.current?.syncObjectBones(objects);
  }, [controllerRef, objects, ready]);

  const canEditSelectedBones = Boolean(
    selectedObject && selectedObject.visible !== false && !selectedLocked && !multiSelectMode && isBoneEligibleKind(selectedObject.kind)
  );

  useEffect(() => {
    if (!ready) return;
    const mode: BoneEditMode =
      editorMode === 'animation' ? 'animation' : boneModeOpen && canEditSelectedBones ? 'modeling' : 'off';
    const boneActive = mode === 'animation' || mode === 'modeling';
    controllerRef.current?.setBoneContext({
      mode,
      objectId: canEditSelectedBones ? selectedObjectId : null,
      boneId: canEditSelectedBones && boneActive ? selectedBoneId : null,
    });
  }, [boneModeOpen, canEditSelectedBones, controllerRef, editorMode, ready, selectedBoneId, selectedObjectId]);

  const selectedObjectBones = useMemo(
    () => (canEditSelectedBones && selectedObject?.bones ? selectedObject.bones : []),
    [canEditSelectedBones, selectedObject?.bones]
  );

  const selectedBone = useMemo((): ObjectBoneRecord | null => {
    if (!selectedObject || !selectedBoneId) return null;
    const found = selectedObjectBones.find((b) => b.id === selectedBoneId) ?? null;
    if (!found) return null;
    if (liveBoneRest && liveBoneRest.objectId === selectedObject.id && liveBoneRest.boneId === found.id) {
      return {
        ...found,
        position: [...liveBoneRest.position],
        rotation: [...liveBoneRest.rotation],
        scale: [...liveBoneRest.scale],
      };
    }
    return found;
  }, [liveBoneRest, selectedBoneId, selectedObject, selectedObjectBones]);

  const handleBoneSelectFromViewport = useCallback(
    (objectId: string, boneId: string) => {
      if (multiSelectMode) return;
      const obj = objectsRef.current.find((o) => o.id === objectId);
      if (!obj || !isBoneEligibleKind(obj.kind)) return;
      if (selectedObjectId !== objectId) {
        pendingBoneSelectRef.current = {objectId, boneId};
        selectObjectById(objectId);
      } else {
        setSelectedBoneId(boneId);
      }
      setActiveTool((prev) => (prev === 'select' ? 'move' : prev));
      setLiveBoneRest(null);
      setLiveBoneAnimPose(null);
    },
    [multiSelectMode, objectsRef, selectObjectById, selectedObjectId, setActiveTool]
  );

  const addBoneToObject = useCallback(
    (objectId: string, parentBoneId: string | null = null) => {
      const res = addBoneToObjectsList(objectsRef.current, objectId, parentBoneId);
      if (!res) return;
      setLiveBoneRest(null);
      commitObjects(res.objects, objectId);
      controllerRef.current?.syncObjectBones(res.objects);
      recordStep({actionType: 'bone_add', objectName: `${res.targetName} · ${res.addedBone.name}`, objects: res.objects, targetId: objectId});
      setSelectedBoneId(res.addedBone.id);
      if (editorMode === 'modeling') { setBoneModeOpen(true); setActiveTool('move'); }
    },
    [commitObjects, controllerRef, editorMode, objectsRef, recordStep, setActiveTool, setBoneModeOpen]
  );

  const handleBoneRestLive = useCallback((payload: BoneControllerPayload) => setLiveBoneRest(payload), []);

  const handleBoneRestCommit = useCallback(
    (payload: BoneControllerPayload) => {
      setLiveBoneRest(null);
      const res = updateBoneRestInObjectsList(
        objectsRef.current,
        payload.objectId,
        payload.boneId,
        payload.position,
        payload.rotation,
        payload.scale
      );
      if (!res) return;
      commitObjects(res.objects, payload.objectId);
      controllerRef.current?.syncObjectBones(res.objects);
      recordStep({actionType: 'bone_transform', objectName: res.label, objects: res.objects, targetId: payload.objectId});
    },
    [commitObjects, controllerRef, objectsRef, recordStep]
  );

  const updateBoneProps = useCallback(
    (objectId: string, boneId: string, patch: BonePropPatch) => {
      const res = updateBonePropsInObjectsList(objectsRef.current, objectId, boneId, patch);
      if (!res) return;
      commitObjects(res.objects, objectId);
      controllerRef.current?.syncObjectBones(res.objects);
      recordStep({actionType: 'bone_edit', objectName: res.label, objects: res.objects, targetId: objectId});
    },
    [commitObjects, controllerRef, objectsRef, recordStep]
  );

  const deleteBoneFromObject = useCallback(
    (objectId: string, boneId: string) => {
      const res = deleteBoneFromObjectsList(objectsRef.current, objectId, boneId);
      if (!res) return;
      const trackKey = makeBoneTrackId(objectId, boneId);
      const animSnap = animBridgeRef?.current?.getCurrent();
      let nextAnimations = animSnap?.animations;
      if (nextAnimations) {
        let prunedAny = false;
        nextAnimations = nextAnimations.map((clip) => {
          if (!clip.tracks[trackKey]) return clip;
          prunedAny = true;
          const restTracks = {...clip.tracks};
          delete restTracks[trackKey];
          return {...clip, tracks: restTracks};
        });
        if (prunedAny) animBridgeRef?.current?.applyFromHistory(nextAnimations, animSnap?.activeAnimationId ?? null);
      }
      setLiveBoneRest(null);
      setLiveBoneAnimPose(null);
      if (selectedBoneId === boneId) setSelectedBoneId(res.remainingBones[0]?.id ?? null);
      commitObjects(res.objects, objectId);
      controllerRef.current?.syncObjectBones(res.objects);
      recordStep({
        actionType: 'bone_delete', objectName: res.label, objects: res.objects,
        animations: nextAnimations, activeAnimationId: animSnap?.activeAnimationId, targetId: objectId,
      });
    },
    [animBridgeRef, commitObjects, controllerRef, objectsRef, recordStep, selectedBoneId]
  );

  const handleBoneAnimLive = useCallback((payload: BoneControllerPayload) => {
    pendingAnimRef.current = payload;
    if (animRafRef.current) return;
    animRafRef.current = window.requestAnimationFrame(() => {
      animRafRef.current = 0;
      if (pendingAnimRef.current) setLiveBoneAnimPose(pendingAnimRef.current);
    });
  }, []);

  const handleBoneAnimCommit = useCallback((payload: BoneControllerPayload) => {
    pendingAnimRef.current = null;
    if (animRafRef.current) { window.cancelAnimationFrame(animRafRef.current); animRafRef.current = 0; }
    setLiveBoneAnimPose(payload);
  }, []);

  const previewBoneAnimNumeric = useCallback(
    (objectId: string, boneId: string, position: [number, number, number], rotation: [number, number, number], scale: [number, number, number]) => {
      controllerRef.current?.previewBoneAnimTransform(objectId, boneId, position, rotation, scale);
      setLiveBoneAnimPose({objectId, boneId, position: [...position], rotation: [...rotation], scale: [...scale]});
    },
    [controllerRef]
  );

  const commitBoneAnimNumeric = useCallback(
    (objectId: string, boneId: string, mode: 'move' | 'rotate' | 'scale', nextValues: [number, number, number]) => {
      const bone = objectsRef.current.find((o) => o.id === objectId)?.bones?.find((b) => b.id === boneId);
      const curr: ObjectTransformTuple = controllerRef.current?.getNodeTransform(makeBoneTrackId(objectId, boneId)) ?? {
        position: bone ? [...bone.position] : [0, 0, 0],
        rotation: bone ? [...bone.rotation] : [0, 0, 0],
        scale: bone?.scale ? [...bone.scale] : [1, 1, 1],
      };
      previewBoneAnimNumeric(
        objectId,
        boneId,
        mode === 'move' ? [...nextValues] : curr.position,
        mode === 'rotate' ? [...nextValues] : curr.rotation,
        mode === 'scale' ? [...nextValues] : curr.scale
      );
    },
    [controllerRef, objectsRef, previewBoneAnimNumeric]
  );

  const resetBoneAnimPose = useCallback(
    (objectId: string, boneId: string, mode?: 'move' | 'rotate' | 'scale') => {
      const bone = objectsRef.current.find((o) => o.id === objectId)?.bones?.find((b) => b.id === boneId);
      if (!bone) return;
      const restScale: [number, number, number] = bone.scale ? [...bone.scale] : [1, 1, 1];
      if (!mode) previewBoneAnimNumeric(objectId, boneId, [...bone.position], [...bone.rotation], restScale);
      else commitBoneAnimNumeric(objectId, boneId, mode, mode === 'move' ? [...bone.position] : mode === 'rotate' ? [...bone.rotation] : restScale);
    },
    [commitBoneAnimNumeric, objectsRef, previewBoneAnimNumeric]
  );

  const resetSkeletonAnimPose = useCallback(
    (objectId: string) => {
      const obj = objectsRef.current.find((o) => o.id === objectId);
      if (!obj?.bones?.length) return;
      for (const bone of obj.bones) {
        const restScale: [number, number, number] = bone.scale ? [...bone.scale] : [1, 1, 1];
        controllerRef.current?.previewBoneAnimTransform(objectId, bone.id, [...bone.position], [...bone.rotation], restScale);
      }
      setLiveBoneAnimPose(null);
    },
    [controllerRef, objectsRef]
  );

  return {
    selectedBoneId, setSelectedBoneId, selectedBone, selectedObjectBones, canEditSelectedBones,
    boneEditorOpen, setBoneEditorOpen, liveBoneAnimPose,
    clearLiveBoneAnimPose: useCallback(() => { pendingAnimRef.current = null; setLiveBoneAnimPose(null); }, []),
    handleBoneSelectFromViewport, addBoneToObject, handleBoneRestLive, handleBoneRestCommit,
    updateBoneProps, deleteBoneFromObject, handleBoneAnimLive, handleBoneAnimCommit,
    previewBoneAnimNumeric, commitBoneAnimNumeric, resetBoneAnimPose, resetSkeletonAnimPose,
  };
}
