import {SceneObjectRecord, SkySettings} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {ObjectTransformPayload} from './transformController';
import {normalizeHexColor} from './transformMath';

export type HistoryActionType =
  | 'base'
  | 'add'
  | 'move'
  | 'rotate'
  | 'scale'
  | 'sub_move'
  | 'sub_rotate'
  | 'sub_scale'
  | 'sub_extrude'
  | 'sub_merge'
  | 'cut'
  | 'rename'
  | 'hide'
  | 'show'
  | 'color'
  | 'material_preset'
  | 'texture'
  | 'light_props'
  | 'sky';

export interface HistoryEntry {
  id: string;
  actionType: HistoryActionType;
  label: string;
  objects: SceneObjectRecord[];
  sky: SkySettings;
  targetId: string | null;
  timestamp: number;
}

const DEFAULT_ROTATION: [number, number, number] = [0, 0, 0];
const DEFAULT_SCALE: [number, number, number] = [1, 1, 1];
const TRANSFORM_EPSILON = 1e-4;

export function cloneSceneObjects(
  objects: SceneObjectRecord[]
): SceneObjectRecord[] {
  return objects.map((item) => ({
    ...item,
    position: [item.position[0], item.position[1], item.position[2]],
    rotation: item.rotation
      ? [item.rotation[0], item.rotation[1], item.rotation[2]]
      : [0, 0, 0],
    scale: item.scale
      ? [item.scale[0], item.scale[1], item.scale[2]]
      : [1, 1, 1],
    color: normalizeHexColor(item.color),
    visible: item.visible !== false,
    meshData: item.meshData ? cloneEditableMeshData(item.meshData) : undefined,
  }));
}

function areTuplesEqual(
  a: [number, number, number],
  b: [number, number, number]
): boolean {
  return (
    Math.abs(a[0] - b[0]) < TRANSFORM_EPSILON &&
    Math.abs(a[1] - b[1]) < TRANSFORM_EPSILON &&
    Math.abs(a[2] - b[2]) < TRANSFORM_EPSILON
  );
}

export function didObjectTransformChange(
  previous: SceneObjectRecord,
  payload: ObjectTransformPayload
): boolean {
  const prevRot = previous.rotation ?? DEFAULT_ROTATION;
  const prevScale = previous.scale ?? DEFAULT_SCALE;
  return (
    !areTuplesEqual(previous.position, payload.position) ||
    !areTuplesEqual(prevRot, payload.rotation) ||
    !areTuplesEqual(prevScale, payload.scale)
  );
}

export function buildHistoryLabel(
  actionType: Exclude<HistoryActionType, 'base'>,
  objectName: string
): string {
  switch (actionType) {
    case 'add':
      return `Agregar ${objectName}`;
    case 'move':
      return `Mover ${objectName}`;
    case 'rotate':
      return `Rotar ${objectName}`;
    case 'scale':
      return `Escalar ${objectName}`;
    case 'sub_move':
      return `Mover ${objectName}`;
    case 'sub_rotate':
      return `Rotar ${objectName}`;
    case 'sub_scale':
      return `Escalar ${objectName}`;
    case 'sub_extrude':
      return `Extruir ${objectName}`;
    case 'sub_merge':
      return `Fusionar ${objectName}`;
    case 'cut':
      return `Cortar ${objectName}`;
    case 'rename':
      return `Renombrar ${objectName}`;
    case 'hide':
      return `Ocultar ${objectName}`;
    case 'show':
      return `Mostrar ${objectName}`;
    case 'color':
      return `Cambiar color de ${objectName}`;
    case 'material_preset':
      return objectName;
    case 'texture':
      return `Textura de ${objectName}`;
    case 'light_props':
      return `Ajustar luz ${objectName}`;
    case 'sky':
      return objectName;
  }
}
