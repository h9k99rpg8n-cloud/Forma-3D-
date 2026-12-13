import {generateProjectId} from '../projects/projectService';
import {DelkaFilterId, DelkaKind, SceneObjectKind, SceneObjectRecord} from '../types/forma';

export interface DelkaFilterOption {
  id: DelkaFilterId;
  label: string;
  shortDesc: string;
}

export const DELKA_FILTER_OPTIONS: DelkaFilterOption[] = [
  {id: 'none', label: 'Sin filtro', shortDesc: 'Imagen normal'},
  {id: 'fog', label: 'Neblina', shortDesc: 'Bruma suave'},
  {id: 'blur', label: 'Borroso', shortDesc: 'Desenfoque fluido'},
  {id: 'distort', label: 'Distorsionado', shortDesc: 'Ondas y prisma'},
];

export function isDelkaFilterId(val: unknown): val is DelkaFilterId {
  return val === 'none' || val === 'fog' || val === 'blur' || val === 'distort';
}

export function normalizeDelkaFilterId(val: unknown): DelkaFilterId {
  return isDelkaFilterId(val) ? val : 'none';
}

export function getDelkaFilterLabel(filterId?: DelkaFilterId): string {
  const normalized = normalizeDelkaFilterId(filterId);
  return DELKA_FILTER_OPTIONS.find((item) => item.id === normalized)?.label ?? 'Sin filtro';
}

export interface DelkaDefinition {
  kind: DelkaKind;
  label: string;
  baseName: string;
  subtitle: string;
}

export const DELKA_DEFINITIONS: Record<DelkaKind, DelkaDefinition> = {
  delka_2d: {
    kind: 'delka_2d',
    label: 'Delka 2D',
    baseName: 'Delka 2D',
    subtitle: 'Póster plano con foto',
  },
  delka_3d: {
    kind: 'delka_3d',
    label: 'Delka 3D',
    baseName: 'Delka 3D',
    subtitle: 'Póster plano con video',
  },
};

export function isDelkaKind(kind: SceneObjectKind | string | undefined): kind is DelkaKind {
  return kind === 'delka_2d' || kind === 'delka_3d';
}

export function getDelkaDefinition(kind: DelkaKind): DelkaDefinition {
  return DELKA_DEFINITIONS[kind];
}

export function generateDelkaName(
  kind: DelkaKind,
  existingObjects: SceneObjectRecord[]
): string {
  const {baseName} = DELKA_DEFINITIONS[kind];
  const used = new Set(existingObjects.map((item) => item.name));
  if (!used.has(baseName)) return baseName;

  let index = 1;
  while (index < 10000) {
    const candidate = `${baseName}.${String(index).padStart(3, '0')}`;
    if (!used.has(candidate)) return candidate;
    index += 1;
  }
  return `${baseName}.${Date.now()}`;
}

export function computeDelkaPosterDimensions(rawAspect?: number): {
  width: number;
  height: number;
} {
  const aspect =
    typeof rawAspect === 'number' && Number.isFinite(rawAspect) && rawAspect > 0
      ? Math.max(0.2, Math.min(5, rawAspect))
      : 1;

  if (Math.abs(aspect - 1) < 0.04) {
    return {width: 1.6, height: 1.6};
  }
  if (aspect > 1) {
    const width = 1.85;
    return {width, height: Math.max(0.45, Math.round((width / aspect) * 1000) / 1000)};
  }
  const height = 1.85;
  return {width: Math.max(0.45, Math.round((height * aspect) * 1000) / 1000), height};
}

export function getDefaultDelkaSpawnPosition(aspect?: number): [number, number, number] {
  const {height} = computeDelkaPosterDimensions(aspect);
  return [0, Math.round((height * 0.5 + 0.05) * 1000) / 1000, 0];
}

export function buildNewDelkaRecord(params: {
  kind: DelkaKind;
  assetId: string;
  fileName?: string;
  aspect: number;
  existingObjects: SceneObjectRecord[];
}): SceneObjectRecord {
  const {kind, assetId, fileName, aspect, existingObjects} = params;
  return {
    id: generateProjectId(),
    name: generateDelkaName(kind, existingObjects),
    kind,
    position: getDefaultDelkaSpawnPosition(aspect),
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: '#FFFFFF',
    visible: true,
    createdAt: Date.now(),
    delkaAssetId: assetId,
    delkaFileName: fileName,
    delkaAspect: Math.round(aspect * 10000) / 10000,
    delkaFilter: 'none',
    ...(kind === 'delka_3d' ? {delkaPlaying: true, delkaMuted: true} : {}),
  };
}

export function applyDelkaPlaybackUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  patch: {playing?: boolean; muted?: boolean}
): SceneObjectRecord[] {
  return objects.map((item) => {
    if (item.id !== objectId || item.kind !== 'delka_3d') return item;
    return {
      ...item,
      ...(typeof patch.playing === 'boolean' ? {delkaPlaying: patch.playing} : {}),
      ...(typeof patch.muted === 'boolean' ? {delkaMuted: patch.muted} : {}),
    };
  });
}

export function applyDelkaFilterUpdate(
  objects: SceneObjectRecord[],
  objectId: string,
  filterId: DelkaFilterId
): SceneObjectRecord[] {
  const safeFilter = normalizeDelkaFilterId(filterId);
  return objects.map((item) => {
    if (item.id !== objectId || !isDelkaKind(item.kind)) return item;
    return {
      ...item,
      delkaFilter: safeFilter,
    };
  });
}
