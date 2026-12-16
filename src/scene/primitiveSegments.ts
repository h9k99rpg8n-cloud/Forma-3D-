import {PrimitiveKind, SceneObjectKind, SceneObjectRecord} from '../types/forma';

export const MIN_PRIMITIVE_SEGMENTS = 3;
export const MAX_PRIMITIVE_SEGMENTS = 64;

export type SegmentablePrimitiveKind =
  | 'uv_sphere'
  | 'cylinder'
  | 'prism'
  | 'cone'
  | 'torus';

export function isSegmentablePrimitiveKind(
  kind: SceneObjectKind
): kind is SegmentablePrimitiveKind {
  return (
    kind === 'uv_sphere' ||
    kind === 'cylinder' ||
    kind === 'prism' ||
    kind === 'cone' ||
    kind === 'torus'
  );
}

export function getSegmentsControlLabel(kind: SceneObjectKind): string {
  return kind === 'prism' ? 'Lados' : 'Segmentos';
}

export function getDefaultPrimitiveSegments(kind: SceneObjectKind): number {
  if (kind === 'prism') return 3;
  return kind === 'torus' ? 18 : 16;
}

export function clampPrimitiveSegments(
  raw: unknown,
  kind: SceneObjectKind
): number {
  const fallback = getDefaultPrimitiveSegments(kind);
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(
    MIN_PRIMITIVE_SEGMENTS,
    Math.min(MAX_PRIMITIVE_SEGMENTS, Math.round(raw))
  );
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
