import {AnimationKeyframe} from '../types/forma';

export const DEFAULT_ANIMATION_DURATION = 2;
export const MIN_ANIMATION_DURATION = 0.5;
export const MAX_ANIMATION_DURATION = 30;
export const KEYFRAME_SNAP_SEC = 0.05;
export const KEYFRAME_COLLISION_EPS = 0.03;
export const DEFAULT_TIMELINE_PX_PER_SEC = 104;

export interface ObjectTransformTuple {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export type AnimationBasePoseMap = Record<string, ObjectTransformTuple>;

export interface UpsertKeyframeResult {
  tracks: Record<string, AnimationKeyframe[]>;
  keyframeId: string;
  duration: number;
  updatedExisting: boolean;
}
