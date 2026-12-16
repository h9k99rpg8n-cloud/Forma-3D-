import {AnimationClipRecord, AnimationKeyframe} from '../types/forma';
import {
  DEFAULT_ANIMATION_DURATION,
  KEYFRAME_COLLISION_EPS,
  KEYFRAME_SNAP_SEC,
  MAX_ANIMATION_DURATION,
  MIN_ANIMATION_DURATION,
  ObjectTransformTuple,
  UpsertKeyframeResult,
} from './animationTypes';

export function clampAnimationTime(timeSec: number, duration: number): number {
  const safeDur = Number.isFinite(duration) ? Math.max(MIN_ANIMATION_DURATION, duration) : DEFAULT_ANIMATION_DURATION;
  const raw = Number.isFinite(timeSec) ? timeSec : 0;
  return Math.max(0, Math.min(safeDur, raw));
}

export function snapAnimationTime(timeSec: number, duration: number): number {
  const clamped = clampAnimationTime(timeSec, duration);
  const snapped = Math.round(clamped / KEYFRAME_SNAP_SEC) * KEYFRAME_SNAP_SEC;
  return Number(Math.max(0, Math.min(duration, snapped)).toFixed(2));
}

export function clampAnimationDuration(rawDuration: number): number {
  if (!Number.isFinite(rawDuration)) return DEFAULT_ANIMATION_DURATION;
  const clamped = Math.max(MIN_ANIMATION_DURATION, Math.min(MAX_ANIMATION_DURATION, rawDuration));
  return Number((Math.round(clamped * 10) / 10).toFixed(1));
}

export function sortTrackKeyframes(keyframes: AnimationKeyframe[]): AnimationKeyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

function generateKfId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `kf_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `kf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function upsertTrackKeyframe(
  clip: AnimationClipRecord,
  objectId: string,
  timeSec: number,
  pose: ObjectTransformTuple
): UpsertKeyframeResult {
  const cleanTime = Number(Math.max(0, Math.min(MAX_ANIMATION_DURATION, timeSec)).toFixed(2));
  const nextDuration = cleanTime > clip.duration ? clampAnimationDuration(cleanTime) : clip.duration;
  const existing = clip.tracks[objectId] ?? [];
  const nearIdx = existing.findIndex((kf) => Math.abs(kf.time - cleanTime) <= KEYFRAME_COLLISION_EPS);

  const nextPos: [number, number, number] = [pose.position[0], pose.position[1], pose.position[2]];
  const nextRot: [number, number, number] = [pose.rotation[0], pose.rotation[1], pose.rotation[2]];
  const nextScale: [number, number, number] = [pose.scale[0], pose.scale[1], pose.scale[2]];

  let keyframeId: string;
  let updatedExisting = false;
  let nextTrack: AnimationKeyframe[];

  if (nearIdx >= 0) {
    updatedExisting = true;
    keyframeId = existing[nearIdx].id;
    nextTrack = existing.map((kf, idx) =>
      idx === nearIdx
        ? {...kf, time: cleanTime, position: nextPos, rotation: nextRot, scale: nextScale}
        : kf
    );
  } else {
    keyframeId = generateKfId();
    nextTrack = [
      ...existing,
      {id: keyframeId, time: cleanTime, position: nextPos, rotation: nextRot, scale: nextScale},
    ];
  }

  return {
    tracks: {
      ...clip.tracks,
      [objectId]: sortTrackKeyframes(nextTrack),
    },
    keyframeId,
    duration: nextDuration,
    updatedExisting,
  };
}

export function moveTrackKeyframe(
  clip: AnimationClipRecord,
  objectId: string,
  keyframeId: string,
  nextTimeSec: number
): AnimationKeyframe[] {
  const track = clip.tracks[objectId] ?? [];
  const target = track.find((kf) => kf.id === keyframeId);
  if (!target) return track;

  const snapped = snapAnimationTime(nextTimeSec, clip.duration);
  const filtered = track.filter(
    (kf) => kf.id === keyframeId || Math.abs(kf.time - snapped) > KEYFRAME_COLLISION_EPS * 0.5
  );
  return sortTrackKeyframes(
    filtered.map((kf) => (kf.id === keyframeId ? {...kf, time: snapped} : kf))
  );
}

export function deleteTrackKeyframe(
  clip: AnimationClipRecord,
  objectId: string,
  keyframeId: string
): Record<string, AnimationKeyframe[]> {
  const track = clip.tracks[objectId] ?? [];
  const remaining = track.filter((kf) => kf.id !== keyframeId);
  const nextTracks = {...clip.tracks};
  if (remaining.length === 0) {
    delete nextTracks[objectId];
  } else {
    nextTracks[objectId] = remaining;
  }
  return nextTracks;
}

// Pure XYZ Euler <-> Quaternion slerp so rotations interpolate cleanly without gimbal flips
interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

function eulerXyzToQuat(rx: number, ry: number, rz: number): Quat {
  const c1 = Math.cos(rx * 0.5);
  const c2 = Math.cos(ry * 0.5);
  const c3 = Math.cos(rz * 0.5);
  const s1 = Math.sin(rx * 0.5);
  const s2 = Math.sin(ry * 0.5);
  const s3 = Math.sin(rz * 0.5);
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}

function clampUnit(v: number): number {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}

function quatToEulerXyz(q: Quat): [number, number, number] {
  const x = q.x;
  const y = q.y;
  const z = q.z;
  const w = q.w;
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const m11 = 1 - 2 * (yy + zz);
  const m12 = 2 * (x * y - w * z);
  const m13 = 2 * (x * z + w * y);
  const m22 = 1 - 2 * (xx + zz);
  const m23 = 2 * (y * z - w * x);
  const m32 = 2 * (y * z + w * x);
  const m33 = 1 - 2 * (xx + yy);

  const ry = Math.asin(clampUnit(m13));
  if (Math.abs(m13) < 0.9999999) {
    return [Math.atan2(-m23, m33), ry, Math.atan2(-m12, m11)];
  }
  return [Math.atan2(m32, m22), ry, 0];
}

function slerpQuat(a: Quat, b: Quat, t: number): Quat {
  let bx = b.x;
  let by = b.y;
  let bz = b.z;
  let bw = b.w;
  let dot = a.x * bx + a.y * by + a.z * bz + a.w * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (dot > 0.9995) {
    const lx = a.x + (bx - a.x) * t;
    const ly = a.y + (by - a.y) * t;
    const lz = a.z + (bz - a.z) * t;
    const lw = a.w + (bw - a.w) * t;
    const len = Math.hypot(lx, ly, lz, lw) || 1;
    return {x: lx / len, y: ly / len, z: lz / len, w: lw / len};
  }
  const theta0 = Math.acos(clampUnit(dot));
  const sinTheta0 = Math.sin(theta0);
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return {
    x: s0 * a.x + s1 * bx,
    y: s0 * a.y + s1 * by,
    z: s0 * a.z + s1 * bz,
    w: s0 * a.w + s1 * bw,
  };
}

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function evaluateTrackAtTime(
  track: AnimationKeyframe[] | undefined,
  timeSec: number
): ObjectTransformTuple | null {
  if (!track || track.length === 0) return null;
  if (track.length === 1 || timeSec <= track[0].time) {
    const first = track[0];
    return {
      position: [...first.position],
      rotation: [...first.rotation],
      scale: [...first.scale],
    };
  }
  const last = track[track.length - 1];
  if (timeSec >= last.time) {
    return {
      position: [...last.position],
      rotation: [...last.rotation],
      scale: [...last.scale],
    };
  }

  for (let i = 0; i < track.length - 1; i += 1) {
    const k0 = track[i];
    const k1 = track[i + 1];
    if (timeSec >= k0.time && timeSec <= k1.time) {
      const span = k1.time - k0.time;
      if (span <= 1e-6) {
        return {
          position: [...k1.position],
          rotation: [...k1.rotation],
          scale: [...k1.scale],
        };
      }
      const alpha = (timeSec - k0.time) / span;
      const q0 = eulerXyzToQuat(k0.rotation[0], k0.rotation[1], k0.rotation[2]);
      const q1 = eulerXyzToQuat(k1.rotation[0], k1.rotation[1], k1.rotation[2]);
      return {
        position: lerpVec3(k0.position, k1.position, alpha),
        rotation: quatToEulerXyz(slerpQuat(q0, q1, alpha)),
        scale: lerpVec3(k0.scale, k1.scale, alpha),
      };
    }
  }

  return null;
}

export function evaluateClipAtTime(
  clip: AnimationClipRecord | null | undefined,
  timeSec: number
): Record<string, ObjectTransformTuple> {
  const result: Record<string, ObjectTransformTuple> = {};
  if (!clip) return result;
  for (const [objectId, track] of Object.entries(clip.tracks)) {
    const pose = evaluateTrackAtTime(track, timeSec);
    if (pose) result[objectId] = pose;
  }
  return result;
}
