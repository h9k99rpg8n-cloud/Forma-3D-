import {generateProjectId} from '../projects/projectService';
import {LightKind, SceneObjectRecord} from '../types/forma';
import {
  generateLightName,
  getDefaultLightFields,
  getLightDefinition,
  isLightKind,
} from './lightCatalog';
import {
  clampNumber,
  MAX_LIGHT_RADIUS,
  MAX_SHADOW_RADIUS,
  MAX_SPOT_ANGLE,
  MAX_SUN_ANGLE,
  MAX_SUN_ELEVATION,
  MIN_LIGHT_RADIUS,
  MIN_SHADOW_RADIUS,
  MIN_SPOT_ANGLE,
  MIN_SUN_ANGLE,
  MIN_SUN_ELEVATION,
} from './transformMath';

export type LightPropsPatch = Partial<
  Pick<
    SceneObjectRecord,
    | 'intensity'
    | 'castShadow'
    | 'lightRadius'
    | 'sunAngle'
    | 'shadowRadius'
    | 'sunElevationDeg'
    | 'distance'
    | 'decay'
    | 'spotAngle'
    | 'penumbra'
    | 'colorTemperatureK'
  >
>;

export function buildNewLightRecord(
  kind: LightKind,
  existingObjects: SceneObjectRecord[]
): SceneObjectRecord {
  const def = getLightDefinition(kind);
  const defaults = getDefaultLightFields(kind);
  const r = defaults.lightRadius ?? 0.35;
  return {
    id: generateProjectId(),
    name: generateLightName(kind, existingObjects),
    kind,
    position: [...def.defaultPosition],
    rotation: [...def.defaultRotation],
    scale: def.supportsRadiusScale ? [r, r, r] : [1, 1, 1],
    color: def.defaultColor,
    visible: true,
    createdAt: Date.now(),
    ...defaults,
  };
}

export function applyLightColorTempToObjects(
  objects: SceneObjectRecord[],
  objectId: string,
  colorTemperatureK: number | undefined
): SceneObjectRecord[] {
  return objects.map((item) =>
    item.id === objectId ? {...item, colorTemperatureK} : item
  );
}

export function sanitizeLightPropsPatch(
  record: SceneObjectRecord,
  patch: LightPropsPatch
): LightPropsPatch {
  if (!isLightKind(record.kind)) return {};
  const def = getLightDefinition(record.kind);
  const next: LightPropsPatch = {};
  if (typeof patch.intensity === 'number') {
    next.intensity = clampNumber(patch.intensity, 0, def.maxIntensity, 2);
  }
  if (typeof patch.castShadow === 'boolean') {
    next.castShadow = patch.castShadow;
  }
  if (typeof patch.lightRadius === 'number' && def.supportsRadiusScale) {
    next.lightRadius = clampNumber(patch.lightRadius, MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2);
  }
  if (typeof patch.sunAngle === 'number' && record.kind === 'light_directional') {
    next.sunAngle = clampNumber(patch.sunAngle, MIN_SUN_ANGLE, MAX_SUN_ANGLE, 1);
  }
  if (typeof patch.shadowRadius === 'number') {
    next.shadowRadius = clampNumber(patch.shadowRadius, MIN_SHADOW_RADIUS, MAX_SHADOW_RADIUS, 1);
  }
  if (typeof patch.sunElevationDeg === 'number' && record.kind === 'light_directional') {
    next.sunElevationDeg = clampNumber(patch.sunElevationDeg, MIN_SUN_ELEVATION, MAX_SUN_ELEVATION, 1);
  }
  if (typeof patch.distance === 'number' && record.kind !== 'light_directional') {
    next.distance = clampNumber(patch.distance, 0, 60, 1);
  }
  if (typeof patch.decay === 'number' && record.kind !== 'light_directional') {
    next.decay = clampNumber(patch.decay, 0, 3, 2);
  }
  if (typeof patch.spotAngle === 'number' && record.kind === 'light_spot') {
    next.spotAngle = clampNumber(patch.spotAngle, MIN_SPOT_ANGLE, MAX_SPOT_ANGLE, 1);
  }
  if (typeof patch.penumbra === 'number' && record.kind === 'light_spot') {
    next.penumbra = clampNumber(patch.penumbra, 0, 1, 2);
  }
  if ('colorTemperatureK' in patch) {
    next.colorTemperatureK =
      typeof patch.colorTemperatureK === 'number'
        ? clampNumber(patch.colorTemperatureK, 1800, 10000, 0)
        : undefined;
  }
  return next;
}

export function applyLightPropsUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  patch: LightPropsPatch
): SceneObjectRecord[] {
  return objects.map((item) => {
    if (item.id !== objectId) return item;
    const clean = sanitizeLightPropsPatch(item, patch);
    const next: SceneObjectRecord = {...item, ...clean};
    if (typeof clean.lightRadius === 'number' && isLightKind(item.kind)) {
      next.scale = [clean.lightRadius, clean.lightRadius, clean.lightRadius];
    }
    return next;
  });
}
