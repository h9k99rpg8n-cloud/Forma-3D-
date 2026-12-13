import {sanitizeEditableMeshData} from '../scene/editableMeshData';
import {isMaterialPresetId} from '../scene/materialPresets';
import {sanitizeSkySettings} from '../scene/skyDefaults';
import {APP_VERSION, ProjectBackupEnvelope, ProjectRecord, TemplateKind} from '../types/forma';
import {generateProjectId, measureProjectBytes} from './projectService';

const VALID_TEMPLATES: TemplateKind[] = ['empty', 'character', 'scene'];

function slugifyFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'proyecto-forma3d'
  );
}

export function createBackupPayload(project: ProjectRecord): string {
  const envelope: ProjectBackupEnvelope = {
    app: 'Forma-3D',
    formatVersion: 1,
    exportedAt: Date.now(),
    project,
  };
  return JSON.stringify(envelope, null, 2);
}

export async function exportProjectBackup(project: ProjectRecord): Promise<'downloaded' | 'shared'> {
  const json = createBackupPayload(project);
  const fileName = `${slugifyFileName(project.name)}.forma3d.json`;
  const blob = new Blob([json], {type: 'application/json'});

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

export async function parseBackupFile(file: File): Promise<ProjectRecord> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no contiene un respaldo JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato de respaldo no reconocido.');
  }

  const candidate = parsed as Partial<ProjectBackupEnvelope>;
  if (candidate.app !== 'Forma-3D' || !candidate.project) {
    throw new Error('Este archivo no pertenece a Forma-3D.');
  }

  const raw = candidate.project as Partial<ProjectRecord>;
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    throw new Error('El respaldo no tiene un nombre de proyecto válido.');
  }

  const template: TemplateKind = VALID_TEMPLATES.includes(raw.template as TemplateKind)
    ? (raw.template as TemplateKind)
    : 'empty';

  const validKinds = [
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
  ];
  const parseTuple = (
    val: unknown,
    fallback: [number, number, number]
  ): [number, number, number] => {
    if (!Array.isArray(val) || val.length !== 3) return fallback;
    const x = Number(val[0]);
    const y = Number(val[1]);
    const z = Number(val[2]);
    return [
      Number.isFinite(x) ? x : fallback[0],
      Number.isFinite(y) ? y : fallback[1],
      Number.isFinite(z) ? z : fallback[2],
    ];
  };
  const numOrUndef = (val: unknown, min: number, max: number) => {
    const n = Number(val);
    return typeof val === 'number' && Number.isFinite(n)
      ? Math.min(max, Math.max(min, n))
      : undefined;
  };

  const idMap = new Map<string, string>();
  const objects = Array.isArray(raw.objects)
    ? raw.objects
        .filter(
          (item): item is NonNullable<ProjectRecord['objects']>[number] =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof item.name === 'string' &&
            validKinds.includes(item.kind)
        )
        .map((item) => {
          const nextId = generateProjectId();
          if (typeof item.id === 'string' && item.id) {
            idMap.set(item.id, nextId);
          }
          return {
            id: nextId,
            name: item.name,
            kind: item.kind,
            position: parseTuple(item.position, [0, 0, 0]),
            rotation: parseTuple(item.rotation, [0, 0, 0]),
            scale: parseTuple(item.scale, [1, 1, 1]),
            color:
              typeof item.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.color)
                ? item.color.toUpperCase()
                : undefined,
            materialPreset: isMaterialPresetId(item.materialPreset)
              ? item.materialPreset
              : undefined,
            textureAssetId:
              typeof item.textureAssetId === 'string' && item.textureAssetId
                ? item.textureAssetId
                : undefined,
            textureFileName:
              typeof item.textureFileName === 'string' && item.textureFileName
                ? item.textureFileName
                : undefined,
            textureTooHeavy:
              typeof item.textureTooHeavy === 'boolean' ? item.textureTooHeavy : undefined,
            visible: typeof item.visible === 'boolean' ? item.visible : true,
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
            meshData: sanitizeEditableMeshData(item.meshData),
            intensity: numOrUndef(item.intensity, 0, 200),
            castShadow: typeof item.castShadow === 'boolean' ? item.castShadow : undefined,
            lightRadius: numOrUndef(item.lightRadius, 0.1, 6),
            sunAngle: numOrUndef(item.sunAngle, 0.5, 45),
            distance: numOrUndef(item.distance, 0, 100),
            decay: numOrUndef(item.decay, 0, 4),
            spotAngle: numOrUndef(item.spotAngle, 5, 85),
            penumbra: numOrUndef(item.penumbra, 0, 1),
            colorTemperatureK: numOrUndef(item.colorTemperatureK, 1800, 10000),
          };
        })
    : [];

  const sceneSummary =
    objects.length > 0
      ? objects.map((o) => o.name)
      : Array.isArray(raw.sceneSummary)
        ? raw.sceneSummary.filter((item): item is string => typeof item === 'string')
        : [];

  const objectCount =
    objects.length > 0
      ? objects.length
      : typeof raw.objectCount === 'number' && raw.objectCount >= 0
        ? Math.floor(raw.objectCount)
        : sceneSummary.length;

  const remappedSelected =
    typeof raw.selectedObjectId === 'string' && raw.selectedObjectId
      ? (idMap.get(raw.selectedObjectId) ?? null)
      : null;

  const now = Date.now();
  const base: Omit<ProjectRecord, 'sizeBytes'> = {
    id: generateProjectId(),
    name: raw.name.trim(),
    template,
    objectCount,
    version: typeof raw.version === 'string' && raw.version ? raw.version : APP_VERSION,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: now,
    sceneSummary,
    selectedObjectId: remappedSelected,
    objects,
    sky: sanitizeSkySettings(raw.sky),
  };

  return {
    ...base,
    sizeBytes: measureProjectBytes(base),
  };
}
