import type * as THREE from 'three';
import {MaterialPresetId, PrimitiveKind} from '../types/forma';
import {isMaterialPresetId} from './materialPresets';
import {ProceduralMaterialTextures} from './materialProceduralTextures';
import {
  applyPresetConfigToPhysicalMaterial,
  applySurfaceOverridesToPhysicalMaterial,
  getDefaultRoughness,
  MeshSurfacePropsPatch,
} from './threeMaterialFactory';

export type {MeshSurfacePropsPatch};
export {getDefaultRoughness};

export async function loadDownscaledTextureSource(
  blob: Blob,
  maxDim = 1024
): Promise<HTMLCanvasElement | HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => {
      URL.revokeObjectURL(url);
      resolve(el);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo decodificar la textura guardada.'));
    };
    el.src = url;
  });

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= maxDim && h <= maxDim) return img;

  const scale = maxDim / Math.max(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(w * scale));
  canvas.height = Math.max(2, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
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

  applySurfaceOverridesToPhysicalMaterial({
    mat,
    surface: next,
    kind: mesh.userData.kind as PrimitiveKind | undefined,
    presetId: mesh.userData.materialPreset as MaterialPresetId | undefined,
    baseColorHex,
  });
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
  mat.userData.materialPreset = cleanPresetId;

  applyPresetConfigToPhysicalMaterial({
    mat,
    presetId: cleanPresetId,
    kind: mesh.userData.kind as PrimitiveKind | undefined,
    hasCustomMap: Boolean(mesh.userData.loadedTextureAssetId),
    activeTextures,
    getPresetTextures,
  });

  applySurfacePropsToMeshMaterial({mesh, mat});
}
