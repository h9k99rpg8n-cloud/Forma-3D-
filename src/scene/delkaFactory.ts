import type * as THREE from 'three';
import {DelkaFilterId, DelkaKind, SceneObjectRecord} from '../types/forma';
import {computeDelkaPosterDimensions} from './delkaCatalog';
import {
  createDelkaPosterMaterial,
  setDelkaMaterialFilter,
  setDelkaMaterialTexelSize,
} from './delkaFilterMaterial';
import {
  createPosterFallbackTexture,
  loadDelkaPhotoTexture,
  loadDelkaVideoTexture,
} from './delkaMediaLoader';
import {
  DelkaMeshHandle,
  disposeDelkaMediaResources,
  syncDelkaVideoPlayState,
} from './delkaPlayback';

export interface DelkaMeshPool {
  createMesh: (record: SceneObjectRecord) => THREE.Mesh;
  updateMeshFromRecord: (mesh: THREE.Mesh, record: SceneObjectRecord) => void;
  setPlayback: (objectId: string, patch: {playing?: boolean; muted?: boolean}) => void;
  setFilter: (objectId: string, filter: DelkaFilterId) => void;
  syncVisibility: (mesh: THREE.Mesh, visible: boolean) => void;
  disposeMesh: (mesh: THREE.Mesh) => void;
  dispose: () => void;
}

export function createDelkaMeshPool(
  three: typeof THREE,
  gestureTarget: HTMLElement | null,
  onRequestRender: () => void,
  getMaxAnisotropy?: () => number
): DelkaMeshPool {
  let poolDisposed = false;
  const handles = new Map<string, DelkaMeshHandle>();
  const isPoolDisposed = () => poolDisposed;

  const syncPlay = (handle: DelkaMeshHandle) =>
    syncDelkaVideoPlayState({handle, gestureTarget, isPoolDisposed, onRequestRender});

  const onVisibilityChange = () => {
    if (poolDisposed) return;
    handles.forEach((handle) => {
      if (handle.kind === 'delka_3d') syncPlay(handle);
    });
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onVisibilityChange);
    window.addEventListener('pageshow', onVisibilityChange);
  }

  const bindPlaceholderForReload = (handle: DelkaMeshHandle) => {
    const fallback = createPosterFallbackTexture(three, handle.kind);
    handle.texture = fallback;
    handle.matHandle.material.map = fallback;
    handle.matHandle.material.needsUpdate = true;
    setDelkaMaterialTexelSize(handle.matHandle, 64, 64);
  };

  const attachPhotoAsset = async (handle: DelkaMeshHandle, assetId: string) => {
    const token = ++handle.loadToken;
    const loaded = await loadDelkaPhotoTexture({
      three,
      assetId,
      maxAnisotropy: getMaxAnisotropy ? getMaxAnisotropy() : 4,
      isStale: () => poolDisposed || token !== handle.loadToken,
    });
    if (!loaded) return;

    const oldTex = handle.texture;
    handle.texture = loaded.texture;
    handle.matHandle.material.map = loaded.texture;
    handle.matHandle.material.needsUpdate = true;
    setDelkaMaterialFilter(handle.matHandle, 'delka_2d', handle.matHandle.filter);
    setDelkaMaterialTexelSize(handle.matHandle, loaded.width, loaded.height);
    oldTex?.dispose();
    onRequestRender();
  };

  const attachVideoAsset = async (handle: DelkaMeshHandle, assetId: string) => {
    const token = ++handle.loadToken;
    const loaded = await loadDelkaVideoTexture({
      three,
      assetId,
      muted: handle.mutedWanted,
      isStale: () => poolDisposed || token !== handle.loadToken,
    });
    if (!loaded) return;

    const oldTex = handle.texture;
    handle.video = loaded.video;
    handle.objectUrl = loaded.objectUrl;
    handle.texture = loaded.texture;
    handle.matHandle.material.map = loaded.texture;
    handle.matHandle.material.needsUpdate = true;
    setDelkaMaterialFilter(handle.matHandle, 'delka_3d', handle.matHandle.filter);
    setDelkaMaterialTexelSize(handle.matHandle, loaded.video.videoWidth, loaded.video.videoHeight);
    oldTex?.dispose();

    syncPlay(handle);
    onRequestRender();
  };

  const applyRecordToHandle = (handle: DelkaMeshHandle, record: SceneObjectRecord) => {
    handle.mesh.name = record.name;
    handle.mesh.visible = record.visible !== false;
    handle.mesh.position.set(record.position[0], record.position[1], record.position[2]);
    const rot = record.rotation ?? [0, 0, 0];
    const scl = record.scale ?? [1, 1, 1];
    handle.mesh.rotation.set(rot[0], rot[1], rot[2]);
    handle.mesh.scale.set(scl[0], scl[1], scl[2]);

    const nextAspect = record.delkaAspect ?? 1;
    if (Math.abs(nextAspect - handle.aspect) > 0.001) {
      handle.aspect = nextAspect;
      const {width, height} = computeDelkaPosterDimensions(nextAspect);
      const oldGeo = handle.mesh.geometry;
      handle.mesh.geometry = new three.PlaneGeometry(width, height, 1, 1);
      handle.mesh.geometry.computeBoundingBox();
      handle.mesh.geometry.computeBoundingSphere();
      oldGeo.dispose();
    }

    setDelkaMaterialFilter(handle.matHandle, handle.kind, record.delkaFilter);
    handle.playingWanted = record.delkaPlaying !== false;
    handle.mutedWanted = record.delkaMuted !== false;

    if (record.delkaAssetId && record.delkaAssetId !== handle.assetId) {
      handle.assetId = record.delkaAssetId;
      disposeDelkaMediaResources(handle, gestureTarget);
      bindPlaceholderForReload(handle);
      if (handle.kind === 'delka_2d') void attachPhotoAsset(handle, record.delkaAssetId);
      else void attachVideoAsset(handle, record.delkaAssetId);
    } else if (handle.kind === 'delka_3d') {
      syncPlay(handle);
    }
  };

  const createMesh = (record: SceneObjectRecord): THREE.Mesh => {
    const kind: DelkaKind = record.kind === 'delka_3d' ? 'delka_3d' : 'delka_2d';
    const aspect = record.delkaAspect ?? 1;
    const {width, height} = computeDelkaPosterDimensions(aspect);
    const geometry = new three.PlaneGeometry(width, height, 1, 1);
    const placeholderTex = createPosterFallbackTexture(three, kind);
    const matHandle = createDelkaPosterMaterial(three, kind, placeholderTex, record.delkaFilter);

    const mesh = new three.Mesh(geometry, matHandle.material);
    mesh.name = record.name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.visible = record.visible !== false;
    mesh.userData.objectId = record.id;
    mesh.userData.kind = kind;
    mesh.userData.isDelka = true;
    mesh.userData.delkaAssetId = record.delkaAssetId;

    const handle: DelkaMeshHandle = {
      mesh, kind, matHandle, assetId: undefined, aspect, loadToken: 0,
      texture: placeholderTex, video: null, objectUrl: null, vfcId: null, rafId: null,
      lastFrameTimeMs: 0, playingWanted: record.delkaPlaying !== false,
      mutedWanted: record.delkaMuted !== false, unlockListener: null,
    };
    handles.set(record.id, handle);
    applyRecordToHandle(handle, record);
    return mesh;
  };

  const disposeMesh = (mesh: THREE.Mesh) => {
    const id = mesh.userData.objectId as string | undefined;
    if (id) {
      const handle = handles.get(id);
      if (handle) {
        handle.loadToken += 1;
        disposeDelkaMediaResources(handle, gestureTarget);
        handles.delete(id);
      }
    }
    mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[];
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat.dispose();
  };

  return {
    createMesh,
    updateMeshFromRecord(mesh: THREE.Mesh, record: SceneObjectRecord) {
      const handle = handles.get(record.id);
      if (handle) applyRecordToHandle(handle, record);
      else if (mesh) mesh.name = record.name;
    },
    setPlayback(objectId: string, patch: {playing?: boolean; muted?: boolean}) {
      const handle = handles.get(objectId);
      if (!handle || handle.kind !== 'delka_3d') return;
      if (typeof patch.playing === 'boolean') handle.playingWanted = patch.playing;
      if (typeof patch.muted === 'boolean') handle.mutedWanted = patch.muted;
      syncPlay(handle);
    },
    setFilter(objectId: string, filter: DelkaFilterId) {
      const handle = handles.get(objectId);
      if (!handle) return;
      setDelkaMaterialFilter(handle.matHandle, handle.kind, filter);
      onRequestRender();
    },
    syncVisibility(mesh: THREE.Mesh, visible: boolean) {
      const id = mesh.userData.objectId as string | undefined;
      const handle = id ? handles.get(id) : undefined;
      if (handle && handle.kind === 'delka_3d') {
        handle.mesh.visible = visible;
        syncPlay(handle);
      }
    },
    disposeMesh,
    dispose() {
      poolDisposed = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pagehide', onVisibilityChange);
        window.removeEventListener('pageshow', onVisibilityChange);
      }
      for (const handle of Array.from(handles.values())) disposeMesh(handle.mesh);
      handles.clear();
    },
  };
}
