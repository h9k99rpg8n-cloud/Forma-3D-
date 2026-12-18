import {SceneObjectRecord} from '../types/forma';
import {
  buildNewBoneRecord,
  clampBoneLength,
  clampBoneRadius,
  isBoneDescendant,
  isBoneEligibleKind,
  ObjectBoneRecord,
} from './boneTypes';

export interface BonePropPatch {
  name?: string;
  radius?: number;
  length?: number;
  parentId?: string | null;
}

export function addBoneToObjectsList(
  objects: SceneObjectRecord[],
  objectId: string,
  parentBoneId: string | null = null
): {objects: SceneObjectRecord[]; targetName: string; addedBone: ObjectBoneRecord} | null {
  const target = objects.find((o) => o.id === objectId);
  if (!target || !isBoneEligibleKind(target.kind)) return null;
  const existing = target.bones ?? [];
  const parentBone = parentBoneId ? (existing.find((b) => b.id === parentBoneId) ?? null) : null;
  const addedBone = buildNewBoneRecord({
    existingBones: existing,
    restVertices: target.meshData?.vertices,
    parentBone,
  });
  const nextObjects = objects.map((o) =>
    o.id === objectId ? {...o, bones: [...(o.bones ?? []), addedBone]} : o
  );
  return {objects: nextObjects, targetName: target.name, addedBone};
}

export function updateBoneRestInObjectsList(
  objects: SceneObjectRecord[],
  objectId: string,
  boneId: string,
  position: [number, number, number],
  rotation: [number, number, number],
  scale?: [number, number, number]
): {objects: SceneObjectRecord[]; label: string} | null {
  const target = objects.find((o) => o.id === objectId);
  const bone = target?.bones?.find((b) => b.id === boneId);
  if (!target || !bone) return null;
  const nextObjects = objects.map((o) =>
    o.id === objectId
      ? {
          ...o,
          bones: (o.bones ?? []).map((b) =>
            b.id === boneId
              ? {
                  ...b,
                  position: [...position] as [number, number, number],
                  rotation: [...rotation] as [number, number, number],
                  scale: scale ? ([...scale] as [number, number, number]) : b.scale,
                }
              : b
          ),
        }
      : o
  );
  return {objects: nextObjects, label: `${target.name} · ${bone.name}`};
}

export function updateBonePropsInObjectsList(
  objects: SceneObjectRecord[],
  objectId: string,
  boneId: string,
  patch: BonePropPatch
): {objects: SceneObjectRecord[]; label: string} | null {
  const target = objects.find((o) => o.id === objectId);
  const bones = target?.bones;
  const currentBone = bones?.find((b) => b.id === boneId);
  if (!target || !bones || !currentBone) return null;

  let nextParentId = currentBone.parentId;
  if (patch.parentId !== undefined) {
    const candidate = patch.parentId || null;
    if (
      candidate === null ||
      (candidate !== boneId && bones.some((b) => b.id === candidate) && !isBoneDescendant(candidate, boneId, bones))
    ) {
      nextParentId = candidate;
    }
  }

  const nextName =
    typeof patch.name === 'string' && patch.name.trim()
      ? patch.name.trim().slice(0, 32)
      : currentBone.name;
  const nextRadius = patch.radius !== undefined ? clampBoneRadius(patch.radius) : currentBone.radius;
  const nextLength = patch.length !== undefined ? clampBoneLength(patch.length) : currentBone.length;

  const nextObjects = objects.map((o) =>
    o.id === objectId
      ? {
          ...o,
          bones: (o.bones ?? []).map((b) =>
            b.id === boneId
              ? {...b, name: nextName, radius: nextRadius, length: nextLength, parentId: nextParentId}
              : b
          ),
        }
      : o
  );
  return {objects: nextObjects, label: `${target.name} · ${nextName}`};
}

export function deleteBoneFromObjectsList(
  objects: SceneObjectRecord[],
  objectId: string,
  boneId: string
): {objects: SceneObjectRecord[]; label: string; remainingBones: ObjectBoneRecord[]} | null {
  const target = objects.find((o) => o.id === objectId);
  const deleting = target?.bones?.find((b) => b.id === boneId);
  if (!target || !target.bones || !deleting) return null;
  const reparentTo = deleting.parentId ?? null;
  const remainingBones = target.bones
    .filter((b) => b.id !== boneId)
    .map((b) => (b.parentId === boneId ? {...b, parentId: reparentTo} : b));

  const nextObjects = objects.map((o) =>
    o.id === objectId
      ? {...o, bones: remainingBones.length > 0 ? remainingBones : undefined}
      : o
  );
  return {objects: nextObjects, label: `${target.name} · ${deleting.name}`, remainingBones};
}
