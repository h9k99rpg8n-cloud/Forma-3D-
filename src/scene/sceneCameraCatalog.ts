import {generateProjectId} from '../projects/projectService';
import {CameraKind, DelkaFilterId, PrimitiveKind, SceneObjectKind, SceneObjectRecord} from '../types/forma';
import {normalizeDelkaFilterId} from './delkaCatalog';
import {isDelkaKind} from './delkaCatalog';
import {generateUniqueBlenderName} from './hierarchyMath';
import {isLightKind} from './lightCatalog';
import {isTextKind} from './textCatalog';
import {clampNumber, MAX_LIGHT_RADIUS, MIN_LIGHT_RADIUS} from './transformMath';

export const CAMERA_KIND: CameraKind = 'camera_scene';
export const DEFAULT_CAMERA_RADIUS = 0.5;
export const DEFAULT_CAMERA_FOV = 50;

export function isCameraKind(kind: SceneObjectKind | undefined | null): kind is CameraKind {
  return kind === CAMERA_KIND;
}

export function isRadiusScalableKind(kind: SceneObjectKind | undefined | null): boolean {
  return Boolean(kind && (isLightKind(kind) || isCameraKind(kind)));
}

export function isNonMeshSceneKind(kind: SceneObjectKind | undefined | null): boolean {
  return Boolean(kind && (isLightKind(kind) || isDelkaKind(kind) || isTextKind(kind) || isCameraKind(kind)));
}

export function isEditablePrimitiveKind(kind: SceneObjectKind | undefined | null): kind is PrimitiveKind {
  return Boolean(kind && !isNonMeshSceneKind(kind));
}

export function resolveCameraRadius(record: Pick<SceneObjectRecord, 'cameraRadius' | 'scale'>): number {
  return clampNumber(
    record.cameraRadius ?? record.scale?.[0] ?? DEFAULT_CAMERA_RADIUS,
    MIN_LIGHT_RADIUS,
    MAX_LIGHT_RADIUS,
    2
  );
}

export function buildNewCameraRecord(existingObjects: SceneObjectRecord[]): SceneObjectRecord {
  const index = existingObjects.filter((o) => isCameraKind(o.kind)).length;
  const spreadX = (index % 4) * 0.65;
  const r = DEFAULT_CAMERA_RADIUS;
  return {
    id: generateProjectId(),
    name: generateUniqueBlenderName('Cámara', existingObjects.map((o) => o.name)),
    kind: CAMERA_KIND,
    position: [Number((2.4 + spreadX).toFixed(2)), 1.65, 3.6],
    rotation: [-0.28, 0.52, 0],
    scale: [r, r, r],
    cameraRadius: r,
    cameraFilter: 'none',
    visible: true,
    createdAt: Date.now(),
  };
}

export function applyCameraFilterUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  filterId: DelkaFilterId
): SceneObjectRecord[] {
  const clean = normalizeDelkaFilterId(filterId);
  return objects.map((item) =>
    item.id === objectId ? {...item, cameraFilter: clean} : item
  );
}
