import {
  MirrorLineStyle,
  MirrorLineThickness,
  ObjectMirrorPlane,
  SceneObjectKind,
  SceneObjectRecord,
} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {isTextKind} from './textCatalog';

export interface MirrorLineVisualStyle {
  color: string;
  opacity: number;
  style: MirrorLineStyle;
  thickness: MirrorLineThickness;
  showPlaneTint: boolean;
}

export const DEFAULT_MIRROR_LINE_COLOR = '#38BDF8';
export const DEFAULT_MIRROR_LINE_OPACITY = 0.85;
export const DEFAULT_MIRROR_LINE_STYLE: MirrorLineStyle = 'solid';
export const DEFAULT_MIRROR_LINE_THICKNESS: MirrorLineThickness = 'medium';
export const DEFAULT_MIRROR_SHOW_PLANE_TINT = true;

export const DEFAULT_MIRROR_VISUAL_STYLE: MirrorLineVisualStyle = {
  color: DEFAULT_MIRROR_LINE_COLOR,
  opacity: DEFAULT_MIRROR_LINE_OPACITY,
  style: DEFAULT_MIRROR_LINE_STYLE,
  thickness: DEFAULT_MIRROR_LINE_THICKNESS,
  showPlaneTint: DEFAULT_MIRROR_SHOW_PLANE_TINT,
};

export function isMirrorEligibleKind(kind: SceneObjectKind): boolean {
  return !isLightKind(kind) && !isDelkaKind(kind) && !isTextKind(kind);
}

export function isMirrorEligibleObject(obj: SceneObjectRecord | null | undefined): boolean {
  return Boolean(obj && isMirrorEligibleKind(obj.kind));
}

export function normalizeMirrorPlane(
  raw: Partial<ObjectMirrorPlane> | null | undefined
): ObjectMirrorPlane | undefined {
  if (!raw || !Array.isArray(raw.point) || !Array.isArray(raw.normal)) return undefined;
  if (raw.point.length !== 3 || raw.normal.length !== 3) return undefined;
  const px = Number(raw.point[0]);
  const py = Number(raw.point[1]);
  const pz = Number(raw.point[2]);
  const nx = Number(raw.normal[0]);
  const ny = Number(raw.normal[1]);
  const nz = Number(raw.normal[2]);
  if (![px, py, pz, nx, ny, nz].every(Number.isFinite)) return undefined;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) {
    return {point: [px, py, pz], normal: [1, 0, 0]};
  }
  return {
    point: [px, py, pz],
    normal: [nx / len, ny / len, nz / len],
  };
}

export function cloneMirrorPlane(
  plane: ObjectMirrorPlane | undefined
): ObjectMirrorPlane | undefined {
  if (!plane) return undefined;
  return {
    point: [plane.point[0], plane.point[1], plane.point[2]],
    normal: [plane.normal[0], plane.normal[1], plane.normal[2]],
  };
}

export function sanitizeMirrorVisualStyle(
  raw: Partial<MirrorLineVisualStyle> | null | undefined
): MirrorLineVisualStyle {
  const color =
    typeof raw?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color.toUpperCase()
      : DEFAULT_MIRROR_LINE_COLOR;
  const rawOpacity = Number(raw?.opacity);
  const opacity =
    Number.isFinite(rawOpacity) && rawOpacity >= 0.2 && rawOpacity <= 1
      ? Math.round(rawOpacity * 100) / 100
      : DEFAULT_MIRROR_LINE_OPACITY;
  const style: MirrorLineStyle = raw?.style === 'dashed' ? 'dashed' : 'solid';
  const thickness: MirrorLineThickness =
    raw?.thickness === 'thin' || raw?.thickness === 'thick' ? raw.thickness : 'medium';
  const showPlaneTint =
    typeof raw?.showPlaneTint === 'boolean'
      ? raw.showPlaneTint
      : DEFAULT_MIRROR_SHOW_PLANE_TINT;
  return {color, opacity, style, thickness, showPlaneTint};
}
