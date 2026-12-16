import type * as THREE from 'three';
import {loadObjectTextureBlob} from '../storage/textureAssetStore';
import {MaterialPresetId} from '../types/forma';
import {getMaterialPreset, isMaterialPresetId} from './materialPresets';
import {ProceduralMaterialTextures} from './materialProceduralTextures';
import {loadDownscaledTextureSource} from './primitiveMaterialHelpers';

export function disposeMaterialTextureMap(
  mat: THREE.Material | undefined,
  activeTextures: Set<THREE.Texture>
): void {
  if (!mat || !('map' in mat)) return;
  const mapMat = mat as THREE.MeshBasicMaterial;
  if (!mapMat.map) return;
  const prev = mapMat.map;
  mapMat.map = null;
  mapMat.needsUpdate = true;
  if (activeTextures.has(prev)) {
    activeTextures.delete(prev);
    prev.dispose();
  }
}

function restorePresetAlbedoIfNeeded(
  mesh: THREE.Mesh,
  mat: THREE.Material,
  getPresetTextures: (id: MaterialPresetId) => ProceduralMaterialTextures
): void {
  if (!('map' in mat)) return;
  const activePreset = mesh.userData.materialPreset as MaterialPresetId | undefined;
  if (
    activePreset &&
    isMaterialPresetId(activePreset) &&
    getMaterialPreset(activePreset)?.hasProceduralTextures
  ) {
    (mat as THREE.MeshStandardMaterial).map = getPresetTextures(activePreset).map;
    mat.needsUpdate = true;
  }
}

export async function applyMeshTextureAsset(params: {
  three: typeof THREE;
  mesh: THREE.Mesh;
  textureAssetId: string | undefined;
  activeTextures: Set<THREE.Texture>;
  getPresetTextures: (id: MaterialPresetId) => ProceduralMaterialTextures;
  isPoolDisposed: () => boolean;
  onRequestRender?: () => void;
}): Promise<void> {
  const {
    three,
    mesh,
    textureAssetId,
    activeTextures,
    getPresetTextures,
    isPoolDisposed,
    onRequestRender,
  } = params;
  const mat = mesh.material as THREE.Material | undefined;
  if (!mat || isPoolDisposed()) return;

  const cleanId = textureAssetId?.trim() || undefined;
  const nextToken = (Number(mesh.userData.texLoadToken) || 0) + 1;
  mesh.userData.texLoadToken = nextToken;
  mesh.userData.textureAssetId = cleanId;

  if (!cleanId) {
    mesh.userData.loadedTextureAssetId = undefined;
    disposeMaterialTextureMap(mat, activeTextures);
    restorePresetAlbedoIfNeeded(mesh, mat, getPresetTextures);
    onRequestRender?.();
    return;
  }

  const currentMat = mesh.material as THREE.Material | undefined;
  if (
    mesh.userData.loadedTextureAssetId === cleanId &&
    currentMat &&
    'map' in currentMat &&
    (currentMat as THREE.MeshBasicMaterial).map
  ) {
    return;
  }

  const loaded = await loadObjectTextureBlob(cleanId);
  if (isPoolDisposed() || mesh.userData.texLoadToken !== nextToken) return;
  const latestMat = mesh.material as THREE.Material | undefined;
  if (!latestMat) return;
  if (!loaded) {
    mesh.userData.loadedTextureAssetId = undefined;
    disposeMaterialTextureMap(latestMat, activeTextures);
    restorePresetAlbedoIfNeeded(mesh, latestMat, getPresetTextures);
    onRequestRender?.();
    return;
  }

  try {
    const source = await loadDownscaledTextureSource(loaded.blob, 1024);
    if (isPoolDisposed() || mesh.userData.texLoadToken !== nextToken) return;
    const targetMat = mesh.material as THREE.Material | undefined;
    if (!targetMat) return;
    const tex = new three.Texture(source);
    tex.colorSpace = three.SRGBColorSpace;
    tex.wrapS = three.ClampToEdgeWrapping;
    tex.wrapT = three.ClampToEdgeWrapping;
    tex.flipY = true;
    tex.userData = {mimeType: loaded.mimeType};
    tex.needsUpdate = true;

    disposeMaterialTextureMap(targetMat, activeTextures);
    activeTextures.add(tex);
    if ('map' in targetMat) {
      (targetMat as THREE.MeshBasicMaterial).map = tex;
      targetMat.needsUpdate = true;
    }
    mesh.userData.loadedTextureAssetId = cleanId;
    onRequestRender?.();
  } catch {
    if (!isPoolDisposed() && mesh.userData.texLoadToken === nextToken) {
      mesh.userData.loadedTextureAssetId = undefined;
    }
  }
}
