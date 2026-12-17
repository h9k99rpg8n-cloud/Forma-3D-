import {PrimitiveKind, SceneObjectRecord} from '../types/forma';

export interface PrimitiveDefinition {
  kind: PrimitiveKind;
  label: string;
  blenderBaseName: string;
}

export const PRIMITIVE_CATALOG: PrimitiveDefinition[] = [
  {kind: 'cube', label: 'Cubo', blenderBaseName: 'Cubo'},
  {kind: 'uv_sphere', label: 'Esfera UV', blenderBaseName: 'Esfera'},
  {kind: 'cylinder', label: 'Cilindro', blenderBaseName: 'Cilindro'},
  {kind: 'prism', label: 'Prisma', blenderBaseName: 'Prisma'},
  {kind: 'capsule', label: 'Cápsula', blenderBaseName: 'Cápsula'},
  {kind: 'cone', label: 'Cono', blenderBaseName: 'Cono'},
  {kind: 'torus', label: 'Toroide', blenderBaseName: 'Toroide'},
  {kind: 'plane', label: 'Plano', blenderBaseName: 'Plano'},
  {kind: 'circle', label: 'Círculo', blenderBaseName: 'Círculo'},
  {kind: 'grid', label: 'Cuadrícula', blenderBaseName: 'Cuadrícula'},
  {kind: 'suzanne', label: 'Mona Suzanne', blenderBaseName: 'Mona Suzanne'},
];

export function getPrimitiveDefinition(kind: PrimitiveKind): PrimitiveDefinition {
  return PRIMITIVE_CATALOG.find((item) => item.kind === kind) ?? PRIMITIVE_CATALOG[0];
}

export function generateBlenderObjectName(
  kind: PrimitiveKind,
  existingObjects: SceneObjectRecord[]
): string {
  const {blenderBaseName} = getPrimitiveDefinition(kind);
  const used = new Set(existingObjects.map((item) => item.name));

  if (!used.has(blenderBaseName)) {
    return blenderBaseName;
  }

  let index = 1;
  while (index < 10000) {
    const candidate = `${blenderBaseName}.${String(index).padStart(3, '0')}`;
    if (!used.has(candidate)) {
      return candidate;
    }
    index += 1;
  }

  return `${blenderBaseName}.${Date.now()}`;
}

export function getDefaultSpawnPosition(kind: PrimitiveKind): [number, number, number] {
  switch (kind) {
    case 'cube':
      return [0, 0.7, 0];
    case 'uv_sphere':
      return [0, 0.75, 0];
    case 'cylinder':
      return [0, 0.8, 0];
    case 'prism':
      return [0, 0.75, 0];
    case 'capsule':
      return [0, 0.85, 0];
    case 'cone':
      return [0, 0.75, 0];
    case 'torus':
      return [0, 0.24, 0];
    case 'plane':
      return [0, 0.012, 0];
    case 'circle':
      return [0, 0.015, 0];
    case 'grid':
      return [0, 0.02, 0];
    case 'suzanne':
      return [0, 0.75, 0];
  }
}

export function getDefaultSpawnRotation(): [number, number, number] {
  return [0, 0, 0];
}

export function getDefaultSpawnScale(): [number, number, number] {
  return [1, 1, 1];
}
