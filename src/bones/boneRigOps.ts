import type * as THREE from 'three';
import {ObjectTransformTuple} from '../animation/animationTypes';
import {EditableMeshTopology, syncGeometryPositions} from '../scene/editableMeshGeometry';
import {SelectionController} from '../scene/selectionController';
import {buildMeshBoneSkinData, deformVerticesWithSkin, MeshBoneSkinData, updateBoneSkinMatrices} from './boneSkinning';
import {ObjectBoneRecord} from './boneTypes';
import {BoneRigSharedAssets, BoneVisualNode, createBoneVisualNode} from './boneVisualMesh';

export type BoneEditMode = 'off' | 'modeling' | 'animation';

export interface BoneRigEntry {
  objectId: string;
  bones: ObjectBoneRecord[];
  skin: MeshBoneSkinData | null;
  holder: THREE.Group;
  nodes: BoneVisualNode[];
  nodeById: Map<string, BoneVisualNode>;
  animPoses: Map<string, ObjectTransformTuple>;
  deformedActive: boolean;
}

export function clearBoneEntryVisuals(entry: BoneRigEntry): void {
  entry.holder.clear();
  for (const node of entry.nodes) node.dispose();
  entry.nodes = [];
  entry.nodeById.clear();
}

export function restoreBoneEntryMeshToRest(
  entry: BoneRigEntry,
  meshMap: Map<string, THREE.Mesh>
): void {
  if (!entry.deformedActive || !entry.skin) return;
  const mesh = meshMap.get(entry.objectId);
  const topo = mesh?.userData.topology as EditableMeshTopology | undefined;
  if (mesh && topo && entry.skin.restVertices.length === topo.data.vertices.length) {
    syncGeometryPositions(mesh.geometry, topo.data.vertices, topo);
  }
  entry.deformedActive = false;
}

export function rebuildBoneSkinAndVisuals(params: {
  three: typeof THREE;
  entry: BoneRigEntry;
  meshMap: Map<string, THREE.Mesh>;
  sharedAssets: BoneRigSharedAssets;
}): void {
  const {three, entry, meshMap, sharedAssets} = params;
  clearBoneEntryVisuals(entry);
  const mesh = meshMap.get(entry.objectId);
  const topo = mesh?.userData.topology as EditableMeshTopology | undefined;
  if (!mesh || !topo || entry.bones.length === 0) {
    entry.skin = null;
    return;
  }

  entry.skin = buildMeshBoneSkinData(topo.data.vertices, entry.bones);

  for (const bone of entry.bones) {
    const node = createBoneVisualNode({
      three,
      assets: sharedAssets,
      objectId: entry.objectId,
      boneId: bone.id,
      length: bone.length,
      radius: bone.radius,
      color: bone.color ?? '#38BDF8',
    });
    entry.holder.add(node.pivot);
    entry.nodes.push(node);
    entry.nodeById.set(bone.id, node);
  }
}

export function syncBoneHolderToMesh(params: {
  entry: BoneRigEntry;
  meshMap: Map<string, THREE.Mesh>;
  editMode: BoneEditMode;
  activeObjectId: string | null;
  wPos: THREE.Vector3;
  wQuat: THREE.Quaternion;
  wScale: THREE.Vector3;
}): void {
  const {entry, meshMap, editMode, activeObjectId, wPos, wQuat, wScale} = params;
  const mesh = meshMap.get(entry.objectId);
  if (!mesh || !mesh.visible || entry.bones.length === 0) {
    entry.holder.visible = false;
    return;
  }
  const shouldShow =
    (editMode === 'modeling' && activeObjectId === entry.objectId) ||
    editMode === 'animation';
  entry.holder.visible = shouldShow;
  if (!shouldShow) return;

  mesh.updateWorldMatrix(true, false);
  mesh.matrixWorld.decompose(wPos, wQuat, wScale);
  entry.holder.position.copy(wPos);
  entry.holder.quaternion.copy(wQuat);
  entry.holder.scale.copy(wScale);
}

export function refreshBoneHighlightsAndTransforms(params: {
  entry: BoneRigEntry;
  meshMap: Map<string, THREE.Mesh>;
  editMode: BoneEditMode;
  activeObjectId: string | null;
  activeBoneId: string | null;
  wPos: THREE.Vector3;
  wQuat: THREE.Quaternion;
  wScale: THREE.Vector3;
  matScratch: THREE.Matrix4;
  posScratch: THREE.Vector3;
  quatScratch: THREE.Quaternion;
  sclScratch: THREE.Vector3;
}): void {
  const {
    entry, meshMap, editMode, activeObjectId, activeBoneId,
    wPos, wQuat, wScale, matScratch, posScratch, quatScratch, sclScratch,
  } = params;
  syncBoneHolderToMesh({entry, meshMap, editMode, activeObjectId, wPos, wQuat, wScale});
  if (!entry.holder.visible || !entry.skin) return;

  if (editMode === 'modeling') {
    for (const bone of entry.bones) {
      const node = entry.nodeById.get(bone.id);
      if (!node) continue;
      node.pivot.position.set(bone.position[0], bone.position[1], bone.position[2]);
      node.pivot.rotation.set(bone.rotation[0], bone.rotation[1], bone.rotation[2]);
      const bs = bone.scale ?? [1, 1, 1];
      node.pivot.scale.set(bs[0], bs[1], bs[2]);
    }
  } else {
    updateBoneSkinMatrices(entry.skin, entry.animPoses);
    for (let k = 0; k < entry.skin.orderedBones.length; k += 1) {
      const bone = entry.skin.orderedBones[k];
      const node = entry.nodeById.get(bone.id);
      if (!node) continue;
      matScratch.fromArray(entry.skin.poseWorldMatrices, k * 16);
      matScratch.decompose(posScratch, quatScratch, sclScratch);
      node.pivot.position.copy(posScratch);
      node.pivot.quaternion.copy(quatScratch);
      node.pivot.scale.copy(sclScratch);
    }
  }

  const isFocusedObj = entry.objectId === activeObjectId;
  for (const bone of entry.bones) {
    const node = entry.nodeById.get(bone.id);
    if (!node) continue;
    const isSelected = isFocusedObj && bone.id === activeBoneId;
    const baseColor = bone.color ?? '#38BDF8';
    node.jointMat.color.set(isSelected ? '#FBBF24' : baseColor);
    node.bodyMat.color.set(isSelected ? '#F59E0B' : baseColor);
    node.bodyMat.opacity = isSelected ? 0.56 : 0.28;
    node.edgeMat.color.set(isSelected ? '#FEF08A' : '#E2E8F0');
    node.edgeMat.opacity = isSelected ? 1 : 0.72;
    node.ringGroup.visible = isSelected;
  }
}

export function applyBoneDeformationForEntry(params: {
  entry: BoneRigEntry;
  meshMap: Map<string, THREE.Mesh>;
  selectionController: SelectionController;
}): void {
  const {entry, meshMap, selectionController} = params;
  const mesh = meshMap.get(entry.objectId);
  const topo = mesh?.userData.topology as EditableMeshTopology | undefined;
  if (!mesh || !topo || !entry.skin) return;
  const deformed = deformVerticesWithSkin(entry.skin, entry.animPoses);
  syncGeometryPositions(mesh.geometry, deformed, topo);
  entry.deformedActive = true;
  if (selectionController.getSelectedId() === entry.objectId) {
    selectionController.syncOutline();
  }
}

export function syncBonePivotToSelection(params: {
  draggingGizmo: boolean;
  editMode: BoneEditMode;
  activeObjectId: string | null;
  activeBoneId: string | null;
  rigs: Map<string, BoneRigEntry>;
  meshMap: Map<string, THREE.Mesh>;
  parentDeltaGroup: THREE.Group;
  boneGizmoPivot: THREE.Object3D;
  wPos: THREE.Vector3;
  wQuat: THREE.Quaternion;
  wScale: THREE.Vector3;
}): void {
  const {
    draggingGizmo, editMode, activeObjectId, activeBoneId,
    rigs, meshMap, parentDeltaGroup, boneGizmoPivot, wPos, wQuat, wScale,
  } = params;
  if (draggingGizmo) return;
  if (editMode === 'off' || !activeObjectId || !activeBoneId) {
    parentDeltaGroup.parent?.remove(parentDeltaGroup);
    return;
  }
  const entry = rigs.get(activeObjectId);
  const bone = entry?.bones.find((b) => b.id === activeBoneId);
  const mesh = meshMap.get(activeObjectId);
  if (!entry || !bone || !mesh || !mesh.visible) {
    parentDeltaGroup.parent?.remove(parentDeltaGroup);
    return;
  }
  syncBoneHolderToMesh({entry, meshMap, editMode, activeObjectId, wPos, wQuat, wScale});
  if (parentDeltaGroup.parent !== entry.holder) entry.holder.add(parentDeltaGroup);

  if (editMode === 'modeling') {
    parentDeltaGroup.matrix.identity();
    boneGizmoPivot.position.set(bone.position[0], bone.position[1], bone.position[2]);
    boneGizmoPivot.rotation.set(bone.rotation[0], bone.rotation[1], bone.rotation[2]);
    const bs = bone.scale ?? [1, 1, 1];
    boneGizmoPivot.scale.set(bs[0], bs[1], bs[2]);
  } else {
    if (entry.skin) updateBoneSkinMatrices(entry.skin, entry.animPoses);
    const kIdx = entry.skin?.boneIds.indexOf(bone.id) ?? -1;
    const pIdx = kIdx >= 0 && entry.skin ? entry.skin.parentIndices[kIdx] : -1;
    if (pIdx >= 0 && entry.skin) {
      parentDeltaGroup.matrix.fromArray(entry.skin.skinMatrices, pIdx * 16);
    } else {
      parentDeltaGroup.matrix.identity();
    }
    const pose = entry.animPoses.get(bone.id);
    const p = pose?.position ?? bone.position;
    const r = pose?.rotation ?? bone.rotation;
    const s = pose?.scale ?? bone.scale ?? [1, 1, 1];
    boneGizmoPivot.position.set(p[0], p[1], p[2]);
    boneGizmoPivot.rotation.set(r[0], r[1], r[2]);
    boneGizmoPivot.scale.set(s[0], s[1], s[2]);
  }
  parentDeltaGroup.updateMatrixWorld(true);
}
