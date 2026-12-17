import {cloneObjectBones} from '../bones/boneTypes';
import {
  AnimationClipRecord,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
} from '../types/forma';
import {cloneEditableMeshData} from './editableMeshData';
import {cloneMirrorPlane, normalizeMirrorAxes, normalizeMirrorPivot} from './mirrorCatalog';
import {ObjectTransformPayload} from './transformController';
import {normalizeHexColor} from './transformMath';

export type HistoryActionType =
  | 'base'
  | 'add'
  | 'import'
  | 'move'
  | 'rotate'
  | 'scale'
  | 'sub_move'
  | 'sub_rotate'
  | 'sub_scale'
  | 'sub_extrude'
  | 'sub_inset'
  | 'sub_bridge'
  | 'sub_fill'
  | 'sub_connect'
  | 'sub_slide'
  | 'sub_loopcut'
  | 'sub_crease'
  | 'sub_merge'
  | 'sub_bevel'
  | 'subdivide'
  | 'segments'
  | 'cut'
  | 'join'
  | 'unify'
  | 'create_model'
  | 'separate'
  | 'mirror_on'
  | 'mirror_line'
  | 'mirror_bisect'
  | 'mirror_off'
  | 'rename'
  | 'hide'
  | 'show'
  | 'lock'
  | 'unlock'
  | 'delete'
  | 'duplicate'
  | 'folder_create'
  | 'folder_rename'
  | 'folder_move'
  | 'folder_delete'
  | 'group_create'
  | 'group_ungroup'
  | 'color'
  | 'material_preset'
  | 'material_props'
  | 'texture'
  | 'delka_filter'
  | 'light_props'
  | 'text_props'
  | 'sky'
  | 'anim_clip'
  | 'anim_keyframe'
  | 'anim_move_kf'
  | 'anim_delete_kf'
  | 'bone_add'
  | 'bone_transform'
  | 'bone_edit'
  | 'bone_delete';

export interface HistoryEntry {
  id: string;
  actionType: HistoryActionType;
  label: string;
  objects: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  animations: AnimationClipRecord[];
  activeAnimationId: string | null;
  sky: SkySettings;
  targetId: string | null;
  timestamp: number;
}

const DEFAULT_ROTATION: [number, number, number] = [0, 0, 0];
const DEFAULT_SCALE: [number, number, number] = [1, 1, 1];
const TRANSFORM_EPSILON = 1e-4;

export function cloneSceneObjects(objects: SceneObjectRecord[]): SceneObjectRecord[] {
  return objects.map((item) => ({
    ...item,
    folderId: item.folderId ?? null,
    groupId: item.groupId ?? null,
    position: [item.position[0], item.position[1], item.position[2]],
    rotation: item.rotation ? [item.rotation[0], item.rotation[1], item.rotation[2]] : [0, 0, 0],
    scale: item.scale ? [item.scale[0], item.scale[1], item.scale[2]] : [1, 1, 1],
    color: item.color ? normalizeHexColor(item.color) : undefined,
    visible: item.visible !== false,
    locked: Boolean(item.locked),
    meshData: item.meshData ? cloneEditableMeshData(item.meshData) : undefined,
    mirrorEnabled: item.mirrorEnabled ? true : undefined,
    mirrorAxes: item.mirrorEnabled ? normalizeMirrorAxes(item.mirrorAxes) : undefined,
    mirrorPivot: item.mirrorEnabled ? normalizeMirrorPivot(item.mirrorPivot) : undefined,
    mirrorPlane: cloneMirrorPlane(item.mirrorPlane),
    mirrorClipping: item.mirrorEnabled ? item.mirrorClipping !== false : undefined,
    bones: cloneObjectBones(item.bones),
  }));
}

export function cloneSceneFolders(folders: SceneFolderRecord[]): SceneFolderRecord[] {
  return folders.map((folder) => ({
    ...folder,
    parentFolderId: folder.parentFolderId ?? null,
    visible: folder.visible !== false,
    locked: Boolean(folder.locked),
    collapsed: Boolean(folder.collapsed),
  }));
}

export function cloneSceneGroups(groups: SceneGroupRecord[]): SceneGroupRecord[] {
  return groups.map((group) => ({
    ...group,
    folderId: group.folderId ?? null,
    position: [group.position[0], group.position[1], group.position[2]],
    rotation: group.rotation ? [group.rotation[0], group.rotation[1], group.rotation[2]] : [0, 0, 0],
    scale: group.scale ? [group.scale[0], group.scale[1], group.scale[2]] : [1, 1, 1],
    visible: group.visible !== false,
    locked: Boolean(group.locked),
    collapsed: Boolean(group.collapsed),
  }));
}

function areTuplesEqual(a: [number, number, number], b: [number, number, number]): boolean {
  return (
    Math.abs(a[0] - b[0]) < TRANSFORM_EPSILON &&
    Math.abs(a[1] - b[1]) < TRANSFORM_EPSILON &&
    Math.abs(a[2] - b[2]) < TRANSFORM_EPSILON
  );
}

export function didObjectTransformChange(
  previous: {position: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number]},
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
    case 'add': return `Agregar ${objectName}`;
    case 'import': return `Importar ${objectName}`;
    case 'move':
    case 'sub_move': return `Mover ${objectName}`;
    case 'rotate':
    case 'sub_rotate': return `Rotar ${objectName}`;
    case 'scale':
    case 'sub_scale': return `Escalar ${objectName}`;
    case 'sub_extrude': return `Extruir ${objectName}`;
    case 'sub_inset': return `Insertar cara en ${objectName}`;
    case 'sub_bridge': return `Puente en ${objectName}`;
    case 'sub_fill': return `Rellenar huecos en ${objectName}`;
    case 'sub_connect': return `Conectar vértices en ${objectName}`;
    case 'sub_slide': return `Deslizar en ${objectName}`;
    case 'sub_loopcut': return `Corte en bucle en ${objectName}`;
    case 'sub_crease': return `Pliegue de arista en ${objectName}`;
    case 'sub_merge': return `Fusionar ${objectName}`;
    case 'sub_bevel': return `Biselar ${objectName}`;
    case 'subdivide': return `Subdividir ${objectName}`;
    case 'segments': return `Segmentos de ${objectName}`;
    case 'cut': return `Cortar ${objectName}`;
    case 'join': return `Unir ${objectName}`;
    case 'unify': return `Unificar ${objectName}`;
    case 'create_model': return `Crear modelo ${objectName}`;
    case 'separate': return `Separar ${objectName}`;
    case 'mirror_on': return `Activar espejo en ${objectName}`;
    case 'mirror_line': return `Mover línea de espejo en ${objectName}`;
    case 'mirror_bisect': return `Bisección de espejo en ${objectName}`;
    case 'mirror_off': return `Desactivar espejo en ${objectName}`;
    case 'rename': return `Renombrar ${objectName}`;
    case 'hide': return `Ocultar ${objectName}`;
    case 'show': return `Mostrar ${objectName}`;
    case 'lock': return `Bloquear ${objectName}`;
    case 'unlock': return `Desbloquear ${objectName}`;
    case 'delete': return `Eliminar ${objectName}`;
    case 'duplicate': return `Duplicar ${objectName}`;
    case 'folder_create': return `Crear carpeta ${objectName}`;
    case 'folder_rename': return `Renombrar carpeta ${objectName}`;
    case 'folder_move': return `Mover ${objectName}`;
    case 'folder_delete': return `Eliminar carpeta ${objectName}`;
    case 'group_create': return `Crear grupo ${objectName}`;
    case 'group_ungroup': return `Desagrupar ${objectName}`;
    case 'color': return `Cambiar color de ${objectName}`;
    case 'material_preset':
    case 'sky': return objectName;
    case 'material_props': return `Acabado de ${objectName}`;
    case 'texture': return `Textura de ${objectName}`;
    case 'delka_filter': return objectName;
    case 'light_props': return `Ajustar luz ${objectName}`;
    case 'text_props': return objectName;
    case 'anim_clip': return objectName;
    case 'anim_keyframe': return `Keyframe en ${objectName}`;
    case 'anim_move_kf': return `Mover keyframe de ${objectName}`;
    case 'anim_delete_kf': return `Eliminar keyframe de ${objectName}`;
    case 'bone_add': return `Agregar hueso en ${objectName}`;
    case 'bone_transform': return `Mover/rotar hueso en ${objectName}`;
    case 'bone_edit': return `Ajustar huesos en ${objectName}`;
    case 'bone_delete': return `Eliminar hueso en ${objectName}`;
  }
}
