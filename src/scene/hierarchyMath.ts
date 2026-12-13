import {
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';

export interface SimpleTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

type Quat = [number, number, number, number];
type Mat4 = number[];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function eulerXyzToQuat(rx: number, ry: number, rz: number): Quat {
  const c1 = Math.cos(rx * 0.5);
  const c2 = Math.cos(ry * 0.5);
  const c3 = Math.cos(rz * 0.5);
  const s1 = Math.sin(rx * 0.5);
  const s2 = Math.sin(ry * 0.5);
  const s3 = Math.sin(rz * 0.5);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3,
  ];
}

function mat3ToEulerXyz(m11: number, m12: number, m13: number, m22: number, m23: number, m32: number, m33: number): [number, number, number] {
  const ry = Math.asin(clamp(m13, -1, 1));
  if (Math.abs(m13) < 0.9999999) {
    return [Math.atan2(-m23, m33), ry, Math.atan2(-m12, m11)];
  }
  return [Math.atan2(m32, m22), ry, 0];
}

export function composeTRS(t: SimpleTransform): Mat4 {
  const [px, py, pz] = t.position;
  const [rx, ry, rz] = t.rotation;
  const [sx, sy, sz] = t.scale;
  const [x, y, z, w] = eulerXyzToQuat(rx, ry, rz);
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    px, py, pz, 1,
  ];
}

export function multiplyMat4(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

export function invertMat4(m: Mat4): Mat4 {
  const n11 = m[0], n21 = m[1], n31 = m[2], n41 = m[3];
  const n12 = m[4], n22 = m[5], n32 = m[6], n42 = m[7];
  const n13 = m[8], n23 = m[9], n33 = m[10], n43 = m[11];
  const n14 = m[12], n24 = m[13], n34 = m[14], n44 = m[15];

  const t11 = n23 * n34 * n42 - n24 * n33 * n42 + n24 * n32 * n43 - n22 * n34 * n43 - n23 * n32 * n44 + n22 * n33 * n44;
  const t12 = n14 * n33 * n42 - n13 * n34 * n42 - n14 * n32 * n43 + n12 * n34 * n43 + n13 * n32 * n44 - n12 * n33 * n44;
  const t13 = n13 * n24 * n42 - n14 * n23 * n42 + n14 * n22 * n43 - n12 * n24 * n43 - n13 * n22 * n44 + n12 * n23 * n44;
  const t14 = n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34;

  const det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;
  if (Math.abs(det) < 1e-12) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const inv = 1 / det;
  return [
    t11 * inv,
    (n24 * n33 * n41 - n23 * n34 * n41 - n24 * n31 * n43 + n21 * n34 * n43 + n23 * n31 * n44 - n21 * n33 * n44) * inv,
    (n22 * n34 * n41 - n24 * n32 * n41 + n24 * n31 * n42 - n21 * n34 * n42 - n22 * n31 * n44 + n21 * n32 * n44) * inv,
    (n23 * n32 * n41 - n22 * n33 * n41 - n23 * n31 * n42 + n21 * n33 * n42 + n22 * n31 * n43 - n21 * n32 * n43) * inv,
    t12 * inv,
    (n13 * n34 * n41 - n14 * n33 * n41 + n14 * n31 * n43 - n11 * n34 * n43 - n13 * n31 * n44 + n11 * n33 * n44) * inv,
    (n14 * n32 * n41 - n12 * n34 * n41 - n14 * n31 * n42 + n11 * n34 * n42 + n12 * n31 * n44 - n11 * n32 * n44) * inv,
    (n12 * n33 * n41 - n13 * n32 * n41 + n13 * n31 * n42 - n11 * n33 * n42 - n12 * n31 * n43 + n11 * n32 * n43) * inv,
    t13 * inv,
    (n14 * n23 * n41 - n13 * n24 * n41 - n14 * n21 * n43 + n11 * n24 * n43 + n13 * n21 * n44 - n11 * n23 * n44) * inv,
    (n12 * n24 * n41 - n14 * n22 * n41 + n14 * n21 * n42 - n11 * n24 * n42 - n12 * n21 * n44 + n11 * n22 * n44) * inv,
    (n13 * n22 * n41 - n12 * n23 * n41 - n13 * n21 * n42 + n11 * n23 * n42 + n12 * n21 * n43 - n11 * n22 * n43) * inv,
    t14 * inv,
    (n13 * n24 * n31 - n14 * n23 * n31 + n14 * n21 * n33 - n11 * n24 * n33 - n13 * n21 * n34 + n11 * n23 * n34) * inv,
    (n14 * n22 * n31 - n12 * n24 * n31 - n14 * n21 * n32 + n11 * n24 * n32 + n12 * n21 * n34 - n11 * n22 * n34) * inv,
    (n12 * n23 * n31 - n13 * n22 * n31 + n13 * n21 * n32 - n11 * n23 * n32 - n12 * n21 * n33 + n11 * n22 * n33) * inv,
  ];
}

export function decomposeTRS(m: Mat4): SimpleTransform {
  const sxRaw = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]) || 1;
  const sz = Math.hypot(m[8], m[9], m[10]) || 1;
  const det =
    m[0] * (m[5] * m[10] - m[6] * m[9]) -
    m[4] * (m[1] * m[10] - m[2] * m[9]) +
    m[8] * (m[1] * m[6] - m[2] * m[5]);
  const sx = (det < 0 ? -sxRaw : sxRaw) || 1;
  const r00 = m[0] / sx, r10 = m[1] / sx, r20 = m[2] / sx;
  const r01 = m[4] / sy, r11 = m[5] / sy, r21 = m[6] / sy;
  const r02 = m[8] / sz, r12 = m[9] / sz, r22 = m[10] / sz;
  void r10; void r20;
  return {
    position: [m[12], m[13], m[14]],
    rotation: mat3ToEulerXyz(r00, r01, r02, r11, r12, r21, r22),
    scale: [Math.abs(sx) < 0.01 ? 0.01 : sx, Math.max(0.01, sy), Math.max(0.01, sz)],
  };
}

export function toSimpleTransform(item: {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}): SimpleTransform {
  return {
    position: [item.position[0], item.position[1], item.position[2]],
    rotation: item.rotation ? [item.rotation[0], item.rotation[1], item.rotation[2]] : [0, 0, 0],
    scale: item.scale ? [item.scale[0], item.scale[1], item.scale[2]] : [1, 1, 1],
  };
}

export function worldToLocalTransform(world: SimpleTransform, parent: SimpleTransform): SimpleTransform {
  return decomposeTRS(multiplyMat4(invertMat4(composeTRS(parent)), composeTRS(world)));
}

export function localToWorldTransform(local: SimpleTransform, parent: SimpleTransform): SimpleTransform {
  return decomposeTRS(multiplyMat4(composeTRS(parent), composeTRS(local)));
}

export function computeCentroid(positions: [number, number, number][]): [number, number, number] {
  if (positions.length === 0) return [0, 0, 0];
  let x = 0, y = 0, z = 0;
  for (const p of positions) {
    x += p[0];
    y += p[1];
    z += p[2];
  }
  const n = positions.length;
  return [x / n, y / n, z / n];
}

export function generateUniqueBlenderName(rawBase: string, existingNames: string[]): string {
  const stripped = rawBase.trim().replace(/\.\d{3}$/, '') || 'Objeto';
  const used = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  if (!used.has(stripped.toLowerCase())) return stripped;
  let idx = 1;
  while (idx < 1000) {
    const candidate = `${stripped}.${String(idx).padStart(3, '0')}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
    idx += 1;
  }
  return `${stripped}.${Date.now().toString().slice(-3)}`;
}

export function isFolderDescendant(
  folderId: string,
  candidateParentId: string | null | undefined,
  folders: SceneFolderRecord[]
): boolean {
  let curr = candidateParentId ?? null;
  const visited = new Set<string>();
  while (curr) {
    if (curr === folderId) return true;
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = folders.find((f) => f.id === curr)?.parentFolderId ?? null;
  }
  return false;
}

export function collectFolderDescendantIds(
  rootFolderId: string,
  folders: SceneFolderRecord[]
): Set<string> {
  const result = new Set<string>([rootFolderId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (!result.has(f.id) && f.parentFolderId && result.has(f.parentFolderId)) {
        result.add(f.id);
        added = true;
      }
    }
  }
  return result;
}

function isFolderChainVisible(folderId: string | null | undefined, folders: SceneFolderRecord[]): boolean {
  let curr = folderId ?? null;
  const seen = new Set<string>();
  while (curr && !seen.has(curr)) {
    seen.add(curr);
    const f = folders.find((item) => item.id === curr);
    if (!f) break;
    if (f.visible === false) return false;
    curr = f.parentFolderId ?? null;
  }
  return true;
}

function isFolderChainLocked(folderId: string | null | undefined, folders: SceneFolderRecord[]): boolean {
  let curr = folderId ?? null;
  const seen = new Set<string>();
  while (curr && !seen.has(curr)) {
    seen.add(curr);
    const f = folders.find((item) => item.id === curr);
    if (!f) break;
    if (f.locked) return true;
    curr = f.parentFolderId ?? null;
  }
  return false;
}

export function isFolderEffectivelyVisible(folder: SceneFolderRecord, folders: SceneFolderRecord[]): boolean {
  return folder.visible !== false && isFolderChainVisible(folder.parentFolderId, folders);
}

export function isFolderEffectivelyLocked(folder: SceneFolderRecord, folders: SceneFolderRecord[]): boolean {
  return Boolean(folder.locked) || isFolderChainLocked(folder.parentFolderId, folders);
}

export function isGroupEffectivelyVisible(group: SceneGroupRecord, folders: SceneFolderRecord[]): boolean {
  return group.visible !== false && isFolderChainVisible(group.folderId, folders);
}

export function isGroupEffectivelyLocked(group: SceneGroupRecord, folders: SceneFolderRecord[]): boolean {
  return Boolean(group.locked) || isFolderChainLocked(group.folderId, folders);
}

export function isObjectEffectivelyVisible(
  obj: SceneObjectRecord,
  folders: SceneFolderRecord[],
  groups: SceneGroupRecord[]
): boolean {
  if (obj.visible === false) return false;
  if (obj.groupId) {
    const grp = groups.find((g) => g.id === obj.groupId);
    if (grp && !isGroupEffectivelyVisible(grp, folders)) return false;
  }
  return isFolderChainVisible(obj.folderId, folders);
}

export function isObjectEffectivelyLocked(
  obj: SceneObjectRecord,
  folders: SceneFolderRecord[],
  groups: SceneGroupRecord[]
): boolean {
  if (obj.locked) return true;
  if (obj.groupId) {
    const grp = groups.find((g) => g.id === obj.groupId);
    if (grp && isGroupEffectivelyLocked(grp, folders)) return true;
  }
  return isFolderChainLocked(obj.folderId, folders);
}
