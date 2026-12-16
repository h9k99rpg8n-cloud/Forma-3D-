import {generateProjectId} from '../projects/projectService';
import {EditableMeshData, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {getLightDefinition, isLightKind} from './lightCatalog';
import {
  applyLightColorTempToObjects,
  applyLightPropsUpdate,
  buildNewLightRecord,
  LightPropsPatch,
  sanitizeLightPropsPatch,
} from './lightPropsUpdates';
import {
  generateBlenderObjectName,
  getDefaultSpawnPosition,
  getDefaultSpawnRotation,
  getDefaultSpawnScale,
} from './primitiveCatalog';
import {getDefaultPrimitiveSegments, isSegmentablePrimitiveKind} from './primitiveSegments';
import {isCameraKind} from './sceneCameraCatalog';
import {TextPropsPatch} from './textCatalog';
import {ObjectTransformPayload} from './transformController';
import {
  clampNumber,
  DEFAULT_OBJECT_COLOR,
  MAX_LIGHT_RADIUS,
  MIN_LIGHT_RADIUS,
  normalizeHexColor,
} from './transformMath';

export {
  applyLightColorTempToObjects,
  applyLightPropsUpdate,
  buildNewLightRecord,
  sanitizeLightPropsPatch,
};
export type {LightPropsPatch};

export type MaterialSurfacePatch = Partial<
  Pick<
    SceneObjectRecord,
    'roughness' | 'metalness' | 'clearcoat' | 'opacity' | 'emissiveIntensity' | 'emissiveColor'
  >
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
    segments: isSegmentablePrimitiveKind(kind)
      ? getDefaultPrimitiveSegments(kind)
      : undefined,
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
    if (isCameraKind(item.kind)) {
      const r = clampNumber(payload.scale[0], MIN_LIGHT_RADIUS, MAX_LIGHT_RADIUS, 2);
      return {
        ...item,
        position: [...payload.position] as [number, number, number],
        rotation: [...payload.rotation] as [number, number, number],
        scale: [r, r, r],
        cameraRadius: r,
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

export function sanitizeSurfacePropsPatch(patch: MaterialSurfacePatch): MaterialSurfacePatch {
  const next: MaterialSurfacePatch = {};
  if ('roughness' in patch) {
    next.roughness =
      typeof patch.roughness === 'number'
        ? clampNumber(patch.roughness, 0, 1, 2)
        : undefined;
  }
  if ('metalness' in patch) {
    next.metalness =
      typeof patch.metalness === 'number'
        ? clampNumber(patch.metalness, 0, 1, 2)
        : undefined;
  }
  if ('clearcoat' in patch) {
    next.clearcoat =
      typeof patch.clearcoat === 'number'
        ? clampNumber(patch.clearcoat, 0, 1, 2)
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
  liveSurfaceProps: {id: string; patch: MaterialSurfacePatch} | null = null,
  liveTextProps: {id: string; patch: TextPropsPatch} | null = null,
  liveSegments: {id: string; segments: number} | null = null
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
      cameraRadius: isCameraKind(base.kind) ? liveTransform.scale[0] : merged.cameraRadius,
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
  if (liveTextProps && liveTextProps.id === base.id) {
    merged = {...merged, ...liveTextProps.patch};
  }
  if (liveSegments && liveSegments.id === base.id) {
    merged = {...merged, segments: liveSegments.segments};
  }
  return merged;
}
