import type * as THREE from 'three';
import {MaterialPresetId, PrimitiveKind} from '../types/forma';
import {isMaterialPresetId} from './materialPresets';
import {ProceduralMaterialTextures} from './materialProceduralTextures';
import {
  applyPresetConfigToMaterial,
  applySurfaceOverridesToMaterial,
  createThreeMaterialForPreset,
  getDefaultClearcoat,
  getDefaultMetalness,
  getDefaultRoughness,
  getExpectedThreeClass,
  isMaterialMatchingClass,
  MeshSurfacePropsPatch,
} from './threeMaterialFactory';
import {DEFAULT_OBJECT_COLOR, normalizeHexColor} from './transformMath';

export type {MeshSurfacePropsPatch};
export {getDefaultClearcoat, getDefaultMetalness, getDefaultRoughness};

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
  mat: THREE.Material;
  patch?: MeshSurfacePropsPatch;
  baseColorHex?: string;
}): void {
  const {mesh, mat, patch, baseColorHex} = params;
  const prev = (mesh.userData.surfaceProps as MeshSurfacePropsPatch | undefined) ?? {};
  const next: MeshSurfacePropsPatch = patch ? {...prev, ...patch} : {...prev};
  mesh.userData.surfaceProps = next;

  applySurfaceOverridesToMaterial({
    mat,
    surface: next,
    kind: mesh.userData.kind as PrimitiveKind | undefined,
    presetId: mesh.userData.materialPreset as MaterialPresetId | undefined,
    baseColorHex: baseColorHex ?? (mesh.userData.colorHex as string | undefined),
  });
}

export function applyPresetToMeshMaterial(params: {
  three: typeof THREE;
  mesh: THREE.Mesh;
  mat: THREE.Material;
  presetId: MaterialPresetId | undefined;
  activeMaterials: Set<THREE.Material>;
  activeTextures: Set<THREE.Texture>;
  getPresetTextures: (id: MaterialPresetId) => ProceduralMaterialTextures;
  getToonGradientMap: () => THREE.DataTexture;
}): void {
  const {
    three,
    mesh,
    mat,
    presetId,
    activeMaterials,
    activeTextures,
    getPresetTextures,
    getToonGradientMap,
  } = params;
  const cleanPresetId = isMaterialPresetId(presetId) ? presetId : undefined;
  const targetClass = getExpectedThreeClass(cleanPresetId);
  const kind = mesh.userData.kind as PrimitiveKind | undefined;

  let activeMat = mat;
  if (!isMaterialMatchingClass(mat, targetClass)) {
    const colorFromMat =
      'color' in mat && (mat as THREE.MeshBasicMaterial).color
        ? `#${(mat as THREE.MeshBasicMaterial).color.getHexString().toUpperCase()}`
        : undefined;
    const preservedColor = normalizeHexColor(
      (mesh.userData.colorHex as string | undefined) ?? colorFromMat ?? DEFAULT_OBJECT_COLOR
    );
    const hasCustomMap = Boolean(mesh.userData.loadedTextureAssetId);
    const customMap =
      hasCustomMap && 'map' in mat ? ((mat as THREE.MeshBasicMaterial).map ?? null) : null;
    const flat =
      'flatShading' in mat
        ? Boolean((mat as THREE.MeshStandardMaterial).flatShading)
        : kind === 'plane' || kind === 'cube' || kind === 'circle' || kind === 'grid';

    const nextMat = createThreeMaterialForPreset({
      three,
      presetId: cleanPresetId,
      colorHex: preservedColor,
      side: mat.side,
      flatShading: flat,
      polygonOffset: mat.polygonOffset,
      polygonOffsetFactor: mat.polygonOffsetFactor,
      polygonOffsetUnits: mat.polygonOffsetUnits,
      customMap,
      getToonGradientMap,
    });
    if ('roughnessMap' in mat) {
      const oldStd = mat as THREE.MeshStandardMaterial;
      oldStd.roughnessMap = null;
      oldStd.normalMap = null;
    }
    if ('map' in mat) {
      (mat as THREE.MeshBasicMaterial).map = null;
    }
    if (activeMaterials.has(mat)) {
      activeMaterials.delete(mat);
      mat.dispose();
    }
    activeMaterials.add(nextMat);
    mesh.material = nextMat;
    activeMat = nextMat;
  }

  mesh.userData.materialPreset = cleanPresetId;
  activeMat.userData.materialPreset = cleanPresetId;

  applyPresetConfigToMaterial({
    mat: activeMat,
    presetId: cleanPresetId,
    kind,
    hasCustomMap: Boolean(mesh.userData.loadedTextureAssetId),
    activeTextures,
    getPresetTextures,
    getToonGradientMap,
  });

  applySurfacePropsToMeshMaterial({mesh, mat: activeMat});
}
