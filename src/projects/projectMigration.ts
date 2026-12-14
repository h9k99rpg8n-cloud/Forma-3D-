import {isDelkaFilterId} from '../scene/delkaCatalog';
import {sanitizeEditableMeshData} from '../scene/editableMeshData';
import {isMaterialPresetId} from '../scene/materialPresets';
import {isMirrorEligibleKind, normalizeMirrorPlane} from '../scene/mirrorCatalog';
import {sanitizeObjectSegments} from '../scene/primitiveSegments';
import {sanitizeSkySettings} from '../scene/skyDefaults';
import {
  MAX_TEXT_DEPTH,
  MAX_TEXT_SIZE,
  MIN_TEXT_DEPTH,
  MIN_TEXT_SIZE,
  normalizeTextAngleDeg,
  sanitizeTextContent,
} from '../scene/textCatalog';
import {
  APP_VERSION,
  ProjectRecord,
  SceneObjectKind,
  SceneObjectRecord,
  TemplateKind,
} from '../types/forma';
import {generateProjectId, measureProjectBytes} from './projectService';

const VALID_TEMPLATES: TemplateKind[] = ['empty', 'character', 'scene'];
const VALID_KINDS: SceneObjectKind[] = [
  'cube',
  'uv_sphere',
  'cylinder',
  'capsule',
  'cone',
  'torus',
  'plane',
  'light_directional',
  'light_point',
  'light_spot',
  'delka_2d',
  'delka_3d',
  'text_3d',
];

function parseTuple(
  val: unknown,
  fallback: [number, number, number],
  minMagnitude = 0
): [number, number, number] {
  if (!Array.isArray(val) || val.length !== 3) return [...fallback];
  const fix = (raw: unknown, fb: number): number => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fb;
    if (minMagnitude > 0 && Math.abs(n) < minMagnitude) {
      return n < 0 ? -minMagnitude : minMagnitude;
    }
    return n;
  };
  return [fix(val[0], fallback[0]), fix(val[1], fallback[1]), fix(val[2], fallback[2])];
}

function numOrUndef(val: unknown, min: number, max: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  return Math.min(max, Math.max(min, val));
}

function hexOrUndef(val: unknown): string | undefined {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)
    ? val.toUpperCase()
    : undefined;
}

export function sanitizeSceneObjectRecord(
  item: unknown,
  nextId: string
): SceneObjectRecord | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Partial<SceneObjectRecord>;
  if (typeof raw.name !== 'string' || !VALID_KINDS.includes(raw.kind as SceneObjectKind)) {
    return null;
  }

  return {
    id: nextId,
    name: raw.name.trim() || 'Objeto',
    kind: raw.kind as SceneObjectKind,
    folderId:
      typeof raw.folderId === 'string' && raw.folderId ? raw.folderId : null,
    groupId:
      typeof raw.groupId === 'string' && raw.groupId ? raw.groupId : null,
    position: parseTuple(raw.position, [0, 0, 0]),
    rotation: parseTuple(raw.rotation, [0, 0, 0]),
    scale: parseTuple(raw.scale, [1, 1, 1], 0.01),
    color: hexOrUndef(raw.color),
    materialPreset: isMaterialPresetId(raw.materialPreset) ? raw.materialPreset : undefined,
    roughness: numOrUndef(raw.roughness, 0, 1),
    opacity: numOrUndef(raw.opacity, 0.05, 1),
    emissiveIntensity: numOrUndef(raw.emissiveIntensity, 0, 3),
    emissiveColor: hexOrUndef(raw.emissiveColor),
    textureAssetId:
      typeof raw.textureAssetId === 'string' && raw.textureAssetId ? raw.textureAssetId : undefined,
    textureFileName:
      typeof raw.textureFileName === 'string' && raw.textureFileName ? raw.textureFileName : undefined,
    textureTooHeavy: typeof raw.textureTooHeavy === 'boolean' ? raw.textureTooHeavy : undefined,
    delkaAssetId:
      typeof raw.delkaAssetId === 'string' && raw.delkaAssetId ? raw.delkaAssetId : undefined,
    delkaFileName:
      typeof raw.delkaFileName === 'string' && raw.delkaFileName ? raw.delkaFileName : undefined,
    delkaAspect: numOrUndef(raw.delkaAspect, 0.2, 5),
    delkaPlaying: typeof raw.delkaPlaying === 'boolean' ? raw.delkaPlaying : undefined,
    delkaMuted: typeof raw.delkaMuted === 'boolean' ? raw.delkaMuted : undefined,
    delkaFilter: isDelkaFilterId(raw.delkaFilter) ? raw.delkaFilter : undefined,
    textContent: raw.kind === 'text_3d' ? sanitizeTextContent(raw.textContent) : undefined,
    textSize: raw.kind === 'text_3d' ? numOrUndef(raw.textSize, MIN_TEXT_SIZE, MAX_TEXT_SIZE) : undefined,
    textDepth: raw.kind === 'text_3d' ? numOrUndef(raw.textDepth, MIN_TEXT_DEPTH, MAX_TEXT_DEPTH) : undefined,
    textAngleDeg:
      raw.kind === 'text_3d' && typeof raw.textAngleDeg === 'number'
        ? normalizeTextAngleDeg(raw.textAngleDeg)
        : undefined,
    visible: typeof raw.visible === 'boolean' ? raw.visible : true,
    locked: typeof raw.locked === 'boolean' ? raw.locked : false,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    segments: sanitizeObjectSegments(raw.segments, raw.kind as SceneObjectKind),
    meshData: sanitizeEditableMeshData(raw.meshData),
    mirrorEnabled:
      isMirrorEligibleKind(raw.kind as SceneObjectKind) && raw.mirrorEnabled === true
        ? Boolean(normalizeMirrorPlane(raw.mirrorPlane))
        : undefined,
    mirrorPlane:
      isMirrorEligibleKind(raw.kind as SceneObjectKind)
        ? normalizeMirrorPlane(raw.mirrorPlane)
        : undefined,
    intensity: numOrUndef(raw.intensity, 0, 200),
    castShadow: typeof raw.castShadow === 'boolean' ? raw.castShadow : undefined,
    lightRadius: numOrUndef(raw.lightRadius, 0.1, 6),
    sunAngle: numOrUndef(raw.sunAngle, 0.5, 45),
    distance: numOrUndef(raw.distance, 0, 100),
    decay: numOrUndef(raw.decay, 0, 4),
    spotAngle: numOrUndef(raw.spotAngle, 5, 85),
    penumbra: numOrUndef(raw.penumbra, 0, 1),
    colorTemperatureK: numOrUndef(raw.colorTemperatureK, 1800, 10000),
  };
}

export function sanitizeProjectRecord(
  rawInput: unknown,
  opts?: {regenerateIds?: boolean}
): ProjectRecord | null {
  if (!rawInput || typeof rawInput !== 'object') return null;
  const raw = rawInput as Partial<ProjectRecord>;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;

  const regenerateIds = opts?.regenerateIds === true;
  const template: TemplateKind = VALID_TEMPLATES.includes(raw.template as TemplateKind)
    ? (raw.template as TemplateKind)
    : 'empty';

  const idMap = new Map<string, string>();
  const folderIdMap = new Map<string, string>();
  const groupIdMap = new Map<string, string>();

  const foldersRaw: unknown[] = Array.isArray(raw.folders) ? raw.folders : [];
  const rawFoldersParsed = foldersRaw
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f) => {
      const oldId = typeof f.id === 'string' && f.id ? f.id : generateProjectId();
      const nextId = regenerateIds ? generateProjectId() : oldId;
      folderIdMap.set(oldId, nextId);
      return {raw: f, nextId};
    });
  const validFolderIds = new Set(rawFoldersParsed.map((x) => x.nextId));
  const folders = rawFoldersParsed.map(({raw: f, nextId}) => {
    const rawParent = typeof f.parentFolderId === 'string' ? (folderIdMap.get(f.parentFolderId) ?? f.parentFolderId) : null;
    return {
      id: nextId,
      name: typeof f.name === 'string' && f.name.trim() ? f.name.trim() : 'Carpeta',
      parentFolderId: rawParent && validFolderIds.has(rawParent) && rawParent !== nextId ? rawParent : null,
      visible: typeof f.visible === 'boolean' ? f.visible : true,
      locked: typeof f.locked === 'boolean' ? f.locked : false,
      collapsed: typeof f.collapsed === 'boolean' ? f.collapsed : false,
      createdAt: typeof f.createdAt === 'number' && Number.isFinite(f.createdAt) ? f.createdAt : Date.now(),
    };
  });

  const groupsRaw: unknown[] = Array.isArray(raw.groups) ? raw.groups : [];
  const groups = groupsRaw
    .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
    .map((g) => {
      const oldId = typeof g.id === 'string' && g.id ? g.id : generateProjectId();
      const nextId = regenerateIds ? generateProjectId() : oldId;
      groupIdMap.set(oldId, nextId);
      const rawFolder = typeof g.folderId === 'string' ? (folderIdMap.get(g.folderId) ?? g.folderId) : null;
      return {
        id: nextId,
        name: typeof g.name === 'string' && g.name.trim() ? g.name.trim() : 'Grupo',
        folderId: rawFolder && validFolderIds.has(rawFolder) ? rawFolder : null,
        position: parseTuple(g.position, [0, 0, 0]),
        rotation: parseTuple(g.rotation, [0, 0, 0]),
        scale: parseTuple(g.scale, [1, 1, 1], 0.01),
        visible: typeof g.visible === 'boolean' ? g.visible : true,
        locked: typeof g.locked === 'boolean' ? g.locked : false,
        collapsed: typeof g.collapsed === 'boolean' ? g.collapsed : false,
        createdAt: typeof g.createdAt === 'number' && Number.isFinite(g.createdAt) ? g.createdAt : Date.now(),
      };
    });
  const validGroupIds = new Set(groups.map((g) => g.id));

  const objects: SceneObjectRecord[] = [];
  if (Array.isArray(raw.objects)) {
    for (const item of raw.objects) {
      const oldId =
        item && typeof item === 'object' && typeof (item as {id?: unknown}).id === 'string'
          ? (item as {id: string}).id
          : '';
      const nextId = regenerateIds || !oldId ? generateProjectId() : oldId;
      if (oldId) idMap.set(oldId, nextId);
      const clean = sanitizeSceneObjectRecord(item, nextId);
      if (clean) {
        const mappedFolder = clean.folderId ? (folderIdMap.get(clean.folderId) ?? clean.folderId) : null;
        const mappedGroup = clean.groupId ? (groupIdMap.get(clean.groupId) ?? clean.groupId) : null;
        clean.groupId = mappedGroup && validGroupIds.has(mappedGroup) ? mappedGroup : null;
        clean.folderId = clean.groupId ? null : mappedFolder && validFolderIds.has(mappedFolder) ? mappedFolder : null;
        objects.push(clean);
      }
    }
  }

  const sceneSummary =
    objects.length > 0
      ? objects.map((o) => o.name)
      : Array.isArray(raw.sceneSummary)
        ? raw.sceneSummary.filter((s): s is string => typeof s === 'string')
        : [];

  const objectCount =
    objects.length > 0
      ? objects.length
      : typeof raw.objectCount === 'number' && Number.isFinite(raw.objectCount) && raw.objectCount >= 0
        ? Math.floor(raw.objectCount)
        : sceneSummary.length;

  const remappedSelected =
    typeof raw.selectedObjectId === 'string' && raw.selectedObjectId
      ? regenerateIds
        ? (idMap.get(raw.selectedObjectId) ?? groupIdMap.get(raw.selectedObjectId) ?? null)
        : objects.some((o) => o.id === raw.selectedObjectId && o.visible !== false) ||
            groups.some((g) => g.id === raw.selectedObjectId && g.visible !== false)
          ? raw.selectedObjectId
          : null
      : null;

  const now = Date.now();
  const projectId =
    !regenerateIds && typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : generateProjectId();
  const thumbnailDataUrl =
    typeof raw.thumbnailDataUrl === 'string' && raw.thumbnailDataUrl.startsWith('data:image/')
      ? raw.thumbnailDataUrl
      : undefined;

  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    id: projectId,
    name: raw.name.trim(),
    template,
    objectCount,
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim() : APP_VERSION,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: regenerateIds
      ? now
      : typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : now,
    sceneSummary,
    selectedObjectId: remappedSelected,
    objects,
    folders,
    groups,
    sky: sanitizeSkySettings(raw.sky),
    thumbnailDataUrl,
  };

  const sizeBytes =
    typeof raw.sizeBytes === 'number' && Number.isFinite(raw.sizeBytes) && raw.sizeBytes > 0 && !regenerateIds
      ? raw.sizeBytes
      : measureProjectBytes(base);

  return {...base, sizeBytes};
}
