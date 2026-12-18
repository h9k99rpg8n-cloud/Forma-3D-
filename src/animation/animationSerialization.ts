import {makeBoneTrackId, parseBoneTrackId} from '../bones/boneTypes';
import {AnimationClipRecord, AnimationKeyframe} from '../types/forma';
import {clampCurveTension, normalizeCurveMode} from './animationCurves';
import {clampAnimationDuration, sortTrackKeyframes} from './animationEval';
import {DEFAULT_ANIMATION_DURATION, MAX_ANIMATION_DURATION} from './animationTypes';

function parseVec3(raw: unknown, fallback: [number, number, number], minScale?: number): [number, number, number] {
  if (!Array.isArray(raw) || raw.length !== 3) return [...fallback];
  const out: [number, number, number] = [...fallback];
  for (let i = 0; i < 3; i += 1) {
    const n = Number(raw[i]);
    if (Number.isFinite(n)) {
      out[i] = typeof minScale === 'number' ? Math.max(minScale, n) : n;
    }
  }
  return out;
}

export function nextAnimationId(prefix = 'anim'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function generateAnimationName(
  existing: AnimationClipRecord[],
  preferred?: string
): string {
  const clean = preferred?.trim();
  if (clean) return clean;
  const used = new Set(existing.map((c) => c.name.toLowerCase()));
  if (!used.has('animación')) return 'Animación';
  let idx = 2;
  while (idx < 1000) {
    const candidate = `Animación ${idx}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
    idx += 1;
  }
  return `Animación ${Date.now()}`;
}

export function createAnimationClipRecord(
  name: string,
  duration = DEFAULT_ANIMATION_DURATION,
  existing: AnimationClipRecord[] = []
): AnimationClipRecord {
  return {
    id: nextAnimationId('anim'),
    name: generateAnimationName(existing, name),
    duration: clampAnimationDuration(duration),
    tracks: {},
    createdAt: Date.now(),
  };
}

export function cloneAnimationClips(
  clips: AnimationClipRecord[] | undefined
): AnimationClipRecord[] {
  if (!clips || clips.length === 0) return [];
  return clips.map((clip) => {
    const tracks: Record<string, AnimationKeyframe[]> = {};
    for (const [objId, list] of Object.entries(clip.tracks ?? {})) {
      tracks[objId] = list.map((kf) => ({
        id: kf.id,
        time: kf.time,
        position: [kf.position[0], kf.position[1], kf.position[2]],
        rotation: [kf.rotation[0], kf.rotation[1], kf.rotation[2]],
        scale: [kf.scale[0], kf.scale[1], kf.scale[2]],
        ...(kf.curveMode ? {curveMode: normalizeCurveMode(kf.curveMode)} : {}),
        ...(typeof kf.curveTension === 'number' ? {curveTension: clampCurveTension(kf.curveTension)} : {}),
      }));
    }
    return {
      id: clip.id,
      name: clip.name,
      duration: clip.duration,
      tracks,
      createdAt: clip.createdAt,
    };
  });
}

export function sanitizeAnimationClips(
  rawClips: unknown,
  validNodeIds: Set<string>,
  opts?: {regenerateIds?: boolean; idMap?: Map<string, string>}
): {animations: AnimationClipRecord[]; clipIdMap: Map<string, string>} {
  const clipIdMap = new Map<string, string>();
  if (!Array.isArray(rawClips)) return {animations: [], clipIdMap};

  const regenerateIds = opts?.regenerateIds === true;
  const idMap = opts?.idMap;
  const animations: AnimationClipRecord[] = [];

  for (const item of rawClips) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Partial<AnimationClipRecord>;
    const oldClipId = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : nextAnimationId('anim');
    const clipId = regenerateIds ? nextAnimationId('anim') : oldClipId;
    clipIdMap.set(oldClipId, clipId);

    const name =
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : generateAnimationName(animations);
    const duration = clampAnimationDuration(
      typeof raw.duration === 'number' ? raw.duration : DEFAULT_ANIMATION_DURATION
    );

    const tracks: Record<string, AnimationKeyframe[]> = {};
    if (raw.tracks && typeof raw.tracks === 'object') {
      for (const [rawObjId, rawList] of Object.entries(raw.tracks)) {
        const boneRef = parseBoneTrackId(rawObjId);
        const mappedObjId = boneRef
          ? makeBoneTrackId(idMap?.get(boneRef.objectId) ?? boneRef.objectId, boneRef.boneId)
          : (idMap?.get(rawObjId) ?? rawObjId);
        const ownerId = boneRef ? (idMap?.get(boneRef.objectId) ?? boneRef.objectId) : mappedObjId;
        if (!validNodeIds.has(ownerId) || !Array.isArray(rawList)) continue;
        const cleanList: AnimationKeyframe[] = [];
        for (const rawKf of rawList) {
          if (!rawKf || typeof rawKf !== 'object') continue;
          const kf = rawKf as Partial<AnimationKeyframe>;
          const rawTime = typeof kf.time === 'number' && Number.isFinite(kf.time) ? kf.time : 0;
          const time = Number(Math.max(0, Math.min(MAX_ANIMATION_DURATION, rawTime)).toFixed(2));
          cleanList.push({
            id:
              !regenerateIds && typeof kf.id === 'string' && kf.id.trim()
                ? kf.id.trim()
                : nextAnimationId('kf'),
            time,
            position: parseVec3(kf.position, [0, 0, 0]),
            rotation: parseVec3(kf.rotation, [0, 0, 0]),
            scale: parseVec3(kf.scale, [1, 1, 1], 0.01),
            ...(kf.curveMode ? {curveMode: normalizeCurveMode(kf.curveMode)} : {}),
            ...(typeof kf.curveTension === 'number' ? {curveTension: clampCurveTension(kf.curveTension)} : {}),
          });
        }
        if (cleanList.length > 0) {
          tracks[mappedObjId] = sortTrackKeyframes(cleanList);
        }
      }
    }

    animations.push({
      id: clipId,
      name,
      duration,
      tracks,
      createdAt:
        typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
          ? raw.createdAt
          : Date.now(),
    });
  }

  return {animations, clipIdMap};
}

export function duplicateAnimationClips(
  clips: AnimationClipRecord[] | undefined,
  idMap: Map<string, string>,
  activeAnimationId?: string | null
): {animations: AnimationClipRecord[]; activeAnimationId: string | null} {
  if (!clips || clips.length === 0) {
    return {animations: [], activeAnimationId: null};
  }
  const clipIdMap = new Map<string, string>();
  const animations = clips.map((clip) => {
    const nextId = nextAnimationId('anim');
    clipIdMap.set(clip.id, nextId);
    const tracks: Record<string, AnimationKeyframe[]> = {};
    for (const [objId, list] of Object.entries(clip.tracks ?? {})) {
      const boneRef = parseBoneTrackId(objId);
      const targetId = boneRef
        ? makeBoneTrackId(idMap.get(boneRef.objectId) ?? boneRef.objectId, boneRef.boneId)
        : (idMap.get(objId) ?? objId);
      tracks[targetId] = list.map((kf) => ({
        id: nextAnimationId('kf'),
        time: kf.time,
        position: [...kf.position] as [number, number, number],
        rotation: [...kf.rotation] as [number, number, number],
        scale: [...kf.scale] as [number, number, number],
        ...(kf.curveMode ? {curveMode: normalizeCurveMode(kf.curveMode)} : {}),
        ...(typeof kf.curveTension === 'number' ? {curveTension: clampCurveTension(kf.curveTension)} : {}),
      }));
    }
    return {
      id: nextId,
      name: clip.name,
      duration: clip.duration,
      tracks,
      createdAt: Date.now(),
    };
  });
  const nextActive =
    activeAnimationId && clipIdMap.has(activeAnimationId)
      ? (clipIdMap.get(activeAnimationId) ?? null)
      : (animations[0]?.id ?? null);
  return {animations, activeAnimationId: nextActive};
}

export function pruneRemovedNodeTracks(
  clips: AnimationClipRecord[],
  removedIds: string[]
): AnimationClipRecord[] {
  if (removedIds.length === 0 || clips.length === 0) return clips;
  const removed = new Set(removedIds);
  let changed = false;
  const next = clips.map((clip) => {
    let clipChanged = false;
    const nextTracks: Record<string, AnimationKeyframe[]> = {};
    for (const [id, list] of Object.entries(clip.tracks)) {
      const boneRef = parseBoneTrackId(id);
      if (removed.has(id) || (boneRef && removed.has(boneRef.objectId))) {
        clipChanged = true;
      } else {
        nextTracks[id] = list;
      }
    }
    if (clipChanged) {
      changed = true;
      return {...clip, tracks: nextTracks};
    }
    return clip;
  });
  return changed ? next : clips;
}

export function formatTimecodeClock(timeSec: number): string {
  const safe = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const totalSec = Math.floor(safe);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSecondsShort(timeSec: number): string {
  const safe = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
  const clean = Number(safe.toFixed(2));
  return `${clean}s`;
}
