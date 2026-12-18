import {AnimationCurveMode} from '../types/forma';

export const DEFAULT_EDITED_CURVE_TENSION = 0.72;

export function normalizeCurveMode(mode: unknown): AnimationCurveMode {
  if (mode === 'linear' || mode === 'normal' || mode === 'edited') return mode;
  return 'normal';
}

export function clampCurveTension(raw: unknown): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : DEFAULT_EDITED_CURVE_TENSION;
  return Number(Math.max(0.15, Math.min(0.95, n)).toFixed(2));
}

/**
 * Evaluates normalized progress t in [0, 1] using the keyframe curve mode:
 * - linear: steady constant speed
 * - normal: smooth cubic ease-in-out
 * - edited: tension-driven Hermite/bezier curve (low <0.5 snappy start, high >0.5 punchy ease)
 */
export function applyCurveAlpha(
  rawAlpha: number,
  mode: AnimationCurveMode | undefined,
  tension = DEFAULT_EDITED_CURVE_TENSION
): number {
  const t = Math.max(0, Math.min(1, rawAlpha));
  const cleanMode = normalizeCurveMode(mode);
  if (cleanMode === 'linear') return t;
  if (cleanMode === 'normal') {
    return t * t * (3 - 2 * t);
  }
  // Curva editada: tensión 0.15..0.95 controla la pendiente y aceleración Bézier cúbica
  const k = clampCurveTension(tension);
  const smooth = t * t * (3 - 2 * t);
  const p0 = 0;
  const p1 = Math.max(0.02, 1 - k);
  const p2 = Math.min(0.98, k);
  const p3 = 1;
  const u = 1 - t;
  const bezier =
    u * u * u * p0 +
    3 * u * u * t * p1 +
    3 * u * t * t * p2 +
    t * t * t * p3;
  return smooth * 0.25 + bezier * 0.75;
}

export function getCurveModeLabel(mode: AnimationCurveMode | undefined): string {
  const m = normalizeCurveMode(mode);
  if (m === 'linear') return 'Lineal';
  if (m === 'edited') return 'Editada';
  return 'Normal';
}
