import {generateProjectId} from '../projects/projectService';
import {isEditablePrimitiveKind} from '../scene/sceneCameraCatalog';
import {SceneObjectKind} from '../types/forma';

export interface ObjectBoneRecord {
  id: string;
  name: string;
  parentId?: string | null;
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: [number, number, number];
  length: number;
  radius: number;
  color?: string;
}

export const BONE_TRACK_SEPARATOR = '::bone::';
export const DEFAULT_BONE_LENGTH = 0.55;
export const DEFAULT_BONE_RADIUS = 0.82;
export const MIN_BONE_LENGTH = 0.15;
export const MAX_BONE_LENGTH = 3.0;
export const MIN_BONE_RADIUS = 0.2;
export const MAX_BONE_RADIUS = 3.5;

const BONE_ACCENTS = ['#38BDF8', '#34D399', '#FBBF24', '#F472B6', '#A78BFA', '#FB7185'];

export function isBoneEligibleKind(kind: SceneObjectKind | undefined | null): boolean {
  return isEditablePrimitiveKind(kind);
}

export function makeBoneTrackId(objectId: string, boneId: string): string {
  return `${objectId}${BONE_TRACK_SEPARATOR}${boneId}`;
}

export function parseBoneTrackId(
  trackId: string
): {objectId: string; boneId: string} | null {
  const idx = trackId.indexOf(BONE_TRACK_SEPARATOR);
  if (idx <= 0) return null;
  const objectId = trackId.slice(0, idx);
  const boneId = trackId.slice(idx + BONE_TRACK_SEPARATOR.length);
  if (!objectId || !boneId) return null;
  return {objectId, boneId};
}

export function clampBoneLength(val: unknown): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : DEFAULT_BONE_LENGTH;
  return Number(Math.min(MAX_BONE_LENGTH, Math.max(MIN_BONE_LENGTH, n)).toFixed(2));
}

export function clampBoneRadius(val: unknown): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : DEFAULT_BONE_RADIUS;
  return Number(Math.min(MAX_BONE_RADIUS, Math.max(MIN_BONE_RADIUS, n)).toFixed(2));
}

function parseTuple3(raw: unknown, fallback: [number, number, number]): [number, number, number] {
  if (!Array.isArray(raw) || raw.length !== 3) return [...fallback];
  return [
    Number.isFinite(Number(raw[0])) ? Number(raw[0]) : fallback[0],
    Number.isFinite(Number(raw[1])) ? Number(raw[1]) : fallback[1],
    Number.isFinite(Number(raw[2])) ? Number(raw[2]) : fallback[2],
  ];
}

export function cloneObjectBones(
  bones: ObjectBoneRecord[] | undefined
): ObjectBoneRecord[] | undefined {
  if (!bones || bones.length === 0) return undefined;
  return bones.map((b) => ({
    id: b.id,
    name: b.name,
    parentId: b.parentId ?? null,
    position: [b.position[0], b.position[1], b.position[2]],
    rotation: [b.rotation[0], b.rotation[1], b.rotation[2]],
    scale: b.scale ? [b.scale[0], b.scale[1], b.scale[2]] : undefined,
    length: clampBoneLength(b.length),
    radius: clampBoneRadius(b.radius),
    color: b.color,
  }));
}

export function sanitizeObjectBones(raw: unknown): ObjectBoneRecord[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: ObjectBoneRecord[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<ObjectBoneRecord>;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : generateProjectId();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : `Hueso ${out.length + 1}`,
      parentId: typeof r.parentId === 'string' && r.parentId.trim() ? r.parentId.trim() : null,
      position: parseTuple3(r.position, [0, 0, 0]),
      rotation: parseTuple3(r.rotation, [0, 0, 0]),
      scale: r.scale !== undefined ? parseTuple3(r.scale, [1, 1, 1]) : undefined,
      length: clampBoneLength(r.length),
      radius: clampBoneRadius(r.radius),
      color: typeof r.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.color)
        ? r.color.toUpperCase()
        : BONE_ACCENTS[out.length % BONE_ACCENTS.length],
    });
  }
  const validIds = new Set(out.map((b) => b.id));
  for (const bone of out) {
    if (bone.parentId && (!validIds.has(bone.parentId) || bone.parentId === bone.id)) {
      bone.parentId = null;
    }
  }
  return out.length > 0 ? out : undefined;
}

export function cloneBonesWithFreshIds(
  bones: ObjectBoneRecord[] | undefined
): ObjectBoneRecord[] | undefined {
  if (!bones || bones.length === 0) return undefined;
  const idMap = new Map<string, string>();
  for (const bone of bones) {
    idMap.set(bone.id, `bone_${generateProjectId().slice(0, 8)}`);
  }
  return bones.map((b) => ({
    ...b,
    id: idMap.get(b.id)!,
    parentId: b.parentId ? (idMap.get(b.parentId) ?? null) : null,
    position: [...b.position] as [number, number, number],
    rotation: [...b.rotation] as [number, number, number],
    scale: b.scale ? ([...b.scale] as [number, number, number]) : undefined,
  }));
}

export function generateUniqueBoneName(existing: ObjectBoneRecord[]): string {
  const used = new Set(existing.map((b) => b.name.toLowerCase()));
  for (let i = 1; i < 1000; i += 1) {
    const candidate = `Hueso ${i}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return `Hueso ${Date.now()}`;
}

export function buildNewBoneRecord(params: {
  existingBones: ObjectBoneRecord[];
  restVertices?: number[];
  parentBone?: ObjectBoneRecord | null;
}): ObjectBoneRecord {
  const {existingBones, restVertices, parentBone} = params;
  let minY = -0.5;
  let maxY = 0.5;
  let cx = 0;
  let cz = 0;
  let maxSpan = 1;

  if (restVertices && restVertices.length >= 3) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    minY = Infinity;
    maxY = -Infinity;
    for (let i = 0; i < restVertices.length; i += 3) {
      const x = restVertices[i];
      const y = restVertices[i + 1];
      const z = restVertices[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    cx = (minX + maxX) * 0.5;
    cz = (minZ + maxZ) * 0.5;
    maxSpan = Math.max(0.5, maxX - minX, maxY - minY, maxZ - minZ);
  }

  const height = Math.max(0.4, maxY - minY);
  const length = clampBoneLength(height * 0.45);
  const radius = clampBoneRadius(maxSpan * 0.78);
  const idx = existingBones.length;

  let position: [number, number, number];
  if (parentBone) {
    // Spawn right at parent's tip along its +Y local axis
    const cosX = Math.cos(parentBone.rotation[0]);
    const sinX = Math.sin(parentBone.rotation[0]);
    const cosZ = Math.cos(parentBone.rotation[2]);
    const sinZ = Math.sin(parentBone.rotation[2]);
    const dx = -sinZ * parentBone.length;
    const dy = cosX * cosZ * parentBone.length;
    const dz = sinX * parentBone.length;
    position = [
      Number((parentBone.position[0] + dx).toFixed(2)),
      Number((parentBone.position[1] + dy).toFixed(2)),
      Number((parentBone.position[2] + dz).toFixed(2)),
    ];
  } else if (idx === 0) {
    position = [
      Number(cx.toFixed(2)),
      Number((minY + height * 0.56).toFixed(2)),
      Number(cz.toFixed(2)),
    ];
  } else {
    const offsets: Array<[number, number, number]> = [
      [0, -height * 0.28, 0],
      [maxSpan * 0.25, 0, 0],
      [-maxSpan * 0.25, 0, 0],
      [0, 0, maxSpan * 0.25],
    ];
    const pick = offsets[(idx - 1) % offsets.length];
    position = [
      Number((cx + pick[0]).toFixed(2)),
      Number(((minY + maxY) * 0.5 + pick[1]).toFixed(2)),
      Number((cz + pick[2]).toFixed(2)),
    ];
  }

  return {
    id: `bone_${generateProjectId().slice(0, 8)}`,
    name: generateUniqueBoneName(existingBones),
    parentId: parentBone?.id ?? null,
    position,
    rotation: [0, 0, 0],
    length,
    radius,
    color: BONE_ACCENTS[idx % BONE_ACCENTS.length],
  };
}

export function isBoneDescendant(
  candidateParentId: string,
  targetBoneId: string,
  bones: ObjectBoneRecord[]
): boolean {
  if (candidateParentId === targetBoneId) return true;
  const byId = new Map(bones.map((b) => [b.id, b]));
  const visited = new Set<string>();
  let curr: string | null | undefined = candidateParentId;
  while (curr && !visited.has(curr)) {
    if (curr === targetBoneId) return true;
    visited.add(curr);
    curr = byId.get(curr)?.parentId;
  }
  return false;
}
