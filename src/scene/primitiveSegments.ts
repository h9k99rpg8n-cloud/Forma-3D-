import {PrimitiveKind, SceneObjectKind, SceneObjectRecord} from '../types/forma';

export const MIN_PRIMITIVE_SEGMENTS = 1;
export const MAX_PRIMITIVE_SEGMENTS = 64;

export type SegmentablePrimitiveKind =
  | 'cube'
  | 'plane'
  | 'uv_sphere'
  | 'cylinder'
  | 'prism'
  | 'cone'
  | 'torus';

export interface PrimitiveSegmentBounds {
  min: number;
  max: number;
  defaultValue: number;
}

export function isSegmentablePrimitiveKind(
  kind: SceneObjectKind
): kind is SegmentablePrimitiveKind {
  return (
    kind === 'cube' ||
    kind === 'plane' ||
    kind === 'uv_sphere' ||
    kind === 'cylinder' ||
    kind === 'prism' ||
    kind === 'cone' ||
    kind === 'torus'
  );
}

export function getPrimitiveSegmentBounds(
  kind: SceneObjectKind
): PrimitiveSegmentBounds {
  switch (kind) {
    case 'cube':
      return {min: 1, max: 20, defaultValue: 1};
    case 'plane':
      return {min: 1, max: 32, defaultValue: 1};
    case 'prism':
      return {min: 3, max: 64, defaultValue: 3};
    case 'torus':
      return {min: 3, max: 64, defaultValue: 18};
    default:
      return {min: 3, max: 64, defaultValue: 16};
  }
}

export function getSegmentsControlLabel(kind: SceneObjectKind): string {
  return kind === 'prism' ? 'Lados' : 'Segmentos';
}

export function getDefaultPrimitiveSegments(kind: SceneObjectKind): number {
  return getPrimitiveSegmentBounds(kind).defaultValue;
}

export function clampPrimitiveSegments(
  raw: unknown,
  kind: SceneObjectKind
): number {
  const bounds = getPrimitiveSegmentBounds(kind);
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return bounds.defaultValue;
  }
  return Math.max(bounds.min, Math.min(bounds.max, Math.round(raw)));
}

export function sanitizeObjectSegments(
  raw: unknown,
  kind: SceneObjectKind
): number | undefined {
  if (!isSegmentablePrimitiveKind(kind)) return undefined;
  if (raw === undefined || raw === null) return undefined;
  return clampPrimitiveSegments(raw, kind);
}

export function getObjectSegments(
  record: Pick<SceneObjectRecord, 'kind' | 'segments'>
): number {
  return clampPrimitiveSegments(record.segments, record.kind);
}

export function computeSphereHeightSegments(radialSegments: number): number {
  return Math.max(3, Math.min(40, Math.round(radialSegments * 0.625)));
}

export function computeTorusMinorSegments(majorSegments: number): number {
  return Math.max(3, Math.min(36, Math.round(majorSegments * 0.55)));
}

export function isPrimitiveKindWithSegments(kind: PrimitiveKind): boolean {
  return isSegmentablePrimitiveKind(kind);
}
