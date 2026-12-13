import {
  deleteDelkaAsset,
  duplicateDelkaAsset,
} from '../storage/delkaAssetStore';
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

  const texCache = new Map<string, string | undefined>();
  const delkaCache = new Map<string, string | undefined>();
  const nextObjects = await Promise.all(
    copy.objects.map(async (obj) => {
      let nextObj = obj;
      if (obj.textureAssetId) {
        let clonedTexId = texCache.get(obj.textureAssetId);
        if (clonedTexId === undefined && !texCache.has(obj.textureAssetId)) {
          clonedTexId = await duplicateObjectTextureAsset(obj.textureAssetId);
          texCache.set(obj.textureAssetId, clonedTexId);
        }
        if (clonedTexId) nextObj = {...nextObj, textureAssetId: clonedTexId};
      }
      if (obj.delkaAssetId) {
        let clonedDelkaId = delkaCache.get(obj.delkaAssetId);
        if (clonedDelkaId === undefined && !delkaCache.has(obj.delkaAssetId)) {
          clonedDelkaId = await duplicateDelkaAsset(obj.delkaAssetId);
          delkaCache.set(obj.delkaAssetId, clonedDelkaId);
        }
        if (clonedDelkaId) nextObj = {...nextObj, delkaAssetId: clonedDelkaId};
      }
      return nextObj;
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
  const usedDelkaIds = new Set<string>();

  for (const proj of remainingProjects) {
    if (proj.sky?.customAssetId) usedSkyIds.add(proj.sky.customAssetId);
    for (const obj of proj.objects ?? []) {
      if (obj.textureAssetId) usedTexIds.add(obj.textureAssetId);
      if (obj.delkaAssetId) usedDelkaIds.add(obj.delkaAssetId);
    }
  }

  const deletions: Promise<void>[] = [];
  if (deletedProject.sky?.customAssetId && !usedSkyIds.has(deletedProject.sky.customAssetId)) {
    deletions.push(deleteCustomSkyAsset(deletedProject.sky.customAssetId));
  }
  const seenTex = new Set<string>();
  const seenDelka = new Set<string>();
  for (const obj of deletedProject.objects ?? []) {
    if (obj.textureAssetId && !usedTexIds.has(obj.textureAssetId) && !seenTex.has(obj.textureAssetId)) {
      seenTex.add(obj.textureAssetId);
      deletions.push(deleteObjectTextureAsset(obj.textureAssetId));
    }
    if (obj.delkaAssetId && !usedDelkaIds.has(obj.delkaAssetId) && !seenDelka.has(obj.delkaAssetId)) {
      seenDelka.add(obj.delkaAssetId);
      deletions.push(deleteDelkaAsset(obj.delkaAssetId));
    }
  }

  await Promise.all(deletions);
}
