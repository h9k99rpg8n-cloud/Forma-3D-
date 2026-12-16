import type * as THREE from 'three';
import {MaterialPresetId, PrimitiveKind} from '../types/forma';
import {
  getMaterialPreset,
  isMaterialPresetId,
  ThreeMaterialClass,
} from './materialPresets';
import {ProceduralMaterialTextures} from './materialProceduralTextures';
import {clampNumber, DEFAULT_OBJECT_COLOR, normalizeHexColor} from './transformMath';

export interface MeshSurfacePropsPatch {
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  opacity?: number;
  emissiveIntensity?: number;
  emissiveColor?: string;
}

export function getDefaultRoughness(
  kind: PrimitiveKind | undefined,
  presetId: MaterialPresetId | undefined
): number {
  const preset = presetId && isMaterialPresetId(presetId) ? getMaterialPreset(presetId) : null;
  if (preset) return preset.roughness;
  return kind === 'plane' || kind === 'circle' ? 0.68 : 0.62;
}

export function getDefaultMetalness(
  kind: PrimitiveKind | undefined,
  presetId: MaterialPresetId | undefined
): number {
  const preset = presetId && isMaterialPresetId(presetId) ? getMaterialPreset(presetId) : null;
  if (preset) return preset.metalness;
  return kind === 'plane' || kind === 'circle' ? 0.06 : 0.08;
}

export function getDefaultClearcoat(presetId: MaterialPresetId | undefined): number {
  const preset = presetId && isMaterialPresetId(presetId) ? getMaterialPreset(presetId) : null;
  return preset ? preset.clearcoat : 0;
}

export function getExpectedThreeClass(presetId: MaterialPresetId | undefined): ThreeMaterialClass {
  const preset = presetId && isMaterialPresetId(presetId) ? getMaterialPreset(presetId) : null;
  return preset ? preset.threeClass : 'physical';
}

export function isMaterialMatchingClass(
  mat: THREE.Material | undefined,
  targetClass: ThreeMaterialClass
): boolean {
  if (!mat) return false;
  const expectedType: Record<ThreeMaterialClass, string> = {
    physical: 'MeshPhysicalMaterial',
    standard: 'MeshStandardMaterial',
    phong: 'MeshPhongMaterial',
    lambert: 'MeshLambertMaterial',
    toon: 'MeshToonMaterial',
    basic: 'MeshBasicMaterial',
    normal: 'MeshNormalMaterial',
  };
  return mat.type === expectedType[targetClass];
}

export function createToonGradientMap(three: typeof THREE): THREE.DataTexture {
  const data = new Uint8Array([84, 172, 255]);
  const tex = new three.DataTexture(data, 3, 1, three.RedFormat);
  tex.minFilter = three.NearestFilter;
  tex.magFilter = three.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function applyPresetConfigToMaterial(params: {
  mat: THREE.Material;
  presetId: MaterialPresetId | undefined;
  kind?: PrimitiveKind;
  hasCustomMap?: boolean;
  activeTextures?: Set<THREE.Texture>;
  getPresetTextures: (id: MaterialPresetId) => ProceduralMaterialTextures;
  getToonGradientMap?: () => THREE.DataTexture;
}): void {
  const {mat, presetId, kind, hasCustomMap, activeTextures, getPresetTextures, getToonGradientMap} = params;
  const cleanId = isMaterialPresetId(presetId) ? presetId : undefined;
  const preset = cleanId ? getMaterialPreset(cleanId) : null;

  if ('roughnessMap' in mat) {
    const std = mat as THREE.MeshStandardMaterial;
    std.roughnessMap = null;
    std.normalMap = null;
    std.normalScale.set(1, 1);
    std.metalness = getDefaultMetalness(kind, cleanId);
    std.envMapIntensity = preset && preset.metalness > 0.5 ? 1.35 : 1.0;
    if (!hasCustomMap && std.map && (!activeTextures || !activeTextures.has(std.map))) {
      std.map = null;
    }
    if (mat.type === 'MeshPhysicalMaterial') {
      const phys = mat as THREE.MeshPhysicalMaterial;
      phys.clearcoat = preset ? preset.clearcoat : 0;
      phys.clearcoatRoughness = preset ? preset.clearcoatRoughness : 0;
      phys.sheen = preset ? preset.sheen : 0;
      phys.sheenRoughness = preset ? preset.sheenRoughness : 1;
      phys.sheenColor.set(preset ? preset.sheenColor : '#000000');
      phys.anisotropy = preset ? preset.anisotropy : 0;
      phys.ior = preset ? preset.ior : 1.5;
      phys.specularIntensity = preset ? preset.specularIntensity : 1;
      phys.transmission = preset?.transmission ?? 0;
      phys.thickness = preset?.thickness ?? 0;
      phys.iridescence = preset?.iridescence ?? 0;
      phys.iridescenceIOR = preset?.iridescenceIOR ?? 1.3;
    }
    if (cleanId && preset?.hasProceduralTextures) {
      const proc = getPresetTextures(cleanId);
      std.roughnessMap = proc.roughnessMap;
      std.normalMap = proc.normalMap;
      std.normalScale.set(preset.normalScale, preset.normalScale);
      if (!hasCustomMap) std.map = proc.map;
    }
  } else if (mat.type === 'MeshToonMaterial' && getToonGradientMap) {
    const toon = mat as THREE.MeshToonMaterial;
    toon.gradientMap = getToonGradientMap();
  } else if (mat.type === 'MeshPhongMaterial') {
    const phong = mat as THREE.MeshPhongMaterial;
    phong.shininess = preset?.shininess ?? 85;
    phong.specular.set('#E2E8F0');
  }

  mat.needsUpdate = true;
}

export function createThreeMaterialForPreset(params: {
  three: typeof THREE;
  presetId: MaterialPresetId | undefined;
  colorHex: string;
  side?: THREE.Side;
  flatShading?: boolean;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  customMap?: THREE.Texture | null;
  getToonGradientMap?: () => THREE.DataTexture;
}): THREE.Material {
  const {
    three, presetId, colorHex, side, flatShading,
    polygonOffset, polygonOffsetFactor, polygonOffsetUnits, customMap, getToonGradientMap,
  } = params;
  const cls = getExpectedThreeClass(presetId);
  const common = {
    side: side ?? three.FrontSide,
    polygonOffset: Boolean(polygonOffset),
    polygonOffsetFactor: polygonOffsetFactor ?? 0,
    polygonOffsetUnits: polygonOffsetUnits ?? 0,
  };

  if (cls === 'normal') {
    return new three.MeshNormalMaterial({
      ...common,
      flatShading: Boolean(flatShading),
    });
  }
  if (cls === 'basic') {
    return new three.MeshBasicMaterial({
      ...common,
      color: normalizeHexColor(colorHex),
      map: customMap ?? null,
    });
  }
  if (cls === 'lambert') {
    return new three.MeshLambertMaterial({
      ...common,
      color: normalizeHexColor(colorHex),
      flatShading: Boolean(flatShading),
      map: customMap ?? null,
    });
  }
  if (cls === 'phong') {
    return new three.MeshPhongMaterial({
      ...common,
      color: normalizeHexColor(colorHex),
      flatShading: Boolean(flatShading),
      shininess: 85,
      specular: '#E2E8F0',
      map: customMap ?? null,
    });
  }
  if (cls === 'toon') {
    return new three.MeshToonMaterial({
      ...common,
      color: normalizeHexColor(colorHex),
      gradientMap: getToonGradientMap ? getToonGradientMap() : null,
      map: customMap ?? null,
    });
  }
  if (cls === 'standard') {
    return new three.MeshStandardMaterial({
      ...common,
      color: normalizeHexColor(colorHex),
      flatShading: Boolean(flatShading),
      map: customMap ?? null,
    });
  }
  return new three.MeshPhysicalMaterial({
    ...common,
    color: normalizeHexColor(colorHex),
    flatShading: Boolean(flatShading),
    map: customMap ?? null,
  });
}

export function applySurfaceOverridesToMaterial(params: {
  mat: THREE.Material;
  surface: MeshSurfacePropsPatch;
  kind?: PrimitiveKind;
  presetId?: MaterialPresetId;
  baseColorHex?: string;
}): void {
  const {mat, surface, kind, presetId, baseColorHex} = params;
  const rough =
    typeof surface.roughness === 'number'
      ? clampNumber(surface.roughness, 0, 1, 2)
      : getDefaultRoughness(kind, presetId);
  const metal =
    typeof surface.metalness === 'number'
      ? clampNumber(surface.metalness, 0, 1, 2)
      : getDefaultMetalness(kind, presetId);
  const coat =
    typeof surface.clearcoat === 'number'
      ? clampNumber(surface.clearcoat, 0, 1, 2)
      : getDefaultClearcoat(presetId);

  if ('roughness' in mat) (mat as THREE.MeshStandardMaterial).roughness = rough;
  if ('metalness' in mat) (mat as THREE.MeshStandardMaterial).metalness = metal;
  if (mat.type === 'MeshPhysicalMaterial') (mat as THREE.MeshPhysicalMaterial).clearcoat = coat;
  if (mat.type === 'MeshPhongMaterial') {
    const phong = mat as THREE.MeshPhongMaterial;
    phong.shininess = Math.max(4, Math.round((1 - rough) * 140));
    const specShade = 0.25 + (1 - rough) * 0.5 + metal * 0.25;
    phong.specular.setRGB(Math.min(1, specShade), Math.min(1, specShade), Math.min(1, specShade));
  }

  const opacity =
    typeof surface.opacity === 'number' ? clampNumber(surface.opacity, 0.05, 1, 2) : 1;
  const nextTransparent = opacity < 0.999;
  const transparencyChanged = mat.transparent !== nextTransparent;
  mat.transparent = nextTransparent;
  mat.opacity = opacity;
  mat.depthWrite = !nextTransparent;

  if ('emissive' in mat && 'emissiveIntensity' in mat) {
    const lit = mat as THREE.MeshStandardMaterial;
    const emissiveIntensity =
      typeof surface.emissiveIntensity === 'number'
        ? clampNumber(surface.emissiveIntensity, 0, 3, 2)
        : 0;
    if (emissiveIntensity > 0.001) {
      const maybeColor = (mat as unknown as {color?: THREE.Color}).color;
      const matHex = maybeColor
        ? `#${maybeColor.getHexString().toUpperCase()}`
        : DEFAULT_OBJECT_COLOR;
      const fallbackHex = baseColorHex ? normalizeHexColor(baseColorHex) : matHex;
      const glowHex = surface.emissiveColor
        ? normalizeHexColor(surface.emissiveColor)
        : fallbackHex || DEFAULT_OBJECT_COLOR;
      lit.emissive.set(glowHex);
      lit.emissiveIntensity = emissiveIntensity;
    } else {
      lit.emissive.set('#000000');
      lit.emissiveIntensity = 0;
    }
  }

  if (transparencyChanged) mat.needsUpdate = true;
}
