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

export function loadTextureImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo decodificar la textura guardada.'));
    };
    img.src = url;
  });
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

export function applySurfacePropsToMeshMaterial(params: {
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  patch?: MeshSurfacePropsPatch;
  baseColorHex?: string;
}): void {
  const {mesh, mat, patch, baseColorHex} = params;
  const prev = (mesh.userData.surfaceProps as MeshSurfacePropsPatch | undefined) ?? {};
  const next: MeshSurfacePropsPatch = patch ? {...prev, ...patch} : {...prev};
  mesh.userData.surfaceProps = next;

  const kind = mesh.userData.kind as PrimitiveKind | undefined;
  const presetId = mesh.userData.materialPreset as MaterialPresetId | undefined;
  const roughness =
    typeof next.roughness === 'number'
      ? clampNumber(next.roughness, 0, 1, 2)
      : getDefaultRoughness(kind, presetId);
  mat.roughness = roughness;

  const opacity =
    typeof next.opacity === 'number' ? clampNumber(next.opacity, 0.05, 1, 2) : 1;
  const nextTransparent = opacity < 0.999;
  const transparencyChanged = mat.transparent !== nextTransparent;
  mat.transparent = nextTransparent;
  mat.opacity = opacity;
  mat.depthWrite = !nextTransparent;

  const emissiveIntensity =
    typeof next.emissiveIntensity === 'number'
      ? clampNumber(next.emissiveIntensity, 0, 3, 2)
      : 0;
  if (emissiveIntensity > 0.001) {
    const fallbackHex = baseColorHex
      ? normalizeHexColor(baseColorHex)
      : `#${mat.color.getHexString().toUpperCase()}`;
    const glowHex = next.emissiveColor
      ? normalizeHexColor(next.emissiveColor)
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

export function applyPresetToMeshMaterial(params: {
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  presetId: MaterialPresetId | undefined;
  activeTextures: Set<THREE.Texture>;
  getPresetTextures: (id: MaterialPresetId) => ProceduralMaterialTextures;
}): void {
  const {mesh, mat, presetId, activeTextures, getPresetTextures} = params;
  const cleanPresetId = isMaterialPresetId(presetId) ? presetId : undefined;
  mesh.userData.materialPreset = cleanPresetId;
  const hasCustomMap = Boolean(mesh.userData.loadedTextureAssetId);
  const kind = mesh.userData.kind as PrimitiveKind | undefined;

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
    mat.roughnessMap = null;
    mat.normalMap = null;
    mat.normalScale.set(1, 1);
    if (!hasCustomMap && mat.map && !activeTextures.has(mat.map)) {
      mat.map = null;
    }
    applySurfacePropsToMeshMaterial({mesh, mat});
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
  mat.roughnessMap = proc.roughnessMap;
  mat.normalMap = proc.normalMap;
  mat.normalScale.set(preset.normalScale, preset.normalScale);
  if (!hasCustomMap) {
    mat.map = proc.map;
  }
  applySurfacePropsToMeshMaterial({mesh, mat});
  mat.needsUpdate = true;
}
