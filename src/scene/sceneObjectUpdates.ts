import {generateProjectId} from '../projects/projectService';
import {EditableMeshData, LightKind, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {
  generateLightName,
  getDefaultLightFields,
  getLightDefinition,
  isLightKind,
} from './lightCatalog';
import {
  generateBlenderObjectName,
  getDefaultSpawnPosition,
  getDefaultSpawnRotation,
  getDefaultSpawnScale,
} from './primitiveCatalog';
import {ObjectTransformPayload} from './transformController';
import {
  clampNumber,
  DEFAULT_OBJECT_COLOR,
  MAX_LIGHT_RADIUS,
  MAX_SPOT_ANGLE,
  MAX_SUN_ANGLE,
  MIN_LIGHT_RADIUS,
  MIN_SPOT_ANGLE,
  MIN_SUN_ANGLE,
  normalizeHexColor,
} from './transformMath';

export type LightPropsPatch = Partial<
  Pick<
    SceneObjectRecord,
    | 'intensity'
    | 'castShadow'
    | 'lightRadius'
    | 'sunAngle'
    | 'distance'
    | 'decay'
    | 'spotAngle'
    | 'penumbra'
    | 'colorTemperatureK'
  >
>;

export type MaterialSurfacePatch = Partial<
  Pick<SceneObjectRecord, 'roughness' | 'opacity' | 'emissiveIntensity' | 'emissiveColor'>
>;

export function buildNewPrimitiveRecord(
  kind: PrimitiveKind,
  existingObjects: SceneObjectRecord[]
): SceneObjectRecord {
  return {
    id: generateProjectId(),
    name: generateBlenderObjectName(kind, existingObjects),
    kind,
    position: getDefaultSpawnPosition(kind),
    rotation: getDefaultSpawnRotation(),
    scale: getDefaultSpawnScale(),
    color: DEFAULT_OBJECT_COLOR,
    visible: true,
    createdAt: Date.now(),
  };
}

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

export function applyTransformPayload(
  objects: SceneObjectRecord[],
  payload: ObjectTransformPayload
): SceneObjectRecord[] {
  return objects.map((item) => {
    if (item.id !== payload.id) return item;
    if (isLightKind(item.kind)) {
      const def = getLightDefinition(item.kind);
      const nextScale: [number, number, number] = def.supportsRadiusScale
        ? [
            clampNumber(payload.scale[0], MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2),
            clampNumber(payload.scale[0], MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2),
            clampNumber(payload.scale[0], MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2),
          ]
        : [1, 1, 1];
      return {
        ...item,
        position: [...payload.position] as [number, number, number],
        rotation: [...payload.rotation] as [number, number, number],
        scale: nextScale,
        lightRadius: def.supportsRadiusScale ? nextScale[0] : item.lightRadius,
      };
    }
    return {
      ...item,
      position: [...payload.position] as [number, number, number],
      rotation: [...payload.rotation] as [number, number, number],
      scale: [...payload.scale] as [number, number, number],
    };
  });
}

export function applySubTransformMeshUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  meshData: EditableMeshData
): SceneObjectRecord[] {
  const cloned = cloneEditableMeshData(meshData);
  return objects.map((item) =>
    item.id === objectId ? {...item, meshData: cloned} : item
  );
}

export function buildTransformPayloadForGroup(
  target: SceneObjectRecord,
  mode: 'move' | 'rotate' | 'scale',
  values: [number, number, number]
): ObjectTransformPayload {
  return {
    id: target.id,
    mode,
    position:
      mode === 'move'
        ? ([...values] as [number, number, number])
        : ([...target.position] as [number, number, number]),
    rotation:
      mode === 'rotate'
        ? ([...values] as [number, number, number])
        : ([...(target.rotation ?? [0, 0, 0])] as [number, number, number]),
    scale:
      mode === 'scale'
        ? ([...values] as [number, number, number])
        : ([...(target.scale ?? [1, 1, 1])] as [number, number, number]),
  };
}

export function applyColorToObjects(
  objects: SceneObjectRecord[],
  objectId: string,
  colorHex: string
): SceneObjectRecord[] {
  const normalized = normalizeHexColor(colorHex);
  return objects.map((item) =>
    item.id === objectId ? {...item, color: normalized} : item
  );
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

export function sanitizeSurfacePropsPatch(patch: MaterialSurfacePatch): MaterialSurfacePatch {
  const next: MaterialSurfacePatch = {};
  if ('roughness' in patch) {
    next.roughness =
      typeof patch.roughness === 'number'
        ? clampNumber(patch.roughness, 0, 1, 2)
        : undefined;
  }
  if ('opacity' in patch) {
    next.opacity =
      typeof patch.opacity === 'number'
        ? clampNumber(patch.opacity, 0.05, 1, 2)
        : undefined;
  }
  if ('emissiveIntensity' in patch) {
    next.emissiveIntensity =
      typeof patch.emissiveIntensity === 'number'
        ? clampNumber(patch.emissiveIntensity, 0, 3, 2)
        : undefined;
  }
  if ('emissiveColor' in patch) {
    next.emissiveColor =
      typeof patch.emissiveColor === 'string' && patch.emissiveColor
        ? normalizeHexColor(patch.emissiveColor)
        : undefined;
  }
  return next;
}

export function applyMaterialSurfaceUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  patch: MaterialSurfacePatch
): SceneObjectRecord[] {
  const clean = sanitizeSurfacePropsPatch(patch);
  return objects.map((item) => (item.id === objectId ? {...item, ...clean} : item));
}

export function mergeLiveObjectState(
  objects: SceneObjectRecord[],
  selectedObjectId: string | null,
  liveTransform: ObjectTransformPayload | null,
  liveColor: {id: string; color: string} | null,
  liveLightProps: {id: string; patch: LightPropsPatch} | null = null,
  liveSurfaceProps: {id: string; patch: MaterialSurfacePatch} | null = null
): SceneObjectRecord | null {
  if (!selectedObjectId) return null;
  const base = objects.find((item) => item.id === selectedObjectId) ?? null;
  if (!base) return null;
  let merged = base;
  if (liveTransform && liveTransform.id === base.id) {
    merged = {
      ...merged,
      position: liveTransform.position,
      rotation: liveTransform.rotation,
      scale: liveTransform.scale,
      lightRadius: isLightKind(base.kind) ? liveTransform.scale[0] : merged.lightRadius,
    };
  }
  if (liveColor && liveColor.id === base.id) {
    merged = {...merged, color: liveColor.color};
  }
  if (liveLightProps && liveLightProps.id === base.id) {
    merged = {...merged, ...liveLightProps.patch};
  }
  if (liveSurfaceProps && liveSurfaceProps.id === base.id) {
    merged = {...merged, ...liveSurfaceProps.patch};
  }
  return merged;
}
