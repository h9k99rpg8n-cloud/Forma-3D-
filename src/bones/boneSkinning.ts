import * as THREE from 'three';
import {ObjectTransformTuple} from '../animation/animationTypes';
import {ObjectBoneRecord} from './boneTypes';

export const MAX_BONE_INFLUENCES = 4;

export interface MeshBoneSkinData {
  vertexCount: number;
  restVertices: Float32Array;
  boneIds: string[];
  parentIndices: Int16Array;
  orderedBones: ObjectBoneRecord[];
  restLocalMatrices: Float32Array;
  restInvMatrices: Float32Array;
  poseWorldMatrices: Float32Array;
  skinMatrices: Float32Array;
  influenceIndices: Uint16Array;
  influenceWeights: Float32Array;
  influenceCounts: Uint8Array;
  restWeights: Float32Array;
  outVertices: number[];
}

// Reusable scratch objects for zero-GC evaluation (critical on iPhone 11 Safari)
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _euler = new THREE.Euler();
const _matPose = new THREE.Matrix4();
const _matDelta = new THREE.Matrix4();
const _matRestInv = new THREE.Matrix4();
const _matParentDelta = new THREE.Matrix4();
const _matWorld = new THREE.Matrix4();
const _matSkin = new THREE.Matrix4();
const _tipLocal = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _tailPos = new THREE.Vector3();

export function sortBonesTopologically(bones: ObjectBoneRecord[]): ObjectBoneRecord[] {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: ObjectBoneRecord[] = [];

  const visit = (bone: ObjectBoneRecord) => {
    if (visited.has(bone.id)) return;
    if (visiting.has(bone.id)) return;
    visiting.add(bone.id);
    if (bone.parentId) {
      const parent = byId.get(bone.parentId);
      if (parent) visit(parent);
    }
    visiting.delete(bone.id);
    visited.add(bone.id);
    ordered.push(bone);
  };

  for (const bone of bones) visit(bone);
  return ordered;
}

function pointToSegmentDist(
  px: number, py: number, pz: number,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-8) {
    t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq));
  }
  const dx = px - (ax + abx * t);
  const dy = py - (ay + aby * t);
  const dz = pz - (az + abz * t);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export function buildMeshBoneSkinData(
  restVerticesInput: number[],
  bones: ObjectBoneRecord[]
): MeshBoneSkinData {
  const orderedBones = sortBonesTopologically(bones);
  const kCount = orderedBones.length;
  const vCount = Math.floor(restVerticesInput.length / 3);
  const restVertices = new Float32Array(restVerticesInput);
  const outVertices = new Array<number>(vCount * 3);
  for (let i = 0; i < vCount * 3; i += 1) outVertices[i] = restVertices[i];

  const boneIds = orderedBones.map((b) => b.id);
  const idToIdx = new Map<string, number>();
  boneIds.forEach((id, idx) => idToIdx.set(id, idx));

  const parentIndices = new Int16Array(kCount);
  const restLocalMatrices = new Float32Array(kCount * 16);
  const restInvMatrices = new Float32Array(kCount * 16);
  const poseWorldMatrices = new Float32Array(kCount * 16);
  const skinMatrices = new Float32Array(kCount * 16);

  const heads = new Float32Array(kCount * 3);
  const tails = new Float32Array(kCount * 3);

  for (let k = 0; k < kCount; k += 1) {
    const b = orderedBones[k];
    parentIndices[k] = b.parentId && idToIdx.has(b.parentId) ? idToIdx.get(b.parentId)! : -1;
    _pos.set(b.position[0], b.position[1], b.position[2]);
    _euler.set(b.rotation[0], b.rotation[1], b.rotation[2]);
    _quat.setFromEuler(_euler);
    const bs = b.scale ?? [1, 1, 1];
    _scl.set(bs[0], bs[1], bs[2]);
    _matPose.compose(_pos, _quat, _scl);
    _matPose.toArray(restLocalMatrices, k * 16);
    _matPose.toArray(poseWorldMatrices, k * 16);

    _matRestInv.copy(_matPose).invert();
    _matRestInv.toArray(restInvMatrices, k * 16);
    _matSkin.identity().toArray(skinMatrices, k * 16);

    _headPos.set(0, 0, 0).applyMatrix4(_matPose);
    _tipLocal.set(0, b.length, 0);
    _tailPos.copy(_tipLocal).applyMatrix4(_matPose);
    heads[k * 3] = _headPos.x;
    heads[k * 3 + 1] = _headPos.y;
    heads[k * 3 + 2] = _headPos.z;
    tails[k * 3] = _tailPos.x;
    tails[k * 3 + 1] = _tailPos.y;
    tails[k * 3 + 2] = _tailPos.z;
  }

  const influenceIndices = new Uint16Array(vCount * MAX_BONE_INFLUENCES);
  const influenceWeights = new Float32Array(vCount * MAX_BONE_INFLUENCES);
  const influenceCounts = new Uint8Array(vCount);
  const restWeights = new Float32Array(vCount);

  const candIdx = new Int32Array(MAX_BONE_INFLUENCES);
  const candVal = new Float32Array(MAX_BONE_INFLUENCES);

  for (let v = 0; v < vCount; v += 1) {
    const vx = restVertices[v * 3];
    const vy = restVertices[v * 3 + 1];
    const vz = restVertices[v * 3 + 2];

    let topCount = 0;
    let sumRaw = 0;

    for (let k = 0; k < kCount; k += 1) {
      const dist = pointToSegmentDist(
        vx, vy, vz,
        heads[k * 3], heads[k * 3 + 1], heads[k * 3 + 2],
        tails[k * 3], tails[k * 3 + 1], tails[k * 3 + 2]
      );
      const r = Math.max(0.08, orderedBones[k].radius);
      if (dist >= r) continue;
      const u = dist / r;
      const s = 1 - u;
      const infl = s * s * (3 - 2 * s);
      if (infl <= 1e-4) continue;

      if (topCount < MAX_BONE_INFLUENCES) {
        candIdx[topCount] = k;
        candVal[topCount] = infl;
        topCount += 1;
      } else {
        let minPos = 0;
        for (let m = 1; m < MAX_BONE_INFLUENCES; m += 1) {
          if (candVal[m] < candVal[minPos]) minPos = m;
        }
        if (infl > candVal[minPos]) {
          candIdx[minPos] = k;
          candVal[minPos] = infl;
        }
      }
    }

    for (let m = 0; m < topCount; m += 1) sumRaw += candVal[m];

    if (topCount === 0 || sumRaw <= 1e-5) {
      influenceCounts[v] = 0;
      restWeights[v] = 1;
      continue;
    }

    const totalBlend = Math.min(1, sumRaw);
    const invSum = totalBlend / sumRaw;
    influenceCounts[v] = topCount;
    restWeights[v] = Math.max(0, 1 - totalBlend);

    const base = v * MAX_BONE_INFLUENCES;
    for (let m = 0; m < topCount; m += 1) {
      influenceIndices[base + m] = candIdx[m];
      influenceWeights[base + m] = candVal[m] * invSum;
    }
  }

  return {
    vertexCount: vCount,
    restVertices,
    boneIds,
    parentIndices,
    orderedBones,
    restLocalMatrices,
    restInvMatrices,
    poseWorldMatrices,
    skinMatrices,
    influenceIndices,
    influenceWeights,
    influenceCounts,
    restWeights,
    outVertices,
  };
}

export function updateBoneSkinMatrices(
  skin: MeshBoneSkinData,
  poseMap?: Map<string, ObjectTransformTuple> | null
): void {
  const kCount = skin.orderedBones.length;
  for (let k = 0; k < kCount; k += 1) {
    const bone = skin.orderedBones[k];
    const overridePose = poseMap?.get(bone.id);
    if (overridePose) {
      _pos.set(overridePose.position[0], overridePose.position[1], overridePose.position[2]);
      _euler.set(overridePose.rotation[0], overridePose.rotation[1], overridePose.rotation[2]);
      _quat.setFromEuler(_euler);
      _scl.set(overridePose.scale[0], overridePose.scale[1], overridePose.scale[2]);
      _matPose.compose(_pos, _quat, _scl);
    } else {
      _matPose.fromArray(skin.restLocalMatrices, k * 16);
    }

    const pIdx = skin.parentIndices[k];
    if (pIdx >= 0) {
      // Parent delta matrix D_parent sits directly in skinMatrices[pIdx * 16]
      _matParentDelta.fromArray(skin.skinMatrices, pIdx * 16);
      _matWorld.multiplyMatrices(_matParentDelta, _matPose);
    } else {
      _matWorld.copy(_matPose);
    }

    _matWorld.toArray(skin.poseWorldMatrices, k * 16);
    _matRestInv.fromArray(skin.restInvMatrices, k * 16);
    _matDelta.multiplyMatrices(_matWorld, _matRestInv);
    _matDelta.toArray(skin.skinMatrices, k * 16);
  }
}

export function deformVerticesWithSkin(
  skin: MeshBoneSkinData,
  poseMap?: Map<string, ObjectTransformTuple> | null
): number[] {
  updateBoneSkinMatrices(skin, poseMap);
  const vCount = skin.vertexCount;
  const rest = skin.restVertices;
  const out = skin.outVertices;
  const mats = skin.skinMatrices;

  for (let v = 0; v < vCount; v += 1) {
    const o = v * 3;
    const vx = rest[o];
    const vy = rest[o + 1];
    const vz = rest[o + 2];
    const rw = skin.restWeights[v];

    const count = skin.influenceCounts[v];
    if (count === 0) {
      out[o] = vx;
      out[o + 1] = vy;
      out[o + 2] = vz;
      continue;
    }

    let ox = vx * rw;
    let oy = vy * rw;
    let oz = vz * rw;
    const base = v * MAX_BONE_INFLUENCES;

    for (let m = 0; m < count; m += 1) {
      const k = skin.influenceIndices[base + m];
      const w = skin.influenceWeights[base + m];
      const mo = k * 16;
      const tx = mats[mo] * vx + mats[mo + 4] * vy + mats[mo + 8] * vz + mats[mo + 12];
      const ty = mats[mo + 1] * vx + mats[mo + 5] * vy + mats[mo + 9] * vz + mats[mo + 13];
      const tz = mats[mo + 2] * vx + mats[mo + 6] * vy + mats[mo + 10] * vz + mats[mo + 14];
      ox += tx * w;
      oy += ty * w;
      oz += tz * w;
    }

    out[o] = ox;
    out[o + 1] = oy;
    out[o + 2] = oz;
  }

  return out;
}
