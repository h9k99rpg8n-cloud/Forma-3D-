import {deleteCustomSkyAsset, duplicateCustomSkyAsset} from '../storage/skyAssetStore';
import {
  deleteObjectTextureAsset,
  duplicateObjectTextureAsset,
} from '../storage/textureAssetStore';
import {ProjectRecord} from '../types/forma';

export async function cloneProjectBinaryAssets(copy: ProjectRecord): Promise<ProjectRecord> {
  let nextSky = copy.sky;
  if (nextSky?.preset === 'custom' && nextSky.customAssetId) {
    const clonedSkyId = await duplicateCustomSkyAsset(nextSky.customAssetId);
    if (clonedSkyId) {
      nextSky = {...nextSky, customAssetId: clonedSkyId};
    }
  }

  if (!copy.objects || copy.objects.length === 0) {
    return {...copy, sky: nextSky};
  }

  const assetCache = new Map<string, string | undefined>();
  const nextObjects = await Promise.all(
    copy.objects.map(async (obj) => {
      if (!obj.textureAssetId) return obj;
      let clonedTexId = assetCache.get(obj.textureAssetId);
      if (clonedTexId === undefined && !assetCache.has(obj.textureAssetId)) {
        clonedTexId = await duplicateObjectTextureAsset(obj.textureAssetId);
        assetCache.set(obj.textureAssetId, clonedTexId);
      }
      return clonedTexId ? {...obj, textureAssetId: clonedTexId} : obj;
    })
  );

  return {...copy, sky: nextSky, objects: nextObjects};
}

export async function cleanupOrphanedProjectAssets(
  deletedProject: ProjectRecord,
  remainingProjects: ProjectRecord[]
): Promise<void> {
  const usedSkyIds = new Set<string>();
  const usedTexIds = new Set<string>();

  for (const proj of remainingProjects) {
    if (proj.sky?.customAssetId) usedSkyIds.add(proj.sky.customAssetId);
    for (const obj of proj.objects ?? []) {
      if (obj.textureAssetId) usedTexIds.add(obj.textureAssetId);
    }
  }

  const deletions: Promise<void>[] = [];
  if (deletedProject.sky?.customAssetId && !usedSkyIds.has(deletedProject.sky.customAssetId)) {
    deletions.push(deleteCustomSkyAsset(deletedProject.sky.customAssetId));
  }
  const seenTex = new Set<string>();
  for (const obj of deletedProject.objects ?? []) {
    if (obj.textureAssetId && !usedTexIds.has(obj.textureAssetId) && !seenTex.has(obj.textureAssetId)) {
      seenTex.add(obj.textureAssetId);
      deletions.push(deleteObjectTextureAsset(obj.textureAssetId));
    }
  }

  await Promise.all(deletions);
}
