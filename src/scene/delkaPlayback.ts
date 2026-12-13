import type * as THREE from 'three';
import {DelkaKind} from '../types/forma';
import {DelkaPosterMaterialHandle} from './delkaFilterMaterial';
import {VideoWithVfc} from './delkaMediaLoader';

export interface DelkaMeshHandle {
  mesh: THREE.Mesh;
  kind: DelkaKind;
  matHandle: DelkaPosterMaterialHandle;
  assetId?: string;
  aspect: number;
  loadToken: number;
  texture: THREE.Texture | null;
  video: VideoWithVfc | null;
  objectUrl: string | null;
  vfcId: number | null;
  rafId: number | null;
  lastFrameTimeMs: number;
  playingWanted: boolean;
  mutedWanted: boolean;
  unlockListener: (() => void) | null;
}

export function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

export function canPlayDelkaVideo(handle: DelkaMeshHandle): boolean {
  return handle.playingWanted && handle.mesh.visible && !isDocumentHidden();
}

export function stopDelkaVideoLoop(handle: DelkaMeshHandle): void {
  if (handle.vfcId !== null && handle.video?.cancelVideoFrameCallback) {
    handle.video.cancelVideoFrameCallback(handle.vfcId);
  }
  handle.vfcId = null;
  if (handle.rafId !== null) {
    window.cancelAnimationFrame(handle.rafId);
    handle.rafId = null;
  }
}

export function removeDelkaGestureUnlock(
  handle: DelkaMeshHandle,
  gestureTarget: HTMLElement | null
): void {
  if (!handle.unlockListener || !gestureTarget) return;
  gestureTarget.removeEventListener('pointerdown', handle.unlockListener);
  gestureTarget.removeEventListener('touchstart', handle.unlockListener);
  handle.unlockListener = null;
}

export function scheduleDelkaVideoFrames(params: {
  handle: DelkaMeshHandle;
  isPoolDisposed: () => boolean;
  onRequestRender: () => void;
}): void {
  const {handle, isPoolDisposed, onRequestRender} = params;
  if (!handle.video || isPoolDisposed()) return;
  stopDelkaVideoLoop(handle);
  if (!canPlayDelkaVideo(handle)) return;
  handle.lastFrameTimeMs = performance.now();

  const queueNext = () => {
    if (handle.video?.requestVideoFrameCallback) {
      handle.vfcId = handle.video.requestVideoFrameCallback(tickFrame);
    } else {
      handle.rafId = window.requestAnimationFrame(tickFrame);
    }
  };
  const tickFrame = () => {
    if (isPoolDisposed() || !handle.video || !canPlayDelkaVideo(handle)) {
      stopDelkaVideoLoop(handle);
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - handle.lastFrameTimeMs) / 1000));
    handle.lastFrameTimeMs = now;
    if (handle.matHandle.filter === 'distort') {
      handle.matHandle.uniforms.uTime.value += dt;
    }
    if (handle.texture && handle.video.readyState >= 2) {
      handle.texture.needsUpdate = true;
      onRequestRender();
    }
    queueNext();
  };
  queueNext();
}

export function syncDelkaVideoPlayState(params: {
  handle: DelkaMeshHandle;
  gestureTarget: HTMLElement | null;
  isPoolDisposed: () => boolean;
  onRequestRender: () => void;
}): void {
  const {handle, gestureTarget, isPoolDisposed, onRequestRender} = params;
  const video = handle.video;
  if (!video) return;
  video.muted = handle.mutedWanted;
  video.defaultMuted = handle.mutedWanted;

  if (canPlayDelkaVideo(handle)) {
    const attempt = video.play();
    scheduleDelkaVideoFrames({handle, isPoolDisposed, onRequestRender});
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(() => {
        if (isPoolDisposed() || handle.unlockListener || !gestureTarget) return;
        const retry = () => {
          removeDelkaGestureUnlock(handle, gestureTarget);
          if (!isPoolDisposed() && handle.video && canPlayDelkaVideo(handle)) {
            void handle.video.play().catch(() => {});
            scheduleDelkaVideoFrames({handle, isPoolDisposed, onRequestRender});
          }
        };
        handle.unlockListener = retry;
        gestureTarget.addEventListener('pointerdown', retry, {once: true, passive: true});
        gestureTarget.addEventListener('touchstart', retry, {once: true, passive: true});
      });
    }
  } else {
    stopDelkaVideoLoop(handle);
    if (!video.paused) video.pause();
    onRequestRender();
  }
}

export function disposeDelkaMediaResources(
  handle: DelkaMeshHandle,
  gestureTarget: HTMLElement | null
): void {
  stopDelkaVideoLoop(handle);
  removeDelkaGestureUnlock(handle, gestureTarget);
  if (handle.video) {
    try {
      handle.video.pause();
      handle.video.removeAttribute('src');
      handle.video.load();
    } catch {
      // Ignore Safari cleanup error
    }
    handle.video = null;
  }
  if (handle.objectUrl) {
    URL.revokeObjectURL(handle.objectUrl);
    handle.objectUrl = null;
  }
  if (handle.texture) {
    handle.texture.dispose();
    handle.texture = null;
  }
}
