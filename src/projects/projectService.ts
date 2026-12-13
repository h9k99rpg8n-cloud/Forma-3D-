import {cloneSkySettings, createDefaultSkySettings} from '../scene/skyDefaults';
import {getTemplateById} from '../templates/templateCatalog';
import {buildTemplateSceneContent} from '../templates/templateSceneBuilders';
import {
  APP_VERSION,
  ProjectRecord,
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

export function buildProjectFromTemplate(
  rawName: string,
  templateKind: TemplateKind
): ProjectRecord {
  const tpl = getTemplateById(templateKind);
  const now = Date.now();
  const cleanName = rawName.trim() || `Proyecto ${tpl.name}`;
  const seeded = buildTemplateSceneContent(tpl.id);
  const defaultSky = createDefaultSkySettings();
  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    id: generateProjectId(),
    name: cleanName,
    template: tpl.id,
    objectCount: seeded.objects.length,
    version: APP_VERSION,
    createdAt: now,
    updatedAt: now,
    sceneSummary: seeded.objects.map((obj) => obj.name),
    selectedObjectId: null,
    objects: seeded.objects,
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
  sky?: SkySettings
): ProjectRecord {
  const nextSelected =
    selectedObjectId === undefined
      ? (project.selectedObjectId ?? null)
      : selectedObjectId;
  const validSelected =
    nextSelected &&
    objects.some((item) => item.id === nextSelected && item.visible !== false)
      ? nextSelected
      : null;

  const updated: Omit<ProjectRecord, 'sizeBytes'> = {
    ...project,
    objects: [...objects],
    objectCount: objects.length,
    sceneSummary: objects.map((obj) => obj.name),
    selectedObjectId: validSelected,
    sky: sky ? cloneSkySettings(sky) : cloneSkySettings(project.sky),
    version: APP_VERSION,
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
  const objects = (project.objects ?? []).map((obj) => {
    const nextId = generateProjectId();
    idMap.set(obj.id, nextId);
    return {
      ...obj,
      id: nextId,
      position: [...obj.position] as [number, number, number],
      rotation: obj.rotation
        ? ([...obj.rotation] as [number, number, number])
        : ([0, 0, 0] as [number, number, number]),
      scale: obj.scale
        ? ([...obj.scale] as [number, number, number])
        : ([1, 1, 1] as [number, number, number]),
      color: typeof obj.color === 'string' ? obj.color : undefined,
    };
  });
  const remappedSelected = project.selectedObjectId
    ? (idMap.get(project.selectedObjectId) ?? null)
    : null;
  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    ...project,
    id: generateProjectId(),
    name: `${project.name} (copia)`,
    objects,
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
