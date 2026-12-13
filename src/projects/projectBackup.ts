import {ProjectBackupEnvelope, ProjectRecord} from '../types/forma';
import {sanitizeProjectRecord} from './projectMigration';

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

  const sanitized = sanitizeProjectRecord(candidate.project, {regenerateIds: true});
  if (!sanitized) {
    throw new Error('El respaldo no tiene un nombre o formato de proyecto válido.');
  }
  return sanitized;
}
