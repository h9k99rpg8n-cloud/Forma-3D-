import {MaterialPresetId} from '../types/forma';

export interface MaterialPresetDefinition {
  id: MaterialPresetId;
  name: string;
  searchKeywords: string;
  defaultTint: string;
  roughness: number;
  metalness: number;
  normalScale: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
  sheenColor: string;
  anisotropy: number;
  ior: number;
  specularIntensity: number;
  previewHighlight: string;
}

export const MATERIAL_PRESETS: MaterialPresetDefinition[] = [
  {
    id: 'brick',
    name: 'Ladrillo',
    searchKeywords: 'ladrillo brick pared arcilla muro',
    defaultTint: '#FFFFFF',
    roughness: 0.86,
    metalness: 0.0,
    normalScale: 0.85,
    clearcoat: 0.0,
    clearcoatRoughness: 0.5,
    sheen: 0.14,
    sheenRoughness: 0.9,
    sheenColor: '#FCA5A5',
    anisotropy: 0.0,
    ior: 1.48,
    specularIntensity: 0.35,
    previewHighlight: '#FDBA74',
  },
  {
    id: 'marble',
    name: 'Mármol',
    searchKeywords: 'marmol marble piedra vetas pulido',
    defaultTint: '#FFFFFF',
    roughness: 0.16,
    metalness: 0.0,
    normalScale: 0.22,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    sheen: 0.0,
    sheenRoughness: 1.0,
    sheenColor: '#000000',
    anisotropy: 0.0,
    ior: 1.49,
    specularIntensity: 0.75,
    previewHighlight: '#FFFFFF',
  },
  {
    id: 'clay',
    name: 'Plastilina',
    searchKeywords: 'plastilina clay arcilla masa escultura mate',
    defaultTint: '#FFFFFF',
    roughness: 0.72,
    metalness: 0.0,
    normalScale: 0.32,
    clearcoat: 0.08,
    clearcoatRoughness: 0.48,
    sheen: 0.28,
    sheenRoughness: 0.75,
    sheenColor: '#FDBA74',
    anisotropy: 0.0,
    ior: 1.46,
    specularIntensity: 0.42,
    previewHighlight: '#FCD34D',
  },
  {
    id: 'wood',
    name: 'Madera',
    searchKeywords: 'madera wood roble tabla veta',
    defaultTint: '#FFFFFF',
    roughness: 0.48,
    metalness: 0.0,
    normalScale: 0.48,
    clearcoat: 0.24,
    clearcoatRoughness: 0.38,
    sheen: 0.0,
    sheenRoughness: 1.0,
    sheenColor: '#000000',
    anisotropy: 0.18,
    ior: 1.5,
    specularIntensity: 0.55,
    previewHighlight: '#FDE68A',
  },
  {
    id: 'metal',
    name: 'Metal',
    searchKeywords: 'metal acero aluminio hierro cromado cepillado',
    defaultTint: '#FFFFFF',
    roughness: 0.24,
    metalness: 0.96,
    normalScale: 0.28,
    clearcoat: 0.0,
    clearcoatRoughness: 0.2,
    sheen: 0.0,
    sheenRoughness: 1.0,
    sheenColor: '#000000',
    anisotropy: 0.65,
    ior: 1.5,
    specularIntensity: 1.0,
    previewHighlight: '#F8FAFC',
  },
  {
    id: 'plastic',
    name: 'Plástico',
    searchKeywords: 'plastico plastic polimero brillo',
    defaultTint: '#FFFFFF',
    roughness: 0.22,
    metalness: 0.0,
    normalScale: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    sheen: 0.0,
    sheenRoughness: 1.0,
    sheenColor: '#000000',
    anisotropy: 0.0,
    ior: 1.52,
    specularIntensity: 0.9,
    previewHighlight: '#FFFFFF',
  },
  {
    id: 'stone',
    name: 'Piedra',
    searchKeywords: 'piedra stone roca granito concreto muro',
    defaultTint: '#FFFFFF',
    roughness: 0.9,
    metalness: 0.0,
    normalScale: 0.78,
    clearcoat: 0.0,
    clearcoatRoughness: 0.6,
    sheen: 0.08,
    sheenRoughness: 0.95,
    sheenColor: '#CBD5E1',
    anisotropy: 0.0,
    ior: 1.54,
    specularIntensity: 0.32,
    previewHighlight: '#D1D5DB',
  },
  {
    id: 'smooth',
    name: 'Liso',
    searchKeywords: 'liso smooth satinado suave ceramica limpio',
    defaultTint: '#FFFFFF',
    roughness: 0.14,
    metalness: 0.04,
    normalScale: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.08,
    sheen: 0.0,
    sheenRoughness: 1.0,
    sheenColor: '#000000',
    anisotropy: 0.0,
    ior: 1.54,
    specularIntensity: 0.85,
    previewHighlight: '#FFFFFF',
  },
];

export const VALID_MATERIAL_PRESET_IDS: MaterialPresetId[] = MATERIAL_PRESETS.map(
  (item) => item.id
);

export function isMaterialPresetId(val: unknown): val is MaterialPresetId {
  return (
    typeof val === 'string' &&
    VALID_MATERIAL_PRESET_IDS.includes(val as MaterialPresetId)
  );
}

export function getMaterialPreset(
  id: MaterialPresetId | undefined
): MaterialPresetDefinition | null {
  if (!id) return null;
  return MATERIAL_PRESETS.find((item) => item.id === id) ?? null;
}

export function normalizeMaterialSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}
