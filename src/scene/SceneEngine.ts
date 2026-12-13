import type * as THREE from 'three';
import {SelectionSubMode, TransformToolMode} from '../types/forma';
import {buildBlenderEnvironment} from './blenderEnvironment';
import {createCameraRig, createSceneCamera} from './cameraController';
import {createCutPlaneController} from './cutPlaneController';
import {probeGraphicsCapabilities} from './graphicsProbe';
import {createLightRigPool} from './lightsFactory';
import {createPrimitiveMeshPool} from './primitivesFactory';
import {createSceneControllerActions} from './sceneControllerActions';
import type {MountSceneEngineParams, SceneEngineController, SceneProgressUpdate} from './sceneEngineTypes';
import {bindSceneViewportEvents, createNoopSceneController, createSceneRenderer, populateInitialMeshes} from './sceneMeshSync';
import {createSelectionController} from './selectionController';
import {createSkyController} from './skyController';
import {createSubElementController, SubElementController} from './subElementController';
import {createSunAngleController} from './sunAngleController';
import {createTransformController} from './transformController';

export type {SceneEngineController, SceneProgressUpdate};

const nextPaint = () => new Promise<void>((r) => window.requestAnimationFrame(() => r()));

export async function mountSceneEngine(params: MountSceneEngineParams): Promise<SceneEngineController> {
  const {
    container, initialObjects, initialSelectedObjectId, initialSky,
    initialGridVisible = true, initialCameraSensitivity = 1, initialScaleMode = 'both',
    onProgress, onCameraQuaternion, onSelectObject, onTransformLive, onTransformCommit,
    onSubSelectChange, onSubTransformLive, onSubTransformCommit,
    onLightPropsLive, onLightPropsCommit, onSkyAssetMissing, onContextLost, isCancelled,
  } = params;

  onProgress({progress: 15, status: 'Cargando motor 3D…'});
  const [three, orbitMod, transformMod] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/controls/TransformControls.js'),
  ]);
  if (isCancelled()) return createNoopSceneController();

  onProgress({progress: 40, status: 'Comprobando gráficos WebGL2…'});
  const caps = await probeGraphicsCapabilities();
  if (isCancelled()) return createNoopSceneController();
  if (!caps.webglSupported) throw new Error('Este dispositivo no tiene soporte WebGL disponible.');
  await nextPaint();
  if (isCancelled()) return createNoopSceneController();

  onProgress({progress: 65, status: 'Preparando escena y luces…'});
  let disposed = false;
  let rafId = 0;
  let sceneInteractable = true;
  let gizmoDragging = false;
  let sunWheelDragging = false;
  let activeTool: TransformToolMode = 'select';
  let requestRenderImpl = () => {};
  const lastEmittedQuat: [number, number, number, number] = [0, 0, 0, 1];
  let hasEmittedQuat = false;
  const requestRender = () => requestRenderImpl();

  const scene = new three.Scene();
  const envHandle = buildBlenderEnvironment(three, scene, initialGridVisible);
  const primitivePool = createPrimitiveMeshPool(three, requestRender);
  const lightPool = createLightRigPool(three, requestRender);
  const {meshMap, meshList} = populateInitialMeshes(scene, primitivePool, lightPool, initialObjects);
  const syncEnvironmentLighting = () =>
    envHandle.setUserLightsPresent(Array.from(meshMap.values()).some((m) => Boolean(m.userData.isLight)));
  syncEnvironmentLighting();

  onProgress({progress: 85, status: 'Configurando cámara y controles…'});
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const renderer = createSceneRenderer(three, container, width, height, caps.isSoftwareGl);
  const camera = createSceneCamera(three, width, height);
  const skyController = createSkyController({
    three, scene, renderer,
    defaultBackground: envHandle.defaultBackground,
    defaultFog: envHandle.defaultFog,
    onSkyIblActive: envHandle.setSkyIblActive,
    onRequestRender: requestRender,
    onAssetMissing: onSkyAssetMissing,
    isDisposed: () => disposed,
  });
  if (initialSky && initialSky.preset !== 'none') await skyController.applySky(initialSky);

  const emitCameraQuatIfChanged = (q: [number, number, number, number]) => {
    const d = Math.abs(q[0] - lastEmittedQuat[0]) + Math.abs(q[1] - lastEmittedQuat[1]) +
      Math.abs(q[2] - lastEmittedQuat[2]) + Math.abs(q[3] - lastEmittedQuat[3]);
    if (hasEmittedQuat && d <= 0.0008) return;
    hasEmittedQuat = true;
    lastEmittedQuat[0] = q[0]; lastEmittedQuat[1] = q[1]; lastEmittedQuat[2] = q[2]; lastEmittedQuat[3] = q[3];
    onCameraQuaternion([q[0], q[1], q[2], q[3]]);
  };

  const cameraRig = createCameraRig({
    three, OrbitControlsCtor: orbitMod.OrbitControls, camera, domElement: renderer.domElement,
    width, height, enableDamping: !caps.isSoftwareGl, onRequestRender: requestRender,
  });
  cameraRig.setSensitivity(initialCameraSensitivity);

  const renderFrame = () => {
    if (disposed) return;
    const keepGoing = cameraRig.updateFrame();
    renderer.render(scene, cameraRig.camera);
    emitCameraQuatIfChanged(cameraRig.getQuaternionTuple());
    rafId = keepGoing ? window.requestAnimationFrame(renderFrame) : 0;
  };
  requestRenderImpl = () => { if (!disposed && !rafId) rafId = window.requestAnimationFrame(renderFrame); };
  const syncOrbitInteraction = () => cameraRig.setInteractionEnabled(sceneInteractable && !gizmoDragging && !sunWheelDragging);

  let subElementController!: SubElementController;
  const transformController = createTransformController({
    three,
    TransformControlsCtor: transformMod.TransformControls,
    scene, camera, domElement: renderer.domElement, initialScaleMode,
    onDraggingChanged: (dragging) => {
      gizmoDragging = dragging;
      syncOrbitInteraction();
    },
    onObjectChanged: (mesh) => {
      if (mesh.userData.isLight && typeof mesh.userData.objectId === 'string') {
        lightPool.updateRigScaleVisuals(mesh.userData.objectId);
      }
      selectionController.syncOutline();
    },
    onTransformLive,
    onTransformCommit,
    onSubDragStart: () => subElementController.handleGizmoDragStart(),
    onSubPivotChanged: (mode) => subElementController.handleGizmoPivotChange(mode),
    onSubDragEnd: (mode) => subElementController.handleGizmoDragEnd(mode),
    onRequestRender: requestRender,
  });

  const cutPlaneController = createCutPlaneController({three, scene, onRequestRender: requestRender});

  const syncTransformAttachment = () => {
    if (cutPlaneController.isActive()) {
      const planeTool = activeTool === 'rotate' ? 'rotate' : 'move';
      transformController.setModeAndTarget(planeTool, cutPlaneController.getPlaneObject());
      return;
    }
    const inSubMode = subElementController.getSubMode() !== 'object';
    const target = inSubMode
      ? subElementController.getGizmoPivot()
      : selectionController.getSelectedMesh();
    transformController.setModeAndTarget(activeTool, target);
  };

  const selectionController = createSelectionController({
    three, camera, domElement: renderer.domElement,
    getSelectableMeshes: () => meshList,
    isGizmoBusy: () => transformController.isInteracting() || sunAngleController.isDragging(),
    onHighlightLight: (id, selected) => lightPool.setRigSelected(id, selected),
    onSelectChange: (objectId) => {
      subElementController.setActiveMesh(selectionController.getSelectedMesh());
      syncTransformAttachment();
      onSelectObject(objectId);
    },
    onRequestRender: requestRender,
  });

  subElementController = createSubElementController({
    three, scene, camera, domElement: renderer.domElement,
    isGizmoBusy: () => transformController.isInteracting() || sunAngleController.isDragging(),
    onSubSelectChange: (target, centroid) => onSubSelectChange?.(target, centroid),
    onSubTransformLive: (payload) => onSubTransformLive?.(payload),
    onSubTransformCommit: (payload) => onSubTransformCommit?.(payload),
    onSyncAttachment: syncTransformAttachment,
    onRequestRender: requestRender,
  });

  const sunAngleController = createSunAngleController({
    three, camera, domElement: renderer.domElement,
    getSelectedLightId: () => selectionController.getSelectedId(),
    getSunAngleHandles: () => lightPool.getSunAngleHandles(),
    getSunAngleValue: (id) => lightPool.getSunAngleValue(id),
    isTransformGizmoBusy: () => transformController.isInteracting(),
    onDraggingChanged: (dragging) => {
      sunWheelDragging = dragging;
      syncOrbitInteraction();
      transformController.setEnabled(sceneInteractable && !dragging);
    },
    onSunAngleLive: (id, sunAngle) => {
      lightPool.updateRigLiveProps(id, {sunAngle});
      onLightPropsLive?.(id, {sunAngle});
      requestRender();
    },
    onSunAngleCommit: (id, sunAngle) => {
      lightPool.updateRigLiveProps(id, {sunAngle});
      onLightPropsCommit?.(id, {sunAngle});
      requestRender();
    },
  });

  if (initialSelectedObjectId) {
    const initialMesh = meshMap.get(initialSelectedObjectId);
    if (initialMesh && initialMesh.visible) {
      selectionController.selectById(initialSelectedObjectId);
      subElementController.setActiveMesh(selectionController.getSelectedMesh());
      syncTransformAttachment();
      onSelectObject(initialSelectedObjectId);
    }
  }

  onProgress({progress: 100, status: 'Abriendo escena…'});
  if (!caps.isSoftwareGl) renderer.compile(scene, cameraRig.camera);
  renderer.render(scene, cameraRig.camera);
  emitCameraQuatIfChanged(cameraRig.getQuaternionTuple());

  const unbindViewportEvents = bindSceneViewportEvents({
    container,
    canvas: renderer.domElement,
    onResize: () => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      cameraRig.resize(w, h);
      renderer.setPixelRatio(
        caps.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(w, h, false);
      requestRender();
    },
    onContextLost,
    onRequestRender: requestRender,
  });

  const setInteractionEnabled = (enabled: boolean) => {
    if (disposed) return;
    sceneInteractable = enabled;
    syncOrbitInteraction();
    selectionController.setEnabled(enabled && !cutPlaneController.isActive());
    subElementController.setEnabled(enabled && !cutPlaneController.isActive());
    sunAngleController.setEnabled(enabled);
    transformController.setEnabled(enabled);
  };

  const setGridVisible = (v: boolean) => { if (!disposed) { envHandle.setGridVisible(v); requestRender(); } };
  const setCameraSensitivity = (s: number) => { if (!disposed) cameraRig.setSensitivity(s); };
  const setToolMode = (tool: TransformToolMode) => { if (!disposed) { activeTool = tool; syncTransformAttachment(); } };
  const setSubMode = (mode: SelectionSubMode) => {
    if (disposed) return;
    const isSub = mode !== 'object';
    selectionController.setSubModeActive(isSub);
    selectionController.setOutlineVisible(!isSub);
    subElementController.setSubMode(mode);
  };
  const setSubTarget = (target: Parameters<SubElementController['setSelectedTarget']>[0]) => {
    if (!disposed) subElementController.setSelectedTarget(target);
  };

  const actions = createSceneControllerActions({
    three, scene, camera: cameraRig.camera, renderer,
    primitivePool, lightPool, meshMap, meshList,
    selectionController, subElementController, cutPlaneController,
    setActiveToolAndSync: setToolMode, syncTransformAttachment,
    syncEnvironmentLighting, onSelectObject, onRequestRender: requestRender,
    isDisposed: () => disposed,
  });

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    unbindViewportEvents();
    cutPlaneController.dispose();
    sunAngleController.dispose();
    subElementController.dispose();
    selectionController.dispose();
    transformController.dispose();
    cameraRig.dispose();
    skyController.dispose();
    lightPool.dispose();
    primitivePool.dispose();
    envHandle.disposables.forEach((res) => res.dispose());
    scene.clear();
    meshMap.clear();
    meshList.length = 0;
    renderer.renderLists.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
  };

  return {
    orbitByDelta: cameraRig.orbitByDelta, alignToAxis: cameraRig.alignToAxis,
    setInteractionEnabled, setGridVisible, setCameraSensitivity,
    setScaleMode: transformController.setScaleMode,
    getGraphicsInfo: () => caps, setToolMode, setSubMode, setSubTarget,
    previewSubTransform: subElementController.previewNumericSubTransform,
    commitSubTransform: subElementController.commitNumericSubTransform,
    setSky: skyController.applySky,
    ...actions, dispose,
  };
}
