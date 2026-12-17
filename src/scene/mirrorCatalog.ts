import {
  EditableMeshData,
  MirrorAxis,
  MirrorLineStyle,
  MirrorLineThickness,
  ObjectMirrorPlane,
  SceneObjectKind,
  SceneObjectRecord,
} from '../types/forma';
import {isNonMeshSceneKind} from './sceneCameraCatalog';

export interface MirrorLineVisualStyle {
  color: string;
  opacity: number;
  style: MirrorLineStyle;
  thickness: MirrorLineThickness;
  showPlaneTint: boolean;
}

export const MIRROR_AXES_ORDER: readonly MirrorAxis[] = ['x', 'y', 'z'];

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
  return !isNonMeshSceneKind(kind);
}

export function isMirrorEligibleObject(obj: SceneObjectRecord | null | undefined): boolean {
  return Boolean(obj && isMirrorEligibleKind(obj.kind));
}

export function normalizeMirrorAxes(raw: unknown): MirrorAxis[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const set = new Set<MirrorAxis>();
  for (const item of raw) {
    if (item === 'x' || item === 'y' || item === 'z') set.add(item);
  }
  const ordered = MIRROR_AXES_ORDER.filter((ax) => set.has(ax));
  return ordered.length > 0 ? ordered : undefined;
}

export function normalizeMirrorPivot(
  raw: unknown
): [number, number, number] | undefined {
  if (!Array.isArray(raw) || raw.length !== 3) return undefined;
  const x = Number(raw[0]);
  const y = Number(raw[1]);
  const z = Number(raw[2]);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return undefined;
  return [x, y, z];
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

export function mirrorAxisToNormal(axis: MirrorAxis): [number, number, number] {
  return axis === 'x' ? [1, 0, 0] : axis === 'y' ? [0, 1, 0] : [0, 0, 1];
}

export function computeDefaultMirrorPivot(mesh: EditableMeshData): [number, number, number] {
  const vCount = Math.floor(mesh.vertices.length / 3);
  if (vCount === 0) return [0, 0, 0];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < vCount; i++) {
    for (let k = 0; k < 3; k++) {
      const v = mesh.vertices[i * 3 + k] ?? 0;
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  const pivot: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    if ((min[k] < -1e-3 && max[k] > 1e-3) || Math.abs(min[k]) < 1e-3 || Math.abs(max[k]) < 1e-3) {
      pivot[k] = 0;
    } else {
      pivot[k] = Math.round(((min[k] + max[k]) * 0.5) * 1000) / 1000;
    }
  }
  return pivot;
}

export function resolveActiveMirrorPlanes(
  record: Pick<SceneObjectRecord, 'mirrorEnabled' | 'mirrorAxes' | 'mirrorPivot' | 'mirrorPlane'>
): ObjectMirrorPlane[] {
  if (!record.mirrorEnabled) return [];
  const axes = normalizeMirrorAxes(record.mirrorAxes);
  if (axes && axes.length > 0) {
    const pivot = normalizeMirrorPivot(record.mirrorPivot) ?? [0, 0, 0];
    return axes.map((axis) => ({
      point: [pivot[0], pivot[1], pivot[2]],
      normal: mirrorAxisToNormal(axis),
    }));
  }
  const plane = normalizeMirrorPlane(record.mirrorPlane);
  return plane ? [plane] : [];
}

export function syncMeshMirrorUserData(
  mesh: {userData: Record<string, unknown>},
  record: Pick<SceneObjectRecord, 'kind' | 'mirrorEnabled' | 'mirrorAxes' | 'mirrorPivot' | 'mirrorPlane' | 'mirrorClipping'>
): void {
  if (!isMirrorEligibleKind(record.kind)) {
    mesh.userData.mirrorPlane = undefined;
    mesh.userData.mirrorPlanes = undefined;
    mesh.userData.mirrorClipping = false;
    return;
  }
  const planes = resolveActiveMirrorPlanes(record);
  mesh.userData.mirrorPlane = planes[0] ? cloneMirrorPlane(planes[0]) : undefined;
  mesh.userData.mirrorPlanes = planes.length > 0 ? planes : undefined;
  mesh.userData.mirrorClipping = Boolean(record.mirrorClipping);
}

export function formatMirrorAxesSummary(
  record: Pick<SceneObjectRecord, 'mirrorEnabled' | 'mirrorAxes' | 'mirrorPlane'>
): string {
  if (!record.mirrorEnabled) return '';
  const axes = normalizeMirrorAxes(record.mirrorAxes);
  if (axes && axes.length > 0) return axes.map((a) => a.toUpperCase()).join(', ');
  return record.mirrorPlane ? 'Mitad' : '';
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
