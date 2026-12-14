import type * as THREE from 'three';
import {MaterialPresetId, PrimitiveKind} from '../types/forma';
import {getMaterialPreset, isMaterialPresetId} from './materialPresets';
import {ProceduralMaterialTextures} from './materialProceduralTextures';
import {clampNumber, DEFAULT_OBJECT_COLOR, normalizeHexColor} from './transformMath';

export interface MeshSurfacePropsPatch {
  roughness?: number;
  opacity?: number;
  emissiveIntensity?: number;
  emissiveColor?: string;
}

export function getDefaultRoughness(
  kind: PrimitiveKind | undefined,
  presetId: MaterialPresetId | undefined
): number {
  if (presetId && isMaterialPresetId(presetId)) {
    const preset = getMaterialPreset(presetId);
    if (preset) return preset.roughness;
  }
  return kind === 'plane' ? 0.68 : 0.62;
}

export function applyPresetConfigToPhysicalMaterial(params: {
  mat: THREE.MeshPhysicalMaterial;
  presetId: MaterialPresetId | undefined;
  kind?: PrimitiveKind;
  hasCustomMap?: boolean;
  activeTextures?: Set<THREE.Texture>;
  getPresetTextures: (id: MaterialPresetId) => ProceduralMaterialTextures;
}): void {
  const {mat, presetId, kind, hasCustomMap, activeTextures, getPresetTextures} = params;
  const cleanPresetId = isMaterialPresetId(presetId) ? presetId : undefined;

  if (!cleanPresetId) {
    mat.metalness = kind === 'plane' ? 0.06 : 0.08;
    mat.clearcoat = 0;
    mat.clearcoatRoughness = 0;
    mat.sheen = 0;
    mat.sheenRoughness = 1;
    mat.sheenColor.set('#000000');
    mat.anisotropy = 0;
    mat.ior = 1.5;
    mat.specularIntensity = 1;
    mat.envMapIntensity = 1;
    mat.roughnessMap = null;
    mat.normalMap = null;
    mat.normalScale.set(1, 1);
    if (!hasCustomMap && mat.map && (!activeTextures || !activeTextures.has(mat.map))) {
      mat.map = null;
    }
    mat.needsUpdate = true;
    return;
  }

  const preset = getMaterialPreset(cleanPresetId);
  if (!preset) return;
  const proc = getPresetTextures(cleanPresetId);

  mat.metalness = preset.metalness;
  mat.clearcoat = preset.clearcoat;
  mat.clearcoatRoughness = preset.clearcoatRoughness;
  mat.sheen = preset.sheen;
  mat.sheenRoughness = preset.sheenRoughness;
  mat.sheenColor.set(preset.sheenColor);
  mat.anisotropy = preset.anisotropy;
  mat.ior = preset.ior;
  mat.specularIntensity = preset.specularIntensity;
  mat.envMapIntensity = preset.metalness > 0.5 ? 1.35 : 1.0;
  mat.roughnessMap = proc.roughnessMap;
  mat.normalMap = proc.normalMap;
  mat.normalScale.set(preset.normalScale, preset.normalScale);
  if (!hasCustomMap) {
    mat.map = proc.map;
  }
  mat.needsUpdate = true;
}

export function applySurfaceOverridesToPhysicalMaterial(params: {
  mat: THREE.MeshPhysicalMaterial;
  surface: MeshSurfacePropsPatch;
  kind?: PrimitiveKind;
  presetId?: MaterialPresetId;
  baseColorHex?: string;
}): void {
  const {mat, surface, kind, presetId, baseColorHex} = params;

  mat.roughness =
    typeof surface.roughness === 'number'
      ? clampNumber(surface.roughness, 0, 1, 2)
      : getDefaultRoughness(kind, presetId);

  const opacity =
    typeof surface.opacity === 'number' ? clampNumber(surface.opacity, 0.05, 1, 2) : 1;
  const nextTransparent = opacity < 0.999;
  const transparencyChanged = mat.transparent !== nextTransparent;
  mat.transparent = nextTransparent;
  mat.opacity = opacity;
  mat.depthWrite = !nextTransparent;

  const emissiveIntensity =
    typeof surface.emissiveIntensity === 'number'
      ? clampNumber(surface.emissiveIntensity, 0, 3, 2)
      : 0;
  if (emissiveIntensity > 0.001) {
    const fallbackHex = baseColorHex
      ? normalizeHexColor(baseColorHex)
      : `#${mat.color.getHexString().toUpperCase()}`;
    const glowHex = surface.emissiveColor
      ? normalizeHexColor(surface.emissiveColor)
      : fallbackHex || DEFAULT_OBJECT_COLOR;
    mat.emissive.set(glowHex);
    mat.emissiveIntensity = emissiveIntensity;
  } else {
    mat.emissive.set('#000000');
    mat.emissiveIntensity = 0;
  }

  if (transparencyChanged) {
    mat.needsUpdate = true;
  }
}
