import {LightKind, SceneObjectKind, SceneObjectRecord} from '../types/forma';
import {DEFAULT_LIGHT_RADIUS} from './transformMath';

export interface LightDefinition {
  kind: LightKind;
  label: string;
  blenderBaseName: string;
  shortDesc: string;
  defaultColor: string;
  defaultIntensity: number;
  maxIntensity: number;
  defaultPosition: [number, number, number];
  defaultRotation: [number, number, number];
  supportsRadiusScale: boolean;
}

export const LIGHT_CATALOG: LightDefinition[] = [
  {
    kind: 'light_directional',
    label: 'Direccional',
    blenderBaseName: 'Direccional',
    shortDesc: 'Sol paralelo con ángulo de sombra',
    defaultColor: '#FFF4DE',
    defaultIntensity: 2.4,
    maxIntensity: 15,
    defaultPosition: [2.2, 3.8, 2.2],
    defaultRotation: [0, 0.65, 0],
    supportsRadiusScale: true,
  },
  {
    kind: 'light_point',
    label: 'Puntual',
    blenderBaseName: 'Puntual',
    shortDesc: 'Alumbra para todos lados desde un punto',
    defaultColor: '#FFE8C8',
    defaultIntensity: 14,
    maxIntensity: 60,
    defaultPosition: [0, 2.4, 0],
    defaultRotation: [0, 0, 0],
    supportsRadiusScale: true,
  },
  {
    kind: 'light_spot',
    label: 'Foco',
    blenderBaseName: 'Foco',
    shortDesc: 'Cono dirigido con ángulo y penumbra',
    defaultColor: '#FFFFFF',
    defaultIntensity: 22,
    maxIntensity: 80,
    defaultPosition: [1.6, 3.3, 1.8],
    defaultRotation: [-0.45, 0.25, -0.25],
    supportsRadiusScale: true,
  },
];

export function isLightKind(kind: SceneObjectKind): kind is LightKind {
  return (
    kind === 'light_directional' ||
    kind === 'light_point' ||
    kind === 'light_spot'
  );
}

export function getLightDefinition(kind: LightKind): LightDefinition {
  return LIGHT_CATALOG.find((item) => item.kind === kind) ?? LIGHT_CATALOG[0];
}

export function generateLightName(
  kind: LightKind,
  existingObjects: SceneObjectRecord[]
): string {
  const {blenderBaseName} = getLightDefinition(kind);
  const used = new Set(existingObjects.map((item) => item.name));
  if (!used.has(blenderBaseName)) return blenderBaseName;

  let index = 1;
  while (index < 10000) {
    const candidate = `${blenderBaseName}.${String(index).padStart(3, '0')}`;
    if (!used.has(candidate)) return candidate;
    index += 1;
  }
  return `${blenderBaseName}.${Date.now()}`;
}

export function getDefaultLightFields(kind: LightKind): Partial<SceneObjectRecord> {
  const def = getLightDefinition(kind);
  return {
    color: def.defaultColor,
    intensity: def.defaultIntensity,
    castShadow: true,
    shadowRadius: 2.5,
    lightRadius: DEFAULT_LIGHT_RADIUS,
    sunAngle: kind === 'light_directional' ? 5 : undefined,
    sunElevationDeg: kind === 'light_directional' ? 52 : undefined,
    distance: kind === 'light_point' ? 12 : kind === 'light_spot' ? 15 : undefined,
    decay: kind === 'light_point' || kind === 'light_spot' ? 2 : undefined,
    spotAngle: kind === 'light_spot' ? 35 : undefined,
    penumbra: kind === 'light_spot' ? 0.35 : undefined,
  };
}
