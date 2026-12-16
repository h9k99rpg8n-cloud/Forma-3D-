import type * as THREE from 'three';
import {SceneFolderRecord, SceneGroupRecord, SelectionSubMode, TransformToolMode} from '../types/forma';
import {buildBlenderEnvironment} from './blenderEnvironment';
import {createCameraRig, createSceneCamera} from './cameraController';
import {createCutPlaneController} from './cutPlaneController';
import {createDelkaMeshPool} from './delkaFactory';
import {probeGraphicsCapabilities} from './graphicsProbe';
import {createLightRigPool} from './lightsFactory';
import {createMirrorController} from './mirrorController';
import {createPrimitiveMeshPool} from './primitivesFactory';
import {createSceneControllerActions} from './sceneControllerActions';
import {createSceneExtraControllers} from './sceneEngineExtras';
import type {MountSceneEngineParams, SceneEngineController, SceneProgressUpdate} from './sceneEngineTypes';
import {createNoopSceneController, disposeCancelledSceneSetup, getEditableSubMesh, populateInitialMeshes} from './sceneMeshSync';
import {bindSceneViewportEvents, createSceneRenderer, getSafeScenePixelRatio} from './sceneViewportSetup';
import {createSelectionController} from './selectionController';
import {createSkyController} from './skyController';
import {createSubElementController, SubElementController} from './subElementController';
import {preloadTextGeometryTools} from './textFontLoader';
import {createTransformController} from './transformController';

export type {SceneEngineController, SceneProgressUpdate};

const nextPaint = () => new Promise<void>((r) => window.requestAnimationFrame(() => r()));

export async function mountSceneEngine(params: MountSceneEngineParams): Promise<SceneEngineController> {
  const {
    container, initialObjects, initialFolders = [], initialGroups = [],
    initialSelectedObjectId, initialSky,
    initialGridVisible = true, initialCameraSensitivity = 1, initialScaleMode = 'both',
    initialCutPlaneColor = '#EF4444', initialCutPlaneOpacity = 0.34, initialMirrorStyle,
    onProgress, onCameraQuaternion, onSelectObject, onTransformLive, onTransformCommit,
    onSubSelectChange, onSubTransformLive, onSubTransformCommit, onBevelDragDelta,
    onLightPropsLive, onLightPropsCommit, onSkyAssetMissing, onContextLost, isCancelled,
  } = params;

  onProgress({progress: 15, status: 'Cargando motor 3D…'});
  const [three, orbitMod, transformMod] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/controls/TransformControls.js'),
    preloadTextGeometryTools(),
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
  let extraDragging = false;
  let activeTool: TransformToolMode = 'select';
  let currentFolders: SceneFolderRecord[] = initialFolders;
  let currentGroups: SceneGroupRecord[] = initialGroups;
  let requestRenderImpl = () => {};
  const lastEmittedQuat: [number, number, number, number] = [0, 0, 0, 1];
  let hasEmittedQuat = false;
  const requestRender = () => requestRenderImpl();

  let maxAnisotropy = 4;
  const scene = new three.Scene();
  const envHandle = buildBlenderEnvironment(three, scene, initialGridVisible);
  const primitivePool = createPrimitiveMeshPool(three, requestRender);
  const lightPool = createLightRigPool(three, requestRender);
  const delkaPool = createDelkaMeshPool(three, container, requestRender, () => maxAnisotropy);
  const {meshMap, meshList, groupMap} = populateInitialMeshes(three, scene, primitivePool, lightPool, delkaPool, initialObjects, currentFolders, currentGroups);
  const syncEnvironmentLighting = () => envHandle.setUserLightsPresent(Array.from(meshMap.values()).some((m) => Boolean(m.userData.isLight)));
  syncEnvironmentLighting();

  onProgress({progress: 85, status: 'Configurando cámara y controles…'});
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const renderer = createSceneRenderer(three, container, width, height, caps.isSoftwareGl);
  maxAnisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const camera = createSceneCamera(three, width, height);
  const skyController = createSkyController({
    three, scene, renderer,
    defaultBackground: envHandle.defaultBackground, defaultFog: envHandle.defaultFog,
    onSkyIblActive: envHandle.setSkyIblActive, onRequestRender: requestRender,
    onAssetMissing: onSkyAssetMissing, isDisposed: () => disposed,
  });
  await skyController.applySky(initialSky ?? {preset: 'none', strength: 1, rotationDeg: 0, illuminate: true});
  if (isCancelled()) {
    disposed = true;
    return disposeCancelledSceneSetup({
      container, scene, renderer, skyDispose: () => skyController.dispose(),
      delkaPool, lightPool, primitivePool, envDisposables: envHandle.disposables, meshMap, groupMap, meshList,
    });
  }

  const emitCameraQuatIfChanged = (q: [number, number, number, number]) => {
    const d = Math.abs(q[0] - lastEmittedQuat[0]) + Math.abs(q[1] - lastEmittedQuat[1]) +
      Math.abs(q[2] - lastEmittedQuat[2]) + Math.abs(q[3] - lastEmittedQuat[3]);
    if (hasEmittedQuat && d <= 0.0012) return;
    hasEmittedQuat = true;
    lastEmittedQuat.splice(0, 4, q[0], q[1], q[2], q[3]);
    onCameraQuaternion([q[0], q[1], q[2], q[3]]);
  };

  const cameraRig = createCameraRig({
    three, OrbitControlsCtor: orbitMod.OrbitControls, camera, domElement: renderer.domElement,
    width, height, enableDamping: !caps.isSoftwareGl, onRequestRender: requestRender,
  });
  cameraRig.setSensitivity(initialCameraSensitivity);

  let pageHidden = typeof document !== 'undefined' && document.hidden;
  const renderFrame = () => {
    if (disposed || pageHidden) { rafId = 0; return; }
    const keepGoing = cameraRig.updateFrame();
    renderer.render(scene, cameraRig.camera);
    emitCameraQuatIfChanged(cameraRig.getQuaternionTuple());
    rafId = keepGoing ? window.requestAnimationFrame(renderFrame) : 0;
  };
  requestRenderImpl = () => {
    if (!disposed && !pageHidden && !rafId) rafId = window.requestAnimationFrame(renderFrame);
  };
  const syncOrbitInteraction = () => cameraRig.setInteractionEnabled(sceneInteractable && !gizmoDragging && !extraDragging);

  let subElementController!: SubElementController;
  const transformController = createTransformController({
    three, TransformControlsCtor: transformMod.TransformControls,
    scene, camera, domElement: renderer.domElement, initialScaleMode,
    onDraggingChanged: (dragging) => { gizmoDragging = dragging; syncOrbitInteraction(); },
    onObjectChanged: (mesh) => {
      if (mesh.userData.isLight && typeof mesh.userData.objectId === 'string') lightPool.updateRigScaleVisuals(mesh.userData.objectId);
      if (mesh.userData.isGroup) mirrorController.syncAllVisualPoses(meshMap);
      else mirrorController.syncVisualPoseForMesh(mesh);
      selectionController.syncOutline();
    },
    onTransformLive, onTransformCommit,
    onSubDragStart: () => subElementController.handleGizmoDragStart(),
    onSubPivotChanged: (mode) => subElementController.handleGizmoPivotChange(mode),
    onSubDragEnd: (mode) => subElementController.handleGizmoDragEnd(mode),
    onRequestRender: requestRender,
  });

  const cutPlaneController = createCutPlaneController({three, scene, onRequestRender: requestRender});
  cutPlaneController.setStyle(initialCutPlaneColor, initialCutPlaneOpacity);
  const mirrorController = createMirrorController({three, scene, onRequestRender: requestRender});
  if (initialMirrorStyle) mirrorController.setStyle(initialMirrorStyle);
  mirrorController.syncActiveMirrors(initialObjects, meshMap);

  const syncTransformAttachment = () => {
    if (cutPlaneController.isActive()) {
      transformController.setModeAndTarget(activeTool === 'rotate' ? 'rotate' : 'move', cutPlaneController.getPlaneObject());
      return;
    }
    if (mirrorController.isPlacementActive()) {
      transformController.setModeAndTarget(activeTool === 'rotate' ? 'rotate' : 'move', mirrorController.getPlacementObject());
      return;
    }
    const target = subElementController.getSubMode() !== 'object'
      ? subElementController.getGizmoPivot()
      : selectionController.getSelectedMesh();
    transformController.setModeAndTarget(activeTool, target);
  };

  const selectionController = createSelectionController({
    three, camera, domElement: renderer.domElement,
    getSelectableMeshes: () => meshList,
    getGroupById: (groupId) => groupMap.get(groupId),
    isGizmoBusy: () => transformController.isInteracting() || extraControllers.isAnyExtraBusy(),
    onHighlightLight: (id, selected) => lightPool.setRigSelected(id, selected),
    onSelectChange: (objectId) => {
      subElementController.setActiveMesh(getEditableSubMesh(selectionController.getSelectedMesh()));
      syncTransformAttachment();
      onSelectObject(objectId);
    },
    onRequestRender: requestRender,
  });

  subElementController = createSubElementController({
    three, scene, camera, domElement: renderer.domElement,
    isGizmoBusy: () => transformController.isInteracting() || extraControllers.isAnyExtraBusy(),
    onSubSelectChange: (target, centroid) => onSubSelectChange?.(target, centroid),
    onSubTransformLive: (payload) => onSubTransformLive?.(payload),
    onSubTransformCommit: (payload) => onSubTransformCommit?.(payload),
    onSyncAttachment: syncTransformAttachment,
    onRequestRender: requestRender,
  });

  const extraControllers = createSceneExtraControllers({
    three, camera, domElement: renderer.domElement,
    lightPool, selectionController,
    getSubElementController: () => subElementController,
    transformController,
    onSyncOrbitInteraction: syncOrbitInteraction,
    onDraggingStateChange: (dragging) => { extraDragging = dragging; },
    onLightPropsLive, onLightPropsCommit, onBevelDragDelta, onRequestRender: requestRender,
  });

  if (initialSelectedObjectId && (meshMap.has(initialSelectedObjectId) || groupMap.has(initialSelectedObjectId))) {
    selectionController.selectById(initialSelectedObjectId);
    subElementController.setActiveMesh(getEditableSubMesh(selectionController.getSelectedMesh()));
    syncTransformAttachment();
    onSelectObject(selectionController.getSelectedId());
  }

  onProgress({progress: 100, status: 'Abriendo escena…'});
  if (!caps.isSoftwareGl) renderer.compile(scene, cameraRig.camera);
  renderer.render(scene, cameraRig.camera);
  emitCameraQuatIfChanged(cameraRig.getQuaternionTuple());

  const unbindViewportEvents = bindSceneViewportEvents({
    container, canvas: renderer.domElement,
    onResize: () => {
      if (disposed || pageHidden) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 2 || h < 2) return;
      cameraRig.resize(w, h);
      renderer.setPixelRatio(getSafeScenePixelRatio(caps.isSoftwareGl));
      renderer.setSize(w, h, false);
      requestRender();
    },
    onVisibilityChange: (hidden) => {
      pageHidden = hidden;
      if (hidden) { if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; } }
      else requestRender();
    },
    onContextLost, onRequestRender: requestRender,
  });

  const setInteractionEnabled = (enabled: boolean) => {
    if (disposed) return;
    sceneInteractable = enabled;
    syncOrbitInteraction();
    const allowPick = enabled && !cutPlaneController.isActive() && !mirrorController.isPlacementActive();
    selectionController.setEnabled(allowPick);
    subElementController.setEnabled(allowPick);
    extraControllers.setEnabled(enabled);
    transformController.setEnabled(enabled);
  };

  const setToolMode = (tool: TransformToolMode) => { if (!disposed) { activeTool = tool; syncTransformAttachment(); } };
  const setSubMode = (mode: SelectionSubMode) => {
    if (disposed) return;
    const isSub = mode !== 'object';
    selectionController.setSubModeActive(isSub);
    selectionController.setOutlineVisible(!isSub);
    subElementController.setSubMode(mode);
  };

  const actions = createSceneControllerActions({
    three, scene, camera: cameraRig.camera, renderer,
    primitivePool, lightPool, delkaPool, meshMap, meshList, groupMap,
    getHierarchyState: () => ({folders: currentFolders, groups: currentGroups}),
    setHierarchyState: (f, g) => { currentFolders = f; currentGroups = g; },
    selectionController, subElementController, cutPlaneController, mirrorController,
    setActiveToolAndSync: setToolMode, syncTransformAttachment,
    syncEnvironmentLighting, onSelectObject, onRequestRender: requestRender,
    isDisposed: () => disposed,
  });

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    unbindViewportEvents();
    cutPlaneController.dispose(); mirrorController.dispose(); extraControllers.dispose();
    subElementController.dispose(); selectionController.dispose(); transformController.dispose();
    cameraRig.dispose(); skyController.dispose(); delkaPool.dispose(); lightPool.dispose(); primitivePool.dispose();
    envHandle.disposables.forEach((res) => res.dispose());
    scene.clear(); meshMap.clear(); groupMap.clear(); meshList.length = 0;
    renderer.renderLists.dispose(); renderer.dispose();
    renderer.domElement.width = 0; renderer.domElement.height = 0;
    if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
  };

  return {
    orbitByDelta: cameraRig.orbitByDelta, alignToAxis: cameraRig.alignToAxis,
    setInteractionEnabled,
    setGridVisible: (v) => { if (!disposed) { envHandle.setGridVisible(v); requestRender(); } },
    setCameraSensitivity: (s) => { if (!disposed) cameraRig.setSensitivity(s); },
    setScaleMode: transformController.setScaleMode,
    setCutPlaneStyle: (colorHex, opacity) => !disposed && cutPlaneController.setStyle(colorHex, opacity),
    setMirrorStyle: (style) => !disposed && mirrorController.setStyle(style),
    getGraphicsInfo: () => caps, setToolMode, setSubMode,
    setSubTarget: (t) => { if (!disposed) subElementController.setSelectedTarget(t); },
    setBevelDragActive: (active) => { if (!disposed) extraControllers.setBevelDragActive(active); },
    previewSubTransform: subElementController.previewNumericSubTransform,
    commitSubTransform: subElementController.commitNumericSubTransform,
    setSky: skyController.applySky,
    ...actions, dispose,
  };
}
