import {MaterialPresetId} from '../types/forma';
import {PROCEDURAL_MATERIAL_PRESETS} from './threeProceduralPresets';

export type ThreeMaterialClass =
  | 'physical'
  | 'standard'
  | 'phong'
  | 'lambert'
  | 'toon'
  | 'basic'
  | 'normal';

export interface MaterialPresetDefinition {
  id: MaterialPresetId;
  name: string;
  threeLabel: string;
  threeClass: ThreeMaterialClass;
  hasProceduralTextures?: boolean;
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
  transmission?: number;
  thickness?: number;
  iridescence?: number;
  iridescenceIOR?: number;
  shininess?: number;
  previewHighlight: string;
}

const DEFAULT_EXTRAS = {
  sheen: 0,
  sheenRoughness: 1,
  sheenColor: '#000000',
  anisotropy: 0,
  ior: 1.5,
  specularIntensity: 0.75,
};

export const MATERIAL_PRESETS: MaterialPresetDefinition[] = [
  {
    id: 'three_standard',
    name: 'Estándar',
    threeLabel: 'Standard',
    threeClass: 'standard',
    searchKeywords: 'standard estandar pbr threejs base',
    defaultTint: '#CBD5E1',
    roughness: 0.42,
    metalness: 0.12,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    previewHighlight: '#E2E8F0',
  },
  {
    id: 'three_physical',
    name: 'Físico PBR',
    threeLabel: 'Physical',
    threeClass: 'physical',
    searchKeywords: 'fisico physical pbr barniz laca clearcoat',
    defaultTint: '#E2E8F0',
    roughness: 0.18,
    metalness: 0.08,
    normalScale: 0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    ...DEFAULT_EXTRAS,
    ior: 1.54,
    specularIntensity: 0.95,
    previewHighlight: '#FFFFFF',
  },
  {
    id: 'three_phong',
    name: 'Phong',
    threeLabel: 'Phong',
    threeClass: 'phong',
    searchKeywords: 'phong especular clasico brillo shininess',
    defaultTint: '#93C5FD',
    roughness: 0.25,
    metalness: 0,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    shininess: 90,
    previewHighlight: '#DBEAFE',
  },
  {
    id: 'three_lambert',
    name: 'Lambert',
    threeLabel: 'Lambert',
    threeClass: 'lambert',
    searchKeywords: 'lambert mate difuso ligero rapido',
    defaultTint: '#D1D5DB',
    roughness: 0.92,
    metalness: 0,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    previewHighlight: '#E5E7EB',
  },
  {
    id: 'three_toon',
    name: 'Toon',
    threeLabel: 'Toon',
    threeClass: 'toon',
    searchKeywords: 'toon anime cel cartoon caricatura',
    defaultTint: '#60A5FA',
    roughness: 0.65,
    metalness: 0,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    previewHighlight: '#93C5FD',
  },
  {
    id: 'three_basic',
    name: 'Básico',
    threeLabel: 'Basic',
    threeClass: 'basic',
    searchKeywords: 'basico basic unlit plano sin luz',
    defaultTint: '#E5E7EB',
    roughness: 1,
    metalness: 0,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    previewHighlight: '#FFFFFF',
  },
  {
    id: 'three_normal',
    name: 'Normales',
    threeLabel: 'Normal',
    threeClass: 'normal',
    searchKeywords: 'normales normal arcoiris shader debug',
    defaultTint: '#FFFFFF',
    roughness: 0.5,
    metalness: 0,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    previewHighlight: '#A78BFA',
  },
  {
    id: 'glass',
    name: 'Cristal',
    threeLabel: 'Physical',
    threeClass: 'physical',
    searchKeywords: 'cristal vidrio glass transparente refractivo',
    defaultTint: '#E0F2FE',
    roughness: 0.05,
    metalness: 0,
    normalScale: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    ...DEFAULT_EXTRAS,
    ior: 1.52,
    specularIntensity: 1,
    transmission: 0.86,
    thickness: 0.65,
    previewHighlight: '#BAE6FD',
  },
  {
    id: 'chrome',
    name: 'Cromo',
    threeLabel: 'Standard',
    threeClass: 'standard',
    searchKeywords: 'cromo chrome espejo espejo metalico plata',
    defaultTint: '#F8FAFC',
    roughness: 0.06,
    metalness: 1,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    ...DEFAULT_EXTRAS,
    previewHighlight: '#FFFFFF',
  },
  {
    id: 'fabric',
    name: 'Tela',
    threeLabel: 'Physical',
    threeClass: 'physical',
    searchKeywords: 'tela fabric terciopelo ropa sheen suave',
    defaultTint: '#94A3B8',
    roughness: 0.92,
    metalness: 0,
    normalScale: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    sheen: 0.95,
    sheenRoughness: 0.55,
    sheenColor: '#F1F5F9',
    anisotropy: 0,
    ior: 1.45,
    specularIntensity: 0.28,
    previewHighlight: '#CBD5E1',
  },
  {
    id: 'iridescent',
    name: 'Tornasol',
    threeLabel: 'Physical',
    threeClass: 'physical',
    searchKeywords: 'tornasol iridiscente holografico perla arcoiris',
    defaultTint: '#C4B5FD',
    roughness: 0.16,
    metalness: 0.35,
    normalScale: 0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    ...DEFAULT_EXTRAS,
    ior: 1.5,
    specularIntensity: 1,
    iridescence: 1,
    iridescenceIOR: 1.35,
    previewHighlight: '#F0ABFC',
  },
  ...PROCEDURAL_MATERIAL_PRESETS,
];
