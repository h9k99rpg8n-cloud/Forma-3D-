import {sanitizeAnimationClips} from '../animation/animationSerialization';
import {sanitizeSkySettings} from '../scene/skyDefaults';
import {
  APP_VERSION,
  ProjectRecord,
  SceneObjectRecord,
  TemplateKind,
} from '../types/forma';
import {generateProjectId, measureProjectBytes} from './projectService';
import {parseTuple, sanitizeSceneObjectRecord} from './sceneObjectMigration';

const VALID_TEMPLATES: TemplateKind[] = ['empty', 'character', 'scene'];

export {sanitizeSceneObjectRecord};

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

  const validNodeIds = new Set<string>([
    ...objects.map((o) => o.id),
    ...groups.map((g) => g.id),
  ]);
  const nodeIdMap = new Map<string, string>([...idMap, ...groupIdMap]);
  const {animations, clipIdMap} = sanitizeAnimationClips(raw.animations, validNodeIds, {
    regenerateIds,
    idMap: nodeIdMap,
  });
  const rawActiveAnim = typeof raw.activeAnimationId === 'string' ? raw.activeAnimationId : null;
  const mappedActiveAnim = rawActiveAnim ? (clipIdMap.get(rawActiveAnim) ?? rawActiveAnim) : null;
  const activeAnimationId =
    mappedActiveAnim && animations.some((c) => c.id === mappedActiveAnim)
      ? mappedActiveAnim
      : (animations[0]?.id ?? null);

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

  const cleanDescription =
    typeof raw.description === 'string' && raw.description.trim()
      ? raw.description.trim().slice(0, 240)
      : undefined;
  const cleanAuthor =
    typeof raw.author === 'string' && raw.author.trim()
      ? raw.author.trim().slice(0, 60)
      : undefined;

  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    id: projectId,
    name: raw.name.trim(),
    description: cleanDescription,
    author: cleanAuthor,
    template,
    objectCount,
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim().slice(0, 24) : APP_VERSION,
    optimizedMode: raw.optimizedMode === true ? true : undefined,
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
    animations,
    activeAnimationId,
    sky: sanitizeSkySettings(raw.sky),
    thumbnailDataUrl,
  };

  const sizeBytes =
    typeof raw.sizeBytes === 'number' && Number.isFinite(raw.sizeBytes) && raw.sizeBytes > 0 && !regenerateIds
      ? raw.sizeBytes
      : measureProjectBytes(base);

  return {...base, sizeBytes};
}
