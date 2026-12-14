import type * as THREE from 'three';
import {loadDelkaAssetBlob} from '../storage/delkaAssetStore';
import {DelkaKind} from '../types/forma';

export type VideoWithVfc = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (id: number) => void;
};

export function createPosterFallbackTexture(
  three: typeof THREE,
  kind: DelkaKind
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = kind === 'delka_3d' ? '#171E2E' : '#1A2029';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = kind === 'delka_3d' ? '#38BDF8' : '#A78BFA';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 56, 56);
  }
  const tex = new three.CanvasTexture(canvas);
  tex.colorSpace = three.SRGBColorSpace;
  tex.minFilter = three.LinearFilter;
  tex.magFilter = three.LinearFilter;
  return tex;
}

export async function loadDelkaPhotoTexture(params: {
  three: typeof THREE;
  assetId: string;
  maxAnisotropy?: number;
  isStale: () => boolean;
}): Promise<{texture: THREE.Texture; width: number; height: number} | null> {
  const {three, assetId, maxAnisotropy = 4, isStale} = params;
  const loaded = await loadDelkaAssetBlob(assetId, 'delka_2d');
  if (isStale() || !loaded) return null;

  const url = URL.createObjectURL(loaded.blob);
  const img = new Image();
  img.decoding = 'async';
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('No se pudo cargar la foto del Delka 2D.'));
      img.src = url;
    });
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }

  if (isStale()) {
    URL.revokeObjectURL(url);
    return null;
  }

  const natW = img.naturalWidth || img.width || 512;
  const natH = img.naturalHeight || img.height || 512;
  const maxDim = 1280;
  let source: HTMLCanvasElement | HTMLImageElement = img;
  if (natW > maxDim || natH > maxDim) {
    const scale = maxDim / Math.max(natW, natH);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.round(natW * scale));
    canvas.height = Math.max(2, Math.round(natH * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      source = canvas;
    }
  }

  const texture = new three.Texture(source);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = Math.max(1, Math.min(4, Math.floor(maxAnisotropy)));
  texture.minFilter = three.LinearMipmapLinearFilter;
  texture.magFilter = three.LinearFilter;
  texture.needsUpdate = true;
  URL.revokeObjectURL(url);
  return {
    texture,
    width: natW,
    height: natH,
  };
}

export async function loadDelkaVideoTexture(params: {
  three: typeof THREE;
  assetId: string;
  muted: boolean;
  isStale: () => boolean;
}): Promise<{
  video: VideoWithVfc;
  objectUrl: string;
  texture: THREE.VideoTexture;
} | null> {
  const {three, assetId, muted, isStale} = params;
  const loaded = await loadDelkaAssetBlob(assetId, 'delka_3d');
  if (isStale() || !loaded) return null;

  const url = URL.createObjectURL(loaded.blob);
  const video = document.createElement('video') as VideoWithVfc;
  video.src = url;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', 'true');
  video.setAttribute('webkit-playsinline', 'true');
  video.muted = muted;
  video.defaultMuted = muted;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';

  try {
    await new Promise<void>((resolve, reject) => {
      let timerId: number | null = null;
      const cleanup = () => {
        if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
        }
        video.removeEventListener('loadeddata', onReady);
        video.removeEventListener('error', onErr);
      };
      const onReady = () => { cleanup(); resolve(); };
      const onErr = () => { cleanup(); reject(new Error('Error cargando video Delka 3D.')); };
      if (video.readyState >= 2) {
        resolve();
        return;
      }
      timerId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Tiempo de espera agotado cargando video Delka 3D.'));
      }, 12000);
      video.addEventListener('loadeddata', onReady, {once: true});
      video.addEventListener('error', onErr, {once: true});
      video.load();
    });
  } catch {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // Ignore cleanup error
    }
    URL.revokeObjectURL(url);
    return null;
  }

  if (isStale()) {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // Ignore cleanup error
    }
    URL.revokeObjectURL(url);
    return null;
  }

  const texture = new three.VideoTexture(video);
  texture.colorSpace = three.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = three.LinearFilter;
  texture.magFilter = three.LinearFilter;
  texture.needsUpdate = true;
  return {video, objectUrl: url, texture};
}
