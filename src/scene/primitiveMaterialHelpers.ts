import type * as THREE from 'three';
import {MaterialPresetId, PrimitiveKind} from '../types/forma';
import {getMaterialPreset, isMaterialPresetId} from './materialPresets';
import {ProceduralMaterialTextures} from './materialProceduralTextures';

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

export function applyPresetToMeshMaterial(params: {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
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
    mat.roughness = kind === 'plane' ? 0.68 : 0.62;
    mat.metalness = kind === 'plane' ? 0.06 : 0.08;
    mat.roughnessMap = null;
    mat.normalMap = null;
    mat.normalScale.set(1, 1);
    if (!hasCustomMap && mat.map && !activeTextures.has(mat.map)) {
      mat.map = null;
    }
    mat.needsUpdate = true;
    return;
  }

  const preset = getMaterialPreset(cleanPresetId);
  if (!preset) return;
  const proc = getPresetTextures(cleanPresetId);

  mat.roughness = preset.roughness;
  mat.metalness = preset.metalness;
  mat.roughnessMap = proc.roughnessMap;
  mat.normalMap = proc.normalMap;
  mat.normalScale.set(preset.normalScale, preset.normalScale);
  if (!hasCustomMap) {
    mat.map = proc.map;
  }
  mat.needsUpdate = true;
}
