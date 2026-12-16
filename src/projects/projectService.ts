import {cloneAnimationClips, duplicateAnimationClips} from '../animation/animationSerialization';
import {cloneEditableMeshData} from '../scene/editableMeshData';
import {cloneSkySettings, createDefaultSkySettings} from '../scene/skyDefaults';
import {getTemplateById} from '../templates/templateCatalog';
import {buildTemplateSceneContent} from '../templates/templateSceneBuilders';
import {
  AnimationClipRecord,
  APP_VERSION,
  ProjectRecord,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
  TemplateKind,
} from '../types/forma';

export function generateProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `f3d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function measureProjectBytes(project: Omit<ProjectRecord, 'sizeBytes'>): number {
  const payload = JSON.stringify({...project, sizeBytes: 0});
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(payload).length;
  }
  return payload.length * 2;
}

export interface CreateProjectInput {
  name: string;
  template: TemplateKind;
  description?: string;
  author?: string;
  version?: string;
  optimizedMode?: boolean;
}

export function buildProjectFromTemplate(
  input: CreateProjectInput | string,
  templateKind: TemplateKind = 'empty'
): ProjectRecord {
  const opts: CreateProjectInput =
    typeof input === 'string' ? {name: input, template: templateKind} : input;
  const tpl = getTemplateById(opts.template);
  const now = Date.now();
  const cleanName = opts.name.trim() || `Proyecto ${tpl.name}`;
  const cleanDescription = opts.description?.trim().slice(0, 240) || undefined;
  const cleanAuthor = opts.author?.trim().slice(0, 60) || undefined;
  const cleanVersion = opts.version?.trim().slice(0, 24) || '1.0.0';
  const seeded = buildTemplateSceneContent(tpl.id);
  const defaultSky = createDefaultSkySettings();
  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    id: generateProjectId(),
    name: cleanName,
    description: cleanDescription,
    author: cleanAuthor,
    template: tpl.id,
    objectCount: seeded.objects.length,
    version: cleanVersion || APP_VERSION,
    optimizedMode: opts.optimizedMode === true ? true : undefined,
    createdAt: now,
    updatedAt: now,
    sceneSummary: seeded.objects.map((obj) => obj.name),
    selectedObjectId: null,
    objects: seeded.objects,
    folders: [],
    groups: [],
    animations: [],
    activeAnimationId: null,
    sky: seeded.sky ? {...defaultSky, ...seeded.sky} : defaultSky,
  };

  return {
    ...base,
    sizeBytes: measureProjectBytes(base),
  };
}

export function applyProjectObjectsUpdate(
  project: ProjectRecord,
  objects: SceneObjectRecord[],
  selectedObjectId?: string | null,
  sky?: SkySettings,
  thumbnailDataUrl?: string | null,
  folders?: SceneFolderRecord[],
  groups?: SceneGroupRecord[],
  animations?: AnimationClipRecord[],
  activeAnimationId?: string | null
): ProjectRecord {
  const nextFolders = folders ?? project.folders ?? [];
  const nextGroups = groups ?? project.groups ?? [];
  const nextAnimations = animations !== undefined ? cloneAnimationClips(animations) : (project.animations ?? []);
  const nextActiveAnimId =
    activeAnimationId === undefined
      ? (project.activeAnimationId ?? null)
      : activeAnimationId && nextAnimations.some((a) => a.id === activeAnimationId)
        ? activeAnimationId
        : (nextAnimations[0]?.id ?? null);
  const nextSelected =
    selectedObjectId === undefined
      ? (project.selectedObjectId ?? null)
      : selectedObjectId;
  const validSelected =
    nextSelected &&
    (objects.some((item) => item.id === nextSelected && item.visible !== false) ||
      nextGroups.some((item) => item.id === nextSelected && item.visible !== false))
      ? nextSelected
      : null;
  const nextThumb =
    thumbnailDataUrl === undefined
      ? project.thumbnailDataUrl
      : thumbnailDataUrl ?? undefined;

  const updated: Omit<ProjectRecord, 'sizeBytes'> = {
    ...project,
    objects: [...objects],
    folders: [...nextFolders],
    groups: [...nextGroups],
    animations: nextAnimations,
    activeAnimationId: nextActiveAnimId,
    objectCount: objects.length,
    sceneSummary: objects.map((obj) => obj.name),
    selectedObjectId: validSelected,
    sky: sky ? cloneSkySettings(sky) : cloneSkySettings(project.sky),
    thumbnailDataUrl: nextThumb,
    version: project.version?.trim() || APP_VERSION,
    updatedAt: Date.now(),
  };
  return {
    ...updated,
    sizeBytes: measureProjectBytes(updated),
  };
}

export function applyProjectRename(
  project: ProjectRecord,
  rawName: string
): ProjectRecord {
  const cleanName = rawName.trim();
  if (!cleanName) return project;
  const updated: Omit<ProjectRecord, 'sizeBytes'> = {
    ...project,
    name: cleanName,
    updatedAt: Date.now(),
  };
  return {
    ...updated,
    sizeBytes: measureProjectBytes(updated),
  };
}

export function touchProjectLastUsed(project: ProjectRecord): ProjectRecord {
  const updated: Omit<ProjectRecord, 'sizeBytes'> = {
    ...project,
    updatedAt: Date.now(),
  };
  return {
    ...updated,
    sizeBytes: measureProjectBytes(updated),
  };
}

export function buildDuplicateProject(project: ProjectRecord): ProjectRecord {
  const now = Date.now();
  const idMap = new Map<string, string>();
  const folderIdMap = new Map<string, string>();
  const groupIdMap = new Map<string, string>();

  for (const folder of project.folders ?? []) folderIdMap.set(folder.id, generateProjectId());
  for (const group of project.groups ?? []) groupIdMap.set(group.id, generateProjectId());

  const folders: SceneFolderRecord[] = (project.folders ?? []).map((folder) => ({
    ...folder,
    id: folderIdMap.get(folder.id) ?? generateProjectId(),
    parentFolderId: folder.parentFolderId ? (folderIdMap.get(folder.parentFolderId) ?? null) : null,
  }));

  const groups: SceneGroupRecord[] = (project.groups ?? []).map((group) => ({
    ...group,
    id: groupIdMap.get(group.id) ?? generateProjectId(),
    folderId: group.folderId ? (folderIdMap.get(group.folderId) ?? null) : null,
    position: [...group.position] as [number, number, number],
    rotation: group.rotation ? ([...group.rotation] as [number, number, number]) : [0, 0, 0],
    scale: group.scale ? ([...group.scale] as [number, number, number]) : [1, 1, 1],
  }));

  const objects = (project.objects ?? []).map((obj) => {
    const nextId = generateProjectId();
    idMap.set(obj.id, nextId);
    return {
      ...obj,
      id: nextId,
      folderId: obj.folderId ? (folderIdMap.get(obj.folderId) ?? null) : null,
      groupId: obj.groupId ? (groupIdMap.get(obj.groupId) ?? null) : null,
      position: [...obj.position] as [number, number, number],
      rotation: obj.rotation
        ? ([...obj.rotation] as [number, number, number])
        : ([0, 0, 0] as [number, number, number]),
      scale: obj.scale
        ? ([...obj.scale] as [number, number, number])
        : ([1, 1, 1] as [number, number, number]),
      color: typeof obj.color === 'string' ? obj.color : undefined,
      meshData: obj.meshData ? cloneEditableMeshData(obj.meshData) : undefined,
    };
  });
  const nodeIdMap = new Map<string, string>([...idMap, ...groupIdMap]);
  const duplicatedAnims = duplicateAnimationClips(
    project.animations,
    nodeIdMap,
    project.activeAnimationId
  );
  const remappedSelected = project.selectedObjectId
    ? (idMap.get(project.selectedObjectId) ?? groupIdMap.get(project.selectedObjectId) ?? null)
    : null;
  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    ...project,
    id: generateProjectId(),
    name: `${project.name} (copia)`,
    objects,
    folders,
    groups,
    animations: duplicatedAnims.animations,
    activeAnimationId: duplicatedAnims.activeAnimationId,
    selectedObjectId: remappedSelected,
    objectCount: objects.length > 0 ? objects.length : project.objectCount,
    sky: cloneSkySettings(project.sky),
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...base,
    sizeBytes: measureProjectBytes(base),
  };
}

export function formatProjectDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleDateString();
  }
}
