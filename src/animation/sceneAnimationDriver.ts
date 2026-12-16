import type * as THREE from 'three';
import {BoneSceneController} from '../bones/boneSceneController';
import {parseBoneTrackId} from '../bones/boneTypes';
import {AnimationClipRecord} from '../types/forma';
import {evaluateTrackAtTime} from './animationEval';
import {AnimationBasePoseMap, ObjectTransformTuple} from './animationTypes';
import {CameraRigPool} from '../scene/cameraRigFactory';
import {LightRigPool} from '../scene/lightsFactory';
import {MirrorController} from '../scene/mirrorController';
import {applyMeshTransformValues} from '../scene/sceneMeshSync';
import {SelectionController} from '../scene/selectionController';

export interface SceneAnimationDriver {
  stepFrame: (nowMs: number) => boolean;
  setVisibilityHidden: (hidden: boolean) => void;
  dispose: () => void;
  controllerApi: {
    setAnimationClip: (clip: AnimationClipRecord | null) => void;
    seekAnimation: (timeSec: number, basePoses?: AnimationBasePoseMap) => void;
    startAnimationPlayback: (startTimeSec: number, onTick: (timeSec: number) => void) => void;
    stopAnimationPlayback: () => number;
    restoreAnimationBasePoses: (basePoses: AnimationBasePoseMap) => void;
    getNodeTransform: (objectId: string) => ObjectTransformTuple | null;
  };
}

export function createSceneAnimationDriver(params: {
  meshMap: Map<string, THREE.Mesh>;
  groupMap: Map<string, THREE.Group>;
  lightPool: LightRigPool;
  cameraPool: CameraRigPool;
  mirrorController: MirrorController;
  selectionController: SelectionController;
  boneController?: BoneSceneController;
  onRequestRender: () => void;
  isDisposed: () => boolean;
}): SceneAnimationDriver {
  const {
    meshMap,
    groupMap,
    lightPool,
    cameraPool,
    mirrorController,
    selectionController,
    boneController,
    onRequestRender,
    isDisposed,
  } = params;

  let activeClip: AnimationClipRecord | null = null;
  let playing = false;
  let playTimeSec = 0;
  let lastFrameMs = 0;
  let tickCallback: ((timeSec: number) => void) | null = null;

  const applyPoseToNode = (id: string, node: THREE.Object3D, pose: ObjectTransformTuple) => {
    applyMeshTransformValues(node, pose.position, pose.rotation, pose.scale);
    if (node.userData.isLight) {
      lightPool.updateRigScaleVisuals(id);
    } else if (node.userData.isCamera) {
      cameraPool.updateRigScaleVisuals(id);
    }
    if (!node.userData.isGroup) {
      mirrorController.syncVisualPoseForMesh(node as THREE.Mesh);
    }
  };

  const applyClipPoseAtTime = (timeSec: number, basePoses?: AnimationBasePoseMap) => {
    let anyGroupUpdated = false;
    const selectedId = selectionController.getSelectedId();
    let selectedUpdated = false;

    if (activeClip) {
      for (const [id, track] of Object.entries(activeClip.tracks)) {
        const node = meshMap.get(id) ?? groupMap.get(id);
        if (!node) continue;
        const pose = evaluateTrackAtTime(track, timeSec);
        if (!pose) continue;
        applyPoseToNode(id, node, pose);
        if (node.userData.isGroup) anyGroupUpdated = true;
        if (id === selectedId) selectedUpdated = true;
      }
    }

    if (basePoses) {
      for (const [id, basePose] of Object.entries(basePoses)) {
        if (activeClip?.tracks[id]?.length) continue;
        const node = meshMap.get(id) ?? groupMap.get(id);
        if (!node) continue;
        applyPoseToNode(id, node, basePose);
        if (node.userData.isGroup) anyGroupUpdated = true;
        if (id === selectedId) selectedUpdated = true;
      }
    }

    if (anyGroupUpdated) {
      mirrorController.syncAllVisualPoses(meshMap);
    }
    boneController?.applyClipBonePoses(activeClip, timeSec, basePoses);
    if (selectedUpdated) {
      selectionController.syncOutline();
    }
  };

  const stepFrame = (nowMs: number): boolean => {
    if (!playing || !activeClip || isDisposed()) return false;
    const dt = lastFrameMs > 0 ? Math.min(0.08, Math.max(0, (nowMs - lastFrameMs) / 1000)) : 0;
    lastFrameMs = nowMs;
    const dur = Math.max(0.1, activeClip.duration);
    playTimeSec = (playTimeSec + dt) % dur;
    applyClipPoseAtTime(playTimeSec);
    tickCallback?.(playTimeSec);
    return true;
  };

  return {
    stepFrame,
    setVisibilityHidden: (hidden) => {
      if (!hidden && playing) {
        lastFrameMs = performance.now();
      }
    },
    dispose: () => {
      playing = false;
      activeClip = null;
      tickCallback = null;
    },
    controllerApi: {
      setAnimationClip: (clip) => {
        if (isDisposed()) return;
        activeClip = clip;
      },
      seekAnimation: (timeSec, basePoses) => {
        if (isDisposed()) return;
        playTimeSec = Math.max(0, timeSec);
        applyClipPoseAtTime(playTimeSec, basePoses);
        onRequestRender();
      },
      startAnimationPlayback: (startTimeSec, onTick) => {
        if (isDisposed() || !activeClip) return;
        const dur = Math.max(0.1, activeClip.duration);
        playTimeSec = startTimeSec >= dur - 0.02 ? 0 : Math.max(0, startTimeSec);
        lastFrameMs = performance.now();
        tickCallback = onTick;
        playing = true;
        applyClipPoseAtTime(playTimeSec);
        tickCallback(playTimeSec);
        onRequestRender();
      },
      stopAnimationPlayback: () => {
        playing = false;
        tickCallback = null;
        return playTimeSec;
      },
      restoreAnimationBasePoses: (basePoses) => {
        if (isDisposed()) return;
        playing = false;
        tickCallback = null;
        let anyGroup = false;
        for (const [id, pose] of Object.entries(basePoses)) {
          const node = meshMap.get(id) ?? groupMap.get(id);
          if (!node) continue;
          applyPoseToNode(id, node, pose);
          if (node.userData.isGroup) anyGroup = true;
        }
        if (anyGroup) mirrorController.syncAllVisualPoses(meshMap);
        boneController?.restoreAllRestPoses();
        selectionController.syncOutline();
        onRequestRender();
      },
      getNodeTransform: (objectId) => {
        if (isDisposed()) return null;
        const boneRef = parseBoneTrackId(objectId);
        if (boneRef) {
          return boneController?.getBoneAnimPose(boneRef.objectId, boneRef.boneId) ?? null;
        }
        const node = meshMap.get(objectId) ?? groupMap.get(objectId);
        if (!node) return null;
        return {
          position: [node.position.x, node.position.y, node.position.z],
          rotation: [node.rotation.x, node.rotation.y, node.rotation.z],
          scale: [node.scale.x, node.scale.y, node.scale.z],
        };
      },
    },
  };
}
