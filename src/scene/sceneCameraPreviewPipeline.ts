import type * as THREE from 'three';
import {DelkaFilterId} from '../types/forma';
import {createCameraFilterPass} from './cameraFilterPass';
import {CameraRigPool} from './cameraRigFactory';
import {createMirrorPipRenderer, MirrorPipRectCss} from './mirrorPipHelper';
import {DEFAULT_CAMERA_FOV} from './sceneCameraCatalog';
import {hideEditorHelpers} from './sceneCapture';
import {SelectionController} from './selectionController';

export interface CameraPipRectCss {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SceneCameraPreviewPipeline {
  setPreview: (active: boolean, cameraId?: string | null) => void;
  setPip: (enabled: boolean, rectCss: CameraPipRectCss | null, cameraId?: string | null) => void;
  setMirrorPip: (
    enabled: boolean,
    rectCss: MirrorPipRectCss | null,
    targetObjectId?: string | null
  ) => void;
  isPreviewActive: () => boolean;
  renderViewport: (params: {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    editorCamera: THREE.PerspectiveCamera;
    meshMap: Map<string, THREE.Mesh>;
    canvasCssW: number;
    canvasCssH: number;
    nowMs: number;
  }) => boolean;
  dispose: () => void;
}

function isChainVisible(obj: THREE.Object3D | null): boolean {
  let curr = obj;
  while (curr) {
    if (!curr.visible) return false;
    curr = curr.parent;
  }
  return true;
}

export function createSceneCameraPreviewPipeline(params: {
  three: typeof THREE;
  cameraPool: CameraRigPool;
  selectionController: SelectionController;
}): SceneCameraPreviewPipeline {
  const {three, cameraPool, selectionController} = params;
  const previewCam = new three.PerspectiveCamera(DEFAULT_CAMERA_FOV, 1, 0.1, 300);
  const filterPass = createCameraFilterPass(three);
  const mirrorPip = createMirrorPipRenderer(three);
  const scratchPos = new three.Vector3();
  const scratchQuat = new three.Quaternion();
  const scratchScale = new three.Vector3();
  const savedViewport = new three.Vector4();
  const savedScissor = new three.Vector4();

  let previewActive = false;
  let previewCameraId: string | null = null;
  let pipEnabled = false;
  let pipCameraId: string | null = null;
  let pipRectCss: CameraPipRectCss | null = null;
  let mirrorPipEnabled = false;
  let mirrorTargetObjectId: string | null = null;
  let mirrorRectCss: MirrorPipRectCss | null = null;
  const startTimeMs = performance.now();

  const resolveCameraId = (preferredId: string | null): string | null => {
    if (preferredId) {
      const m = cameraPool.getCameraMeshById(preferredId);
      if (m && isChainVisible(m)) return preferredId;
    }
    const selMesh = selectionController.getSelectedMesh();
    if (selMesh?.userData.isCamera && isChainVisible(selMesh)) {
      return String(selMesh.userData.objectId ?? '');
    }
    const firstId = cameraPool.getFirstVisibleCameraId();
    if (firstId) {
      const m = cameraPool.getCameraMeshById(firstId);
      if (m && isChainVisible(m)) return firstId;
    }
    return null;
  };

  const syncCameraTransform = (camId: string, aspect: number): boolean => {
    const mesh = cameraPool.getCameraMeshById(camId);
    if (!mesh || !isChainVisible(mesh)) return false;
    mesh.updateWorldMatrix(true, false);
    mesh.matrixWorld.decompose(scratchPos, scratchQuat, scratchScale);
    previewCam.position.copy(scratchPos);
    previewCam.quaternion.copy(scratchQuat);
    const nextAspect = Math.max(0.2, aspect);
    if (Math.abs(previewCam.aspect - nextAspect) > 0.001) {
      previewCam.aspect = nextAspect;
      previewCam.updateProjectionMatrix();
    }
    return true;
  };

  const renderThroughSceneCamera = (args: {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    meshMap: Map<string, THREE.Mesh>;
    camId: string;
    pixelW: number;
    pixelH: number;
    nowMs: number;
    viewport?: {x: number; y: number; w: number; h: number};
  }): DelkaFilterId => {
    const {renderer, scene, meshMap, camId, pixelW, pixelH, nowMs, viewport} = args;
    const filter = cameraPool.getRigFilter(camId);
    const hidden = hideEditorHelpers(scene, meshMap);
    try {
      if (filter === 'none') {
        if (viewport) {
          renderer.setScissorTest(true);
          renderer.setViewport(viewport.x, viewport.y, viewport.w, viewport.h);
          renderer.setScissor(viewport.x, viewport.y, viewport.w, viewport.h);
          renderer.clear(true, true, false);
        }
        renderer.render(scene, previewCam);
        if (viewport) renderer.setScissorTest(false);
      } else {
        filterPass.renderWithFilter({
          renderer,
          scene,
          camera: previewCam,
          pixelW,
          pixelH,
          filter,
          elapsedSec: (nowMs - startTimeMs) / 1000,
          viewport,
        });
      }
    } finally {
      for (const obj of hidden) obj.visible = true;
    }
    return filter;
  };

  const renderViewport: SceneCameraPreviewPipeline['renderViewport'] = ({
    renderer, scene, editorCamera, meshMap, canvasCssW, canvasCssH, nowMs,
  }) => {
    const drawW = Math.max(1, renderer.domElement.width);
    const drawH = Math.max(1, renderer.domElement.height);

    if (previewActive) {
      const targetId = resolveCameraId(previewCameraId);
      if (targetId && syncCameraTransform(targetId, canvasCssW / Math.max(1, canvasCssH))) {
        const filter = renderThroughSceneCamera({
          renderer, scene, meshMap, camId: targetId,
          pixelW: drawW, pixelH: drawH, nowMs,
        });
        return filter === 'distort';
      }
    }

    renderer.render(scene, editorCamera);

    let distortActive = false;
    if (pipEnabled && pipRectCss && canvasCssW >= 2 && canvasCssH >= 2) {
      const pipTargetId = resolveCameraId(pipCameraId);
      if (pipTargetId) {
        const scaleX = drawW / canvasCssW;
        const scaleY = drawH / canvasCssH;
        const px = Math.max(0, Math.round(pipRectCss.left * scaleX));
        const pw = Math.max(8, Math.round(pipRectCss.width * scaleX));
        const ph = Math.max(8, Math.round(pipRectCss.height * scaleY));
        const py = Math.max(0, Math.round(drawH - (pipRectCss.top + pipRectCss.height) * scaleY));
        if (pw >= 8 && ph >= 8 && px < drawW && py < drawH && syncCameraTransform(pipTargetId, pw / ph)) {
          renderer.getViewport(savedViewport);
          renderer.getScissor(savedScissor);
          const prevScissorTest = renderer.getScissorTest();
          try {
            const filter = renderThroughSceneCamera({
              renderer, scene, meshMap, camId: pipTargetId,
              pixelW: pw, pixelH: ph, nowMs,
              viewport: {x: px, y: py, w: pw, h: ph},
            });
            distortActive = filter === 'distort';
          } finally {
            renderer.setViewport(savedViewport.x, savedViewport.y, savedViewport.z, savedViewport.w);
            renderer.setScissor(savedScissor.x, savedScissor.y, savedScissor.z, savedScissor.w);
            renderer.setScissorTest(prevScissorTest);
          }
        }
      }
    }

    if (mirrorPipEnabled && mirrorRectCss && mirrorTargetObjectId && canvasCssW >= 2 && canvasCssH >= 2) {
      mirrorPip.renderMirrorPip({
        renderer,
        scene,
        editorCamera,
        meshMap,
        targetObjectId: mirrorTargetObjectId,
        rectCss: mirrorRectCss,
        canvasCssW,
        canvasCssH,
        drawW,
        drawH,
        savedViewport,
        savedScissor,
      });
    }
    return distortActive;
  };

  return {
    setPreview: (active, cameraId) => {
      previewActive = active;
      previewCameraId = cameraId ?? null;
    },
    setPip: (enabled, rectCss, cameraId) => {
      pipEnabled = enabled;
      pipRectCss = rectCss;
      pipCameraId = cameraId ?? null;
    },
    setMirrorPip: (enabled, rectCss, targetObjectId) => {
      mirrorPipEnabled = enabled;
      mirrorRectCss = rectCss;
      mirrorTargetObjectId = targetObjectId ?? null;
    },
    isPreviewActive: () => previewActive,
    renderViewport,
    dispose: () => filterPass.dispose(),
  };
}
