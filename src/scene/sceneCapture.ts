import type * as THREE from 'three';

interface SceneCaptureParams {
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  meshMap: Map<string, THREE.Mesh>;
}

export function hideEditorHelpers(
  scene: THREE.Scene,
  meshMap: Map<string, THREE.Mesh>
): THREE.Object3D[] {
  const hidden: THREE.Object3D[] = [];
  const hideIfVisible = (obj: THREE.Object3D) => {
    if (!obj.visible) return;
    obj.visible = false;
    hidden.push(obj);
  };

  scene.traverse((obj) => {
    const tagged = obj as THREE.Object3D & {isTransformControls?: boolean};
    if (
      obj.userData.isEditorHelper ||
      obj.userData.isSelectionOutline ||
      obj.name === 'FormaSubElementOverlay' ||
      tagged.isTransformControls
    ) {
      hideIfVisible(obj);
    }
  });

  meshMap.forEach((mesh) => {
    if (!mesh.userData.isLight && !mesh.userData.isCamera) return;
    mesh.traverse((child) => {
      if (child === mesh) return;
      if ((child as THREE.Light).isLight || (child as THREE.Group).isGroup) return;
      hideIfVisible(child);
    });
  });

  return hidden;
}

function renderCleanCanvasSnapshot(
  params: SceneCaptureParams,
  renderTarget: (canvas: HTMLCanvasElement) => string | null
): string | null {
  const {scene, camera, renderer, meshMap} = params;
  const hidden = hideEditorHelpers(scene, meshMap);
  try {
    renderer.render(scene, camera);
    const srcCanvas = renderer.domElement;
    if (srcCanvas.width <= 0 || srcCanvas.height <= 0) return null;
    return renderTarget(srcCanvas);
  } catch {
    return null;
  } finally {
    for (const obj of hidden) {
      obj.visible = true;
    }
    renderer.render(scene, camera);
  }
}

export function captureCleanModelSnapshot(params: SceneCaptureParams): string | null {
  return renderCleanCanvasSnapshot(params, (srcCanvas) => {
    const maxEdge = 960;
    const scale = Math.min(1, maxEdge / Math.max(srcCanvas.width, srcCanvas.height));
    const outW = Math.max(1, Math.round(srcCanvas.width * scale));
    const outH = Math.max(1, Math.round(srcCanvas.height * scale));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(srcCanvas, 0, 0, outW, outH);
    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.86);
    outCanvas.width = 0;
    outCanvas.height = 0;
    return dataUrl;
  });
}

export function captureSceneThumbnail(params: SceneCaptureParams): string | null {
  return renderCleanCanvasSnapshot(params, (srcCanvas) => {
    const outW = 320;
    const outH = 200;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return null;

    const srcRatio = srcCanvas.width / srcCanvas.height;
    const dstRatio = outW / outH;
    let sx = 0;
    let sy = 0;
    let sw = srcCanvas.width;
    let sh = srcCanvas.height;
    if (srcRatio > dstRatio) {
      sw = Math.round(srcCanvas.height * dstRatio);
      sx = Math.round((srcCanvas.width - sw) * 0.5);
    } else if (srcRatio < dstRatio) {
      sh = Math.round(srcCanvas.width / dstRatio);
      sy = Math.round((srcCanvas.height - sh) * 0.5);
    }
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.76);
    outCanvas.width = 0;
    outCanvas.height = 0;
    return dataUrl;
  });
}
