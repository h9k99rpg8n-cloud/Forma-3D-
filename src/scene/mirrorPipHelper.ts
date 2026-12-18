import type * as THREE from 'three';
import {hideEditorHelpers} from './sceneCapture';

export interface MirrorPipRectCss {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function createMirrorPipRenderer(three: typeof THREE) {
  const mirrorCam = new three.PerspectiveCamera(42, 1, 0.08, 250);
  const box = new three.Box3();
  const center = new three.Vector3();
  const size = new three.Vector3();
  const oppositeDir = new three.Vector3();

  const renderMirrorPip = (params: {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    editorCamera: THREE.PerspectiveCamera;
    meshMap: Map<string, THREE.Mesh>;
    targetObjectId: string;
    rectCss: MirrorPipRectCss;
    canvasCssW: number;
    canvasCssH: number;
    drawW: number;
    drawH: number;
    savedViewport: THREE.Vector4;
    savedScissor: THREE.Vector4;
  }): boolean => {
    const {
      renderer, scene, editorCamera, meshMap, targetObjectId, rectCss,
      canvasCssW, canvasCssH, drawW, drawH, savedViewport, savedScissor,
    } = params;
    const targetMesh = meshMap.get(targetObjectId);
    if (!targetMesh || !targetMesh.visible) return false;

    box.setFromObject(targetMesh);
    if (box.isEmpty()) return false;
    box.getCenter(center);
    box.getSize(size);
    const radius = Math.max(0.45, size.length() * 0.5);

    oppositeDir.copy(center).sub(editorCamera.position);
    oppositeDir.y = 0;
    if (oppositeDir.lengthSq() < 1e-4) {
      oppositeDir.set(0, 0, -1);
    } else {
      oppositeDir.normalize();
    }

    const distance = Math.max(2.1, radius * 2.55);
    mirrorCam.position.set(
      center.x + oppositeDir.x * distance,
      center.y + radius * 0.42,
      center.z + oppositeDir.z * distance
    );
    mirrorCam.lookAt(center);

    const scaleX = drawW / canvasCssW;
    const scaleY = drawH / canvasCssH;
    const px = Math.max(0, Math.round(rectCss.left * scaleX));
    const pw = Math.max(8, Math.round(rectCss.width * scaleX));
    const ph = Math.max(8, Math.round(rectCss.height * scaleY));
    const py = Math.max(0, Math.round(drawH - (rectCss.top + rectCss.height) * scaleY));
    if (pw < 8 || ph < 8 || px >= drawW || py >= drawH) return false;

    const nextAspect = Math.max(0.25, pw / ph);
    if (Math.abs(mirrorCam.aspect - nextAspect) > 0.001) {
      mirrorCam.aspect = nextAspect;
      mirrorCam.updateProjectionMatrix();
    }

    renderer.getViewport(savedViewport);
    renderer.getScissor(savedScissor);
    const prevScissorTest = renderer.getScissorTest();
    const hidden = hideEditorHelpers(scene, meshMap);
    try {
      renderer.setScissorTest(true);
      renderer.setViewport(px, py, pw, ph);
      renderer.setScissor(px, py, pw, ph);
      renderer.clear(true, true, false);
      renderer.render(scene, mirrorCam);
    } finally {
      for (const obj of hidden) obj.visible = true;
      renderer.setViewport(savedViewport.x, savedViewport.y, savedViewport.z, savedViewport.w);
      renderer.setScissor(savedScissor.x, savedScissor.y, savedScissor.z, savedScissor.w);
      renderer.setScissorTest(prevScissorTest);
    }
    return true;
  };

  return {renderMirrorPip};
}
