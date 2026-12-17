import {EditableMeshData, MirrorAxis, ObjectMirrorPlane, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {
  cloneMirrorPlane,
  computeDefaultMirrorPivot,
  MIRROR_AXES_ORDER,
  normalizeMirrorAxes,
  normalizeMirrorPivot,
  resolveActiveMirrorPlanes,
} from './mirrorCatalog';
import {
  buildMirroredEditableMesh,
  buildMultiPlaneMirroredMesh,
  detectRicherPlaneSide,
} from './mirrorGeometry';

export function buildMirrorAxisToggleResult(
  objects: SceneObjectRecord[],
  obj: SceneObjectRecord,
  axis: MirrorAxis
): {
  nextObjects: SceneObjectRecord[];
  nextAxes: MirrorAxis[];
  turnAllOff: boolean;
  wasMirrorOn: boolean;
} {
  const wasMirrorOn = Boolean(obj.mirrorEnabled);
  const currentAxes = wasMirrorOn ? (normalizeMirrorAxes(obj.mirrorAxes) ?? []) : [];

  if (currentAxes.includes(axis)) {
    const nextAxes = currentAxes.filter((ax) => ax !== axis);
    const turnAllOff = nextAxes.length === 0;
    const nextObjects = objects.map((item) =>
      item.id === obj.id
        ? {
            ...item,
            mirrorEnabled: !turnAllOff,
            mirrorAxes: turnAllOff ? undefined : nextAxes,
            mirrorPivot: turnAllOff ? undefined : item.mirrorPivot,
            mirrorPlane: undefined,
          }
        : item
    );
    return {nextObjects, nextAxes, turnAllOff, wasMirrorOn};
  }

  const sourceMesh: EditableMeshData = obj.meshData
    ? cloneEditableMeshData(obj.meshData)
    : createDefaultEditableMesh(obj.kind as PrimitiveKind, obj.segments);
  const pivot =
    (wasMirrorOn ? normalizeMirrorPivot(obj.mirrorPivot) : undefined) ??
    computeDefaultMirrorPivot(sourceMesh);
  const nextAxes = MIRROR_AXES_ORDER.filter(
    (ax) => ax === axis || currentAxes.includes(ax)
  );
  const activePlanes = resolveActiveMirrorPlanes({
    mirrorEnabled: true,
    mirrorAxes: nextAxes,
    mirrorPivot: pivot,
  });
  const mirroredMesh = buildMultiPlaneMirroredMesh(sourceMesh, activePlanes);

  const nextObjects = objects.map((item) =>
    item.id === obj.id
      ? {
          ...item,
          meshData: mirroredMesh,
          mirrorEnabled: true,
          mirrorAxes: nextAxes,
          mirrorPivot: pivot,
          mirrorPlane: undefined,
        }
      : item
  );
  return {nextObjects, nextAxes, turnAllOff: false, wasMirrorOn};
}

export function buildFreeMirrorAcceptResult(
  objects: SceneObjectRecord[],
  obj: SceneObjectRecord,
  plane: ObjectMirrorPlane
): SceneObjectRecord[] {
  const sourceMesh: EditableMeshData = obj.meshData
    ? cloneEditableMeshData(obj.meshData)
    : createDefaultEditableMesh(obj.kind as PrimitiveKind, obj.segments);
  const preferredSide = detectRicherPlaneSide(sourceMesh, plane);
  const mirroredMesh = buildMirroredEditableMesh(sourceMesh, plane, preferredSide);
  const savedPlane = cloneMirrorPlane(plane);

  return objects.map((item) =>
    item.id === obj.id
      ? {
          ...item,
          meshData: mirroredMesh,
          mirrorEnabled: true,
          mirrorAxes: undefined,
          mirrorPivot: undefined,
          mirrorPlane: savedPlane,
        }
      : item
  );
}

export function buildMirrorDisableResult(
  objects: SceneObjectRecord[],
  objectId: string
): SceneObjectRecord[] {
  return objects.map((item) =>
    item.id === objectId
      ? {
          ...item,
          mirrorEnabled: false,
          mirrorAxes: undefined,
          mirrorPivot: undefined,
          mirrorPlane: undefined,
          mirrorClipping: undefined,
        }
      : item
  );
}

export function buildMirrorClippingToggleResult(
  objects: SceneObjectRecord[],
  obj: SceneObjectRecord
): {nextObjects: SceneObjectRecord[]; clipping: boolean} {
  const nextClipping = !obj.mirrorClipping;
  const nextObjects = objects.map((item) =>
    item.id === obj.id ? {...item, mirrorClipping: nextClipping} : item
  );
  return {nextObjects, clipping: nextClipping};
}

export function buildMirrorBisectResult(
  objects: SceneObjectRecord[],
  obj: SceneObjectRecord
): SceneObjectRecord[] | null {
  const activePlanes = resolveActiveMirrorPlanes(obj);
  if (activePlanes.length === 0) return null;
  const sourceMesh: EditableMeshData = obj.meshData
    ? cloneEditableMeshData(obj.meshData)
    : createDefaultEditableMesh(obj.kind as PrimitiveKind, obj.segments);
  const bisected = buildMultiPlaneMirroredMesh(sourceMesh, activePlanes);
  return objects.map((item) =>
    item.id === obj.id ? {...item, meshData: bisected} : item
  );
}

