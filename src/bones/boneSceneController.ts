import type * as THREE from 'three';
import {evaluateTrackAtTime} from '../animation/animationEval';
import {AnimationBasePoseMap, ObjectTransformTuple} from '../animation/animationTypes';
import {SelectionController} from '../scene/selectionController';
import {AnimationClipRecord, SceneObjectRecord, TransformToolMode} from '../types/forma';
import {
  applyBoneDeformationForEntry,
  BoneEditMode,
  BoneRigEntry,
  clearBoneEntryVisuals,
  rebuildBoneSkinAndVisuals,
  refreshBoneHighlightsAndTransforms,
  restoreBoneEntryMeshToRest,
  syncBonePivotToSelection,
} from './boneRigOps';
import {makeBoneTrackId} from './boneTypes';
import {BoneRigSharedAssets, createBoneRigSharedAssets} from './boneVisualMesh';

export type {BoneEditMode};

export interface BoneControllerPayload {
  objectId: string;
  boneId: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface BoneSceneController {
  syncRecords: (records: SceneObjectRecord[]) => void;
  setBoneContext: (ctx: {
    mode: BoneEditMode;
    objectId: string | null;
    boneId: string | null;
  }) => void;
  getGizmoPivot: () => THREE.Object3D | null;
  isBoneGizmoActive: () => boolean;
  syncVisualPoses: () => void;
  tryPickBone: (raycaster: THREE.Raycaster) => {objectId: string; boneId: string} | null;
  handleGizmoDragStart: () => void;
  handleGizmoPivotChange: (tool: Exclude<TransformToolMode, 'select'>) => void;
  handleGizmoDragEnd: () => void;
  previewBoneAnimTransform: (
    objectId: string,
    boneId: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number]
  ) => void;
  getBoneAnimPose: (objectId: string, boneId: string) => ObjectTransformTuple | null;
  applyClipBonePoses: (clip: AnimationClipRecord | null, timeSec: number, basePoses?: AnimationBasePoseMap) => void;
  restoreAllRestPoses: () => void;
  dispose: () => void;
}

export function createBoneSceneController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  meshMap: Map<string, THREE.Mesh>;
  selectionController: SelectionController;
  onSelectBone: (objectId: string, boneId: string) => void;
  onBoneRestLive?: (payload: BoneControllerPayload) => void;
  onBoneRestCommit?: (payload: BoneControllerPayload) => void;
  onBoneAnimLive?: (payload: BoneControllerPayload) => void;
  onBoneAnimCommit?: (payload: BoneControllerPayload) => void;
  onSyncAttachment: () => void;
  onRequestRender: () => void;
}): BoneSceneController {
  const {
    three, scene, meshMap, selectionController, onSelectBone,
    onBoneRestLive, onBoneRestCommit, onBoneAnimLive, onBoneAnimCommit,
    onSyncAttachment, onRequestRender,
  } = params;

  const sharedAssets: BoneRigSharedAssets = createBoneRigSharedAssets(three);
  const overlayRoot = new three.Group();
  overlayRoot.name = 'FormaBonesOverlayRoot';
  overlayRoot.userData.isEditorHelper = true;
  scene.add(overlayRoot);

  const parentDeltaGroup = new three.Group();
  parentDeltaGroup.matrixAutoUpdate = false;
  const boneGizmoPivot = new three.Object3D();
  boneGizmoPivot.name = 'FormaBoneGizmoPivot';
  boneGizmoPivot.userData.isBonePivot = true;
  parentDeltaGroup.add(boneGizmoPivot);

  const rigs = new Map<string, BoneRigEntry>();
  let editMode: BoneEditMode = 'off';
  let activeObjectId: string | null = null;
  let activeBoneId: string | null = null;
  let draggingGizmo = false;

  const wPos = new three.Vector3();
  const wQuat = new three.Quaternion();
  const wScale = new three.Vector3();
  const matScratch = new three.Matrix4();
  const posScratch = new three.Vector3();
  const quatScratch = new three.Quaternion();
  const sclScratch = new three.Vector3();

  const refreshEntry = (entry: BoneRigEntry) =>
    refreshBoneHighlightsAndTransforms({
      entry, meshMap, editMode, activeObjectId, activeBoneId,
      wPos, wQuat, wScale, matScratch, posScratch, quatScratch, sclScratch,
    });

  const deformEntry = (entry: BoneRigEntry) =>
    applyBoneDeformationForEntry({entry, meshMap, selectionController});

  const syncPivot = () =>
    syncBonePivotToSelection({
      draggingGizmo, editMode, activeObjectId, activeBoneId,
      rigs, meshMap, parentDeltaGroup, boneGizmoPivot, wPos, wQuat, wScale,
    });

  const buildPayloadFromPivot = (objectId: string, boneId: string): BoneControllerPayload => ({
    objectId,
    boneId,
    position: [boneGizmoPivot.position.x, boneGizmoPivot.position.y, boneGizmoPivot.position.z],
    rotation: [boneGizmoPivot.rotation.x, boneGizmoPivot.rotation.y, boneGizmoPivot.rotation.z],
    scale: [boneGizmoPivot.scale.x, boneGizmoPivot.scale.y, boneGizmoPivot.scale.z],
  });

  return {
    syncRecords: (records) => {
      const nextIds = new Set<string>();
      for (const rec of records) {
        if (!rec.bones || rec.bones.length === 0 || !meshMap.has(rec.id)) continue;
        nextIds.add(rec.id);
        let entry = rigs.get(rec.id);
        if (!entry) {
          const holder = new three.Group();
          holder.userData.isEditorHelper = true;
          overlayRoot.add(holder);
          entry = {
            objectId: rec.id, bones: [], skin: null, holder,
            nodes: [], nodeById: new Map(), animPoses: new Map(), deformedActive: false,
          };
          rigs.set(rec.id, entry);
        }
        const hadDeform = entry.deformedActive;
        entry.bones = rec.bones.map((b) => ({
          ...b,
          position: [...b.position] as [number, number, number],
          rotation: [...b.rotation] as [number, number, number],
          scale: b.scale ? ([...b.scale] as [number, number, number]) : undefined,
        }));
        const validBoneIds = new Set(entry.bones.map((b) => b.id));
        for (const key of Array.from(entry.animPoses.keys())) {
          if (!validBoneIds.has(key)) entry.animPoses.delete(key);
        }
        rebuildBoneSkinAndVisuals({three, entry, meshMap, sharedAssets});
        if (editMode === 'animation' && (entry.animPoses.size > 0 || hadDeform)) {
          deformEntry(entry);
        }
        refreshEntry(entry);
      }

      for (const [id, entry] of Array.from(rigs.entries())) {
        if (!nextIds.has(id)) {
          restoreBoneEntryMeshToRest(entry, meshMap);
          clearBoneEntryVisuals(entry);
          overlayRoot.remove(entry.holder);
          rigs.delete(id);
        }
      }
      syncPivot();
      onRequestRender();
    },

    setBoneContext: (ctx) => {
      const prevMode = editMode;
      editMode = ctx.mode;
      activeObjectId = ctx.objectId;
      activeBoneId = ctx.boneId;
      if (prevMode === 'animation' && editMode !== 'animation') {
        rigs.forEach((entry) => {
          entry.animPoses.clear();
          restoreBoneEntryMeshToRest(entry, meshMap);
        });
      }
      rigs.forEach(refreshEntry);
      syncPivot();
      onSyncAttachment();
      onRequestRender();
    },

    getGizmoPivot: () =>
      editMode !== 'off' && activeObjectId && activeBoneId && parentDeltaGroup.parent
        ? boneGizmoPivot
        : null,

    isBoneGizmoActive: () =>
      editMode !== 'off' && Boolean(activeObjectId && activeBoneId && parentDeltaGroup.parent),

    syncVisualPoses: () => {
      rigs.forEach(refreshEntry);
      syncPivot();
    },

    tryPickBone: (raycaster) => {
      if (editMode === 'off') return null;
      const targets: THREE.Object3D[] = [];
      rigs.forEach((entry) => {
        if (entry.holder.visible) {
          for (const node of entry.nodes) targets.push(node.pivot);
        }
      });
      if (targets.length === 0) return null;
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        const oid = hit.object.userData?.ownerObjectId as string | undefined;
        const bid = hit.object.userData?.boneId as string | undefined;
        if (oid && bid) {
          if (selectionController.getSelectedId() !== oid) {
            selectionController.selectById(oid);
          }
          onSelectBone(oid, bid);
          return {objectId: oid, boneId: bid};
        }
      }
      return null;
    },

    handleGizmoDragStart: () => {
      draggingGizmo = true;
    },

    handleGizmoPivotChange: () => {
      if (!activeObjectId || !activeBoneId) return;
      const entry = rigs.get(activeObjectId);
      if (!entry) return;
      const payload = buildPayloadFromPivot(activeObjectId, activeBoneId);

      if (editMode === 'modeling') {
        const bone = entry.bones.find((b) => b.id === activeBoneId);
        if (bone) {
          bone.position = [...payload.position];
          bone.rotation = [...payload.rotation];
          bone.scale = [...payload.scale];
          refreshEntry(entry);
        }
        onBoneRestLive?.(payload);
      } else if (editMode === 'animation') {
        entry.animPoses.set(activeBoneId, {
          position: [...payload.position],
          rotation: [...payload.rotation],
          scale: [...payload.scale],
        });
        deformEntry(entry);
        refreshEntry(entry);
        onBoneAnimLive?.(payload);
      }
    },

    handleGizmoDragEnd: () => {
      draggingGizmo = false;
      if (!activeObjectId || !activeBoneId) return;
      const entry = rigs.get(activeObjectId);
      if (!entry) return;
      const payload = buildPayloadFromPivot(activeObjectId, activeBoneId);
      if (editMode === 'modeling') {
        rebuildBoneSkinAndVisuals({three, entry, meshMap, sharedAssets});
        refreshEntry(entry);
        syncPivot();
        onBoneRestCommit?.(payload);
      } else if (editMode === 'animation') {
        onBoneAnimCommit?.(payload);
      }
    },

    previewBoneAnimTransform: (objectId, boneId, position, rotation, scale) => {
      const entry = rigs.get(objectId);
      if (!entry) return;
      entry.animPoses.set(boneId, {
        position: [...position],
        rotation: [...rotation],
        scale: [...scale],
      });
      deformEntry(entry);
      refreshEntry(entry);
      if (activeObjectId === objectId && activeBoneId === boneId) syncPivot();
      onRequestRender();
    },

    getBoneAnimPose: (objectId, boneId) => {
      const entry = rigs.get(objectId);
      if (!entry) return null;
      const live = entry.animPoses.get(boneId);
      if (live) {
        return {position: [...live.position], rotation: [...live.rotation], scale: [...live.scale]};
      }
      const bone = entry.bones.find((b) => b.id === boneId);
      return bone
        ? {
            position: [...bone.position],
            rotation: [...bone.rotation],
            scale: bone.scale ? [...bone.scale] : [1, 1, 1],
          }
        : null;
    },

    applyClipBonePoses: (clip, timeSec, basePoses) => {
      rigs.forEach((entry) => {
        let hasAnimatedTrack = false;
        for (const bone of entry.bones) {
          const trackId = makeBoneTrackId(entry.objectId, bone.id);
          const track = clip?.tracks[trackId];
          const evaluated = track?.length ? evaluateTrackAtTime(track, timeSec) : null;
          if (evaluated) {
            entry.animPoses.set(bone.id, evaluated);
            hasAnimatedTrack = true;
          } else if (basePoses && basePoses[trackId]) {
            const bp = basePoses[trackId];
            entry.animPoses.set(bone.id, {
              position: [...bp.position], rotation: [...bp.rotation], scale: [...bp.scale],
            });
          } else {
            entry.animPoses.set(bone.id, {
              position: [...bone.position],
              rotation: [...bone.rotation],
              scale: bone.scale ? [...bone.scale] : [1, 1, 1],
            });
          }
        }
        if (hasAnimatedTrack || entry.deformedActive) deformEntry(entry);
        refreshEntry(entry);
      });
      syncPivot();
    },

    restoreAllRestPoses: () => {
      rigs.forEach((entry) => {
        entry.animPoses.clear();
        restoreBoneEntryMeshToRest(entry, meshMap);
        refreshEntry(entry);
      });
      syncPivot();
      onRequestRender();
    },

    dispose: () => {
      draggingGizmo = false;
      parentDeltaGroup.parent?.remove(parentDeltaGroup);
      rigs.forEach((entry) => {
        restoreBoneEntryMeshToRest(entry, meshMap);
        clearBoneEntryVisuals(entry);
        overlayRoot.remove(entry.holder);
      });
      rigs.clear();
      scene.remove(overlayRoot);
      sharedAssets.dispose();
    },
  };
}
