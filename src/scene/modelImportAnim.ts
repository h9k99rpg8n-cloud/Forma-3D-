import type * as THREE from 'three';
import {generateProjectId} from '../projects/projectService';
import {importObjectTextureFile} from '../storage/textureAssetStore';
import {AnimationClipRecord, AnimationKeyframe, MaterialPresetId} from '../types/forma';

export interface ExtractedMaterialData {
  color?: string;
  materialPreset?: MaterialPresetId;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  opacity?: number;
  emissiveColor?: string;
  emissiveIntensity?: number;
  textureAssetId?: string;
  textureFileName?: string;
  materialCounted: boolean;
}

const MAX_IMPORT_TEX_DIM = 512;
const MAX_CLIPS_PER_IMPORT = 8;
const MAX_KEYFRAMES_PER_TRACK = 48;

const clamp01 = (n: number) => Math.max(0, Math.min(1, Math.round(n * 100) / 100));
const roundVec3 = (x: number, y: number, z: number): [number, number, number] => [
  Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(z * 1000) / 1000,
];

async function compressThreeTextureToStore(
  tex: THREE.Texture | null | undefined,
  labelPrefix: string
): Promise<{assetId: string; fileName: string} | null> {
  if (!tex || !tex.image || typeof document === 'undefined') return null;
  const img = tex.image as {width?: number; height?: number; naturalWidth?: number; naturalHeight?: number};
  const srcW = img.naturalWidth || img.width || 0;
  const srcH = img.naturalHeight || img.height || 0;
  if (srcW < 4 || srcH < 4) return null;

  const scale = Math.min(1, MAX_IMPORT_TEX_DIM / srcW, MAX_IMPORT_TEX_DIM / srcH);
  const w = Math.max(8, Math.round(srcW * scale));
  const h = Math.max(8, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(tex.image as CanvasImageSource, 0, 0, w, h);
    let hasAlpha = false;
    try {
      const px = ctx.getImageData(0, 0, w, h).data;
      for (let i = 3; i < px.length; i += 32) {
        if (px[i] < 248) { hasAlpha = true; break; }
      }
    } catch { hasAlpha = false; }
    const mime = hasAlpha ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, hasAlpha ? undefined : 0.78));
    if (!blob) return null;
    const ext = hasAlpha ? 'png' : 'jpg';
    const safeName = `${labelPrefix.replace(/[^a-z0-9_-]/gi, '_').slice(0, 24) || 'tex'}.${ext}`;
    const imported = await importObjectTextureFile(new File([blob], safeName, {type: mime}));
    return {assetId: imported.assetId, fileName: imported.fileName};
  } catch {
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function extractMeshMaterialProps(
  material: THREE.Material | THREE.Material[] | null | undefined,
  labelPrefix: string
): Promise<ExtractedMaterialData> {
  const mat = Array.isArray(material) ? material[0] : material;
  if (!mat) return {materialCounted: false};

  const anyMat = mat as unknown as {
    color?: {getHexString?: () => string}; roughness?: number; metalness?: number; clearcoat?: number;
    transmission?: number; opacity?: number; transparent?: boolean;
    emissive?: {getHexString?: () => string}; emissiveIntensity?: number; map?: THREE.Texture | null; type?: string;
  };

  const color = anyMat.color?.getHexString ? `#${anyMat.color.getHexString().toUpperCase()}` : '#9CA3AF';
  const roughness = typeof anyMat.roughness === 'number' ? clamp01(anyMat.roughness) : 0.62;
  const metalness = typeof anyMat.metalness === 'number' ? clamp01(anyMat.metalness) : 0.08;
  const clearcoat = typeof anyMat.clearcoat === 'number' && anyMat.clearcoat > 0 ? clamp01(anyMat.clearcoat) : undefined;
  const rawOpacity = typeof anyMat.opacity === 'number' ? anyMat.opacity : 1;
  const opacity = (anyMat.transparent || rawOpacity < 0.99) ? Math.max(0.08, clamp01(rawOpacity)) : undefined;

  let emissiveColor: string | undefined;
  let emissiveIntensity: number | undefined;
  if (anyMat.emissive?.getHexString) {
    const eHex = `#${anyMat.emissive.getHexString().toUpperCase()}`;
    if (eHex !== '#000000') {
      emissiveColor = eHex;
      emissiveIntensity = Math.min(3, Math.max(0.1, Number(anyMat.emissiveIntensity ?? 1)));
    }
  }

  let materialPreset: MaterialPresetId | undefined;
  if ((anyMat.transmission ?? 0) > 0.3 || (opacity !== undefined && opacity < 0.65)) materialPreset = 'glass';
  else if (metalness >= 0.85 && roughness <= 0.25) materialPreset = 'chrome';
  else if (anyMat.type === 'MeshPhysicalMaterial' && clearcoat) materialPreset = 'three_physical';
  else if (anyMat.type === 'MeshToonMaterial') materialPreset = 'three_toon';

  const savedTex = await compressThreeTextureToStore(anyMat.map, labelPrefix);
  return {
    color, materialPreset, roughness, metalness, clearcoat, opacity, emissiveColor, emissiveIntensity,
    textureAssetId: savedTex?.assetId, textureFileName: savedTex?.fileName, materialCounted: true,
  };
}

function approxVecEqual(a: [number, number, number], b: [number, number, number], eps = 0.002): boolean {
  return Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps && Math.abs(a[2] - b[2]) < eps;
}

type TrackInterpolant = {evaluate: (t: number) => ArrayLike<number>};

function buildTrackSampler(track: THREE.KeyframeTrack | undefined): TrackInterpolant | undefined {
  if (!track) return undefined;
  const maybeCreate = (track as unknown as {createInterpolant?: () => TrackInterpolant}).createInterpolant;
  if (typeof maybeCreate === 'function') return maybeCreate.call(track);
  const stride = Math.max(1, track.getValueSize());
  const {times, values} = track;
  return {
    evaluate: (t: number) => {
      if (times.length === 0) return new Float32Array(stride);
      if (t <= times[0] || times.length === 1) return values.slice(0, stride);
      const last = times.length - 1;
      if (t >= times[last]) return values.slice(last * stride, (last + 1) * stride);
      let hi = 1;
      while (hi < last && times[hi] < t) hi += 1;
      const lo = hi - 1;
      const span = times[hi] - times[lo];
      const alpha = span > 1e-6 ? (t - times[lo]) / span : 0;
      const out = new Float32Array(stride);
      for (let k = 0; k < stride; k++) out[k] = values[lo * stride + k] * (1 - alpha) + values[hi * stride + k] * alpha;
      return out;
    },
  };
}

export function convertThreeAnimationsToForma(params: {
  three: typeof THREE;
  clips: THREE.AnimationClip[];
  nodeNameToTargetIds: Map<string, string[]>;
  defaultObjectId?: string;
  basePoses: Record<string, {position: [number, number, number]; rotation: [number, number, number]; scale: [number, number, number]}>;
  scaleFactor: number;
  centerOffset: [number, number, number];
  clipPrefix: string;
}): AnimationClipRecord[] {
  const {three, clips, nodeNameToTargetIds, defaultObjectId, basePoses, scaleFactor, clipPrefix} = params;
  const outClips: AnimationClipRecord[] = [];
  const quat = new three.Quaternion();
  const euler = new three.Euler(0, 0, 0, 'XYZ');

  for (let ci = 0; ci < Math.min(clips.length, MAX_CLIPS_PER_IMPORT); ci++) {
    const srcClip = clips[ci];
    if (!srcClip || !srcClip.tracks || srcClip.tracks.length === 0) continue;
    const duration = Math.max(0.25, Math.min(120, Math.round((srcClip.duration || 2) * 100) / 100));

    type ParsedTrackGroup = {
      pos?: THREE.KeyframeTrack;
      rot?: THREE.KeyframeTrack;
      scl?: THREE.KeyframeTrack;
    };
    const perTarget = new Map<string, ParsedTrackGroup>();

    for (const tr of srcClip.tracks) {
      const dotIdx = tr.name.lastIndexOf('.');
      if (dotIdx <= 0) continue;
      const nodeRaw = tr.name.slice(0, dotIdx);
      const prop = tr.name.slice(dotIdx + 1);
      if (prop !== 'position' && prop !== 'quaternion' && prop !== 'scale') continue;

      const stripped = nodeRaw.split('/').pop()?.replace(/\[.*?\]/g, '') ?? nodeRaw;
      const targetIds =
        nodeNameToTargetIds.get(nodeRaw) ??
        nodeNameToTargetIds.get(stripped) ??
        (defaultObjectId ? [defaultObjectId] : []);

      for (const tid of targetIds) {
        const entry = perTarget.get(tid) ?? {};
        if (prop === 'position') entry.pos = tr;
        else if (prop === 'quaternion') entry.rot = tr;
        else entry.scl = tr;
        perTarget.set(tid, entry);
      }
    }

    const tracks: Record<string, AnimationKeyframe[]> = {};
    for (const [tid, grp] of perTarget.entries()) {
      const timeSet = new Set<number>([0, duration]);
      for (const tr of [grp.pos, grp.rot, grp.scl]) {
        if (!tr) continue;
        for (let i = 0; i < tr.times.length; i++) {
          timeSet.add(Math.min(duration, Math.max(0, Math.round(tr.times[i] * 1000) / 1000)));
        }
      }
      let times = Array.from(timeSet).sort((a, b) => a - b);
      if (times.length > MAX_KEYFRAMES_PER_TRACK) {
        const sampled: number[] = [];
        for (let i = 0; i < MAX_KEYFRAMES_PER_TRACK; i++) {
          sampled.push((i / (MAX_KEYFRAMES_PER_TRACK - 1)) * duration);
        }
        times = sampled;
      }

      const posInterp = buildTrackSampler(grp.pos);
      const rotInterp = buildTrackSampler(grp.rot);
      const sclInterp = buildTrackSampler(grp.scl);
      const base = basePoses[tid] ?? {position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1]};
      const isBone = tid.includes('::');
      const posScale = isBone ? 1 : scaleFactor;

      const keyframes: AnimationKeyframe[] = [];
      for (const t of times) {
        let pos = base.position;
        if (posInterp) {
          const v = posInterp.evaluate(t);
          pos = roundVec3(v[0] * posScale, v[1] * posScale, v[2] * posScale);
        }
        let rot = base.rotation;
        if (rotInterp) {
          const q = rotInterp.evaluate(t);
          quat.set(q[0], q[1], q[2], q[3]).normalize();
          euler.setFromQuaternion(quat, 'XYZ');
          rot = roundVec3(euler.x, euler.y, euler.z);
        }
        let scl = base.scale;
        if (sclInterp) {
          const s = sclInterp.evaluate(t);
          scl = roundVec3(s[0], s[1], s[2]);
        }
        const prev = keyframes[keyframes.length - 1];
        if (
          prev &&
          keyframes.length > 1 &&
          t < duration - 1e-4 &&
          approxVecEqual(prev.position, pos) &&
          approxVecEqual(prev.rotation, rot) &&
          approxVecEqual(prev.scale, scl)
        ) {
          continue;
        }
        keyframes.push({id: generateProjectId(), time: Math.round(t * 1000) / 1000, position: pos, rotation: rot, scale: scl});
      }

      if (keyframes.length >= 2) {
        tracks[tid] = keyframes;
      }
    }

    if (Object.keys(tracks).length > 0) {
      outClips.push({
        id: generateProjectId(),
        name: srcClip.name?.trim() || `${clipPrefix} ${ci + 1}`,
        duration,
        tracks,
        createdAt: Date.now(),
      });
    }
  }

  return outClips;
}
