import type * as THREE from 'three';
import {createSceneAnimationDriver} from '../animation/sceneAnimationDriver';
import {createBoneSceneController, type BoneSceneController} from '../bones/boneSceneController';
import {SceneFolderRecord, SceneGroupRecord, SelectionSubMode, TransformToolMode} from '../types/forma';
import {buildBlenderEnvironment} from './blenderEnvironment';
import {createCameraRig, createSceneCamera} from './cameraController';
import {createCameraRigPool} from './cameraRigFactory';
import {createCutPlaneController} from './cutPlaneController';
import {createDelkaMeshPool} from './delkaFactory';
import {probeGraphicsCapabilities} from './graphicsProbe';
import {createLightRigPool} from './lightsFactory';
import {createMirrorController} from './mirrorController';
import {createPrimitiveMeshPool} from './primitivesFactory';
import {createSceneCameraPreviewPipeline} from './sceneCameraPreviewPipeline';
import {createSceneControllerActions} from './sceneControllerActions';
import {createSceneExtraControllers} from './sceneEngineExtras';
import {applySceneInteractionGates, createCameraQuatEmitter, disposeMountedSceneEngine, resetSceneInteractions, resolveSceneTransformTarget} from './sceneEngineLifecycle';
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
    initialSelectionOutline, initialShowGizmos = true, initialGizmoSize = 0.95, optimizedMode = false,
    onProgress, onCameraQuaternion, onSelectObject, onTransformLive, onTransformCommit,
    onSubSelectChange, onSubTransformLive, onSubTransformCommit, onBevelDragDelta,
    onLightPropsLive, onLightPropsCommit, onSkyAssetMissing,
    onSelectBone, onBoneRestLive, onBoneRestCommit, onBoneAnimLive, onBoneAnimCommit,
    onContextLost, isCancelled,
  } = params;

  onProgress({progress: 15, status: 'Cargando motor Three.js y fuentes 3D…'});
  const [three, orbitMod, transformMod] = await Promise.all([
    import('three'), import('three/addons/controls/OrbitControls.js'),
    import('three/addons/controls/TransformControls.js'), preloadTextGeometryTools(),
  ]);
  if (isCancelled()) return createNoopSceneController();

  onProgress({progress: 38, status: 'Verificando gráficos WebGL2…'});
  const caps = await probeGraphicsCapabilities();
  if (isCancelled()) return createNoopSceneController();
  if (!caps.webglSupported) throw new Error('Este dispositivo no tiene soporte WebGL disponible.');
  await nextPaint();
  if (isCancelled()) return createNoopSceneController();

  const objProgressLabel = initialObjects.length > 0
    ? `Cargando ${initialObjects.length} ${initialObjects.length === 1 ? 'objeto' : 'objetos'} de la escena…`
    : 'Preparando escena vacía e iluminación…';
  onProgress({progress: 58, status: objProgressLabel});
  let disposed = false, rafId = 0, sceneInteractable = true, gizmoDragging = false, extraDragging = false;
  let activeTool: TransformToolMode = 'select';
  let currentFolders: SceneFolderRecord[] = initialFolders, currentGroups: SceneGroupRecord[] = initialGroups;
  let requestRenderImpl = () => {}; const requestRender = () => requestRenderImpl();
  let maxAnisotropy = 4;
  const scene = new three.Scene();
  const envHandle = buildBlenderEnvironment(three, scene, initialGridVisible);
  const primitivePool = createPrimitiveMeshPool(three, requestRender);
  const lightPool = createLightRigPool(three, requestRender);
  const cameraPool = createCameraRigPool(three, requestRender);
  const delkaPool = createDelkaMeshPool(three, container, requestRender, () => maxAnisotropy);
  const {meshMap, meshList, groupMap} = populateInitialMeshes(three, scene, primitivePool, lightPool, cameraPool, delkaPool, initialObjects, currentFolders, currentGroups);
  const syncEnvironmentLighting = () => envHandle.setUserLightsPresent(Array.from(meshMap.values()).some((m) => Boolean(m.userData.isLight)));
  syncEnvironmentLighting();

  onProgress({progress: 74, status: `Configurando renderizador${optimizedMode ? ' (modo optimizado)' : ''}…`});
  const width = Math.max(container.clientWidth, 1), height = Math.max(container.clientHeight, 1);
  const renderer = createSceneRenderer(three, container, width, height, caps.isSoftwareGl, optimizedMode);
  maxAnisotropy = optimizedMode ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const camera = createSceneCamera(three, width, height);
  onProgress({progress: 84, status: 'Aplicando cielo y entorno ambiental…'});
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
      delkaPool, cameraPool, lightPool, primitivePool, envDisposables: envHandle.disposables, meshMap, groupMap, meshList,
    });
  }

  const emitCameraQuatIfChanged = createCameraQuatEmitter(onCameraQuaternion);

  const cameraRig = createCameraRig({
    three, OrbitControlsCtor: orbitMod.OrbitControls, camera, domElement: renderer.domElement,
    width, height, enableDamping: !caps.isSoftwareGl && !optimizedMode, onRequestRender: requestRender,
  });
  cameraRig.setSensitivity(initialCameraSensitivity);

  let pageHidden = typeof document !== 'undefined' && document.hidden;
  let stepAnimFrame = (_nowMs: number) => false;
  let cameraPipeline!: ReturnType<typeof createSceneCameraPreviewPipeline>;
  const renderFrame = () => {
    if (disposed || pageHidden) { rafId = 0; return; }
    const nowMs = performance.now();
    const animBusy = stepAnimFrame(nowMs);
    const fxBusy = cameraPipeline.renderViewport({
      renderer, scene, editorCamera: cameraRig.camera, meshMap,
      canvasCssW: container.clientWidth, canvasCssH: container.clientHeight, nowMs,
    });
    const keepGoing = cameraRig.updateFrame() || animBusy || fxBusy;
    emitCameraQuatIfChanged(cameraRig.getQuaternionTuple());
    rafId = keepGoing ? window.requestAnimationFrame(renderFrame) : 0;
  };
  requestRenderImpl = () => { if (!disposed && !pageHidden && !rafId) rafId = window.requestAnimationFrame(renderFrame); };
  const syncOrbitInteraction = () => cameraRig.setInteractionEnabled(
    sceneInteractable && !cameraPipeline.isPreviewActive() && !gizmoDragging && !extraDragging
  );

  let subElementController!: SubElementController;
  let boneController!: BoneSceneController;
  const transformController = createTransformController({
    three, TransformControlsCtor: transformMod.TransformControls,
    scene, camera, domElement: renderer.domElement,
    initialScaleMode, initialGizmosVisible: initialShowGizmos, initialGizmoSize,
    onDraggingChanged: (dragging) => { gizmoDragging = dragging; syncOrbitInteraction(); },
    onObjectChanged: (mesh) => {
      const oid = typeof mesh.userData.objectId === 'string' ? mesh.userData.objectId : '';
      if (mesh.userData.isLight && oid) lightPool.updateRigScaleVisuals(oid);
      else if (mesh.userData.isCamera && oid) cameraPool.updateRigScaleVisuals(oid);
      if (mesh.userData.isGroup) mirrorController.syncAllVisualPoses(meshMap);
      else mirrorController.syncVisualPoseForMesh(mesh);
      boneController.syncVisualPoses();
      selectionController.syncOutline();
    },
    onTransformLive, onTransformCommit,
    onSubDragStart: () => subElementController.handleGizmoDragStart(),
    onSubPivotChanged: (mode) => subElementController.handleGizmoPivotChange(mode),
    onSubDragEnd: (mode) => subElementController.handleGizmoDragEnd(mode),
    onBoneDragStart: () => boneController.handleGizmoDragStart(),
    onBonePivotChanged: (mode) => boneController.handleGizmoPivotChange(mode),
    onBoneDragEnd: () => boneController.handleGizmoDragEnd(),
    onRequestRender: requestRender,
  });

  const cutPlaneController = createCutPlaneController({three, scene, onRequestRender: requestRender});
  cutPlaneController.setStyle(initialCutPlaneColor, initialCutPlaneOpacity);
  const mirrorController = createMirrorController({three, scene, onRequestRender: requestRender});
  if (initialMirrorStyle) mirrorController.setStyle(initialMirrorStyle);
  mirrorController.syncActiveMirrors(initialObjects, meshMap);

  const syncTransformAttachment = () => {
    const resolved = resolveSceneTransformTarget({
      activeTool,
      cutActive: cutPlaneController.isActive(),
      cutObj: cutPlaneController.getPlaneObject(),
      mirrorActive: mirrorController.isPlacementActive(),
      mirrorObj: mirrorController.getPlacementObject(),
      bonePivot: boneController.getGizmoPivot(),
      subActive: subElementController.getSubMode() !== 'object',
      subPivot: subElementController.getGizmoPivot(),
      selectedMesh: selectionController.getSelectedMesh(),
    });
    transformController.setModeAndTarget(resolved.mode, resolved.target);
  };

  const selectionController = createSelectionController({
    three, camera, domElement: renderer.domElement,
    getSelectableMeshes: () => meshList,
    getGroupById: (groupId) => groupMap.get(groupId),
    isGizmoBusy: () => transformController.isInteracting() || extraControllers.isAnyExtraBusy(),
    onHighlightLight: (id, selected) => { lightPool.setRigSelected(id, selected); cameraPool.setRigSelected(id, selected); },
    onTryPickExtra: (raycaster) => Boolean(boneController.tryPickBone(raycaster)),
    onSelectChange: (objectId) => {
      subElementController.setActiveMesh(getEditableSubMesh(selectionController.getSelectedMesh()));
      syncTransformAttachment();
      onSelectObject(objectId);
    },
    onRequestRender: requestRender,
  });
  if (initialSelectionOutline) selectionController.setOutlineStyle(initialSelectionOutline);
  boneController = createBoneSceneController({
    three, scene, meshMap, selectionController, onSelectBone: (oid, bid) => onSelectBone?.(oid, bid),
    onBoneRestLive, onBoneRestCommit, onBoneAnimLive, onBoneAnimCommit,
    onSyncAttachment: syncTransformAttachment, onRequestRender: requestRender,
  });
  boneController.syncRecords(initialObjects);
  cameraPipeline = createSceneCameraPreviewPipeline({three, cameraPool, selectionController});
  const animDriver = createSceneAnimationDriver({
    meshMap, groupMap, lightPool, cameraPool, mirrorController, selectionController, boneController,
    onRequestRender: requestRender, isDisposed: () => disposed,
  });
  stepAnimFrame = animDriver.stepFrame;

  subElementController = createSubElementController({
    three, scene, camera, domElement: renderer.domElement,
    isGizmoBusy: () => transformController.isInteracting() || extraControllers.isAnyExtraBusy(),
    onSubSelectChange: (t, c) => onSubSelectChange?.(t, c), onSubTransformLive: (p) => onSubTransformLive?.(p),
    onSubTransformCommit: (p) => onSubTransformCommit?.(p), onSyncAttachment: syncTransformAttachment, onRequestRender: requestRender,
  });

  const extraControllers = createSceneExtraControllers({
    three, camera, domElement: renderer.domElement, lightPool, selectionController,
    getSubElementController: () => subElementController, transformController, onSyncOrbitInteraction: syncOrbitInteraction,
    onDraggingStateChange: (d) => { extraDragging = d; },
    onLightPropsLive, onLightPropsCommit, onBevelDragDelta, onRequestRender: requestRender,
  });

  if (initialSelectedObjectId && (meshMap.has(initialSelectedObjectId) || groupMap.has(initialSelectedObjectId))) {
    selectionController.selectById(initialSelectedObjectId);
    subElementController.setActiveMesh(getEditableSubMesh(selectionController.getSelectedMesh()));
    syncTransformAttachment();
    onSelectObject(selectionController.getSelectedId());
  }

  onProgress({progress: 96, status: 'Compilando materiales y abriendo escena…'});
  if (!caps.isSoftwareGl) renderer.compile(scene, cameraRig.camera);
  onProgress({progress: 100, status: 'Escena lista'});
  renderer.render(scene, cameraRig.camera);
  emitCameraQuatIfChanged(cameraRig.getQuaternionTuple());

  const unbindViewportEvents = bindSceneViewportEvents({
    container, canvas: renderer.domElement,
    onResize: () => {
      if (disposed || pageHidden) return;
      const w = container.clientWidth, h = container.clientHeight;
      if (w < 2 || h < 2) return;
      cameraRig.resize(w, h);
      renderer.setPixelRatio(getSafeScenePixelRatio(caps.isSoftwareGl, optimizedMode));
      renderer.setSize(w, h, false);
      requestRender();
    },
    onVisibilityChange: (hidden) => {
      pageHidden = hidden; animDriver.setVisibilityHidden(hidden);
      if (hidden) { gizmoDragging = false; extraDragging = false; resetSceneInteractions({cameraRig, transform: transformController, selection: selectionController, extras: extraControllers}); syncOrbitInteraction(); if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; } }
      else requestRender();
    },
    onContextLost: (lost) => { if (!lost) { gizmoDragging = false; extraDragging = false; resetSceneInteractions({cameraRig, transform: transformController, selection: selectionController, extras: extraControllers}); syncOrbitInteraction(); } onContextLost(lost); }, onRequestRender: requestRender,
  });

  const syncInteractionGates = () => {
    const active = sceneInteractable && !cameraPipeline.isPreviewActive();
    applySceneInteractionGates({
      active, allowPick: active && !cutPlaneController.isActive() && !mirrorController.isPlacementActive() && !(actions?.isKnifeActive?.() ?? false),
      syncOrbit: syncOrbitInteraction, selection: selectionController, subElement: subElementController,
      extras: extraControllers, transform: transformController,
    });
  };
  const setInteractionEnabled = (e: boolean) => { if (!disposed) { sceneInteractable = e; syncInteractionGates(); } };
  const setToolMode = (tool: TransformToolMode) => { if (!disposed) { activeTool = tool; syncTransformAttachment(); } };
  const setSubMode = (mode: SelectionSubMode) => { if (!disposed) { selectionController.setSubModeActive(mode !== 'object'); subElementController.setSubMode(mode); } };

  const actions = createSceneControllerActions({
    three, scene, camera: cameraRig.camera, renderer, primitivePool, lightPool, cameraPool, delkaPool, meshMap, meshList, groupMap,
    getHierarchyState: () => ({folders: currentFolders, groups: currentGroups}), setHierarchyState: (f, g) => { currentFolders = f; currentGroups = g; },
    selectionController, subElementController, cutPlaneController, mirrorController, boneController,
    setActiveToolAndSync: setToolMode, syncTransformAttachment, syncEnvironmentLighting, onSelectObject, onRequestRender: requestRender, isDisposed: () => disposed,
  });

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
    unbindViewportEvents();
    actions.disposeKnife?.();
    disposeMountedSceneEngine({
      container, scene, renderer, meshMap, groupMap, meshList, envDisposables: envHandle.disposables,
      disposables: [animDriver, boneController, cameraPipeline, cutPlaneController, mirrorController, extraControllers, subElementController, selectionController, transformController, cameraRig, skyController, delkaPool, cameraPool, lightPool, primitivePool],
    });
  };

  return {
    orbitByDelta: cameraRig.orbitByDelta, alignToAxis: cameraRig.alignToAxis, resetCamera: cameraRig.resetCamera,
    setInteractionEnabled, setGridVisible: (v) => !disposed && (envHandle.setGridVisible(v), requestRender()),
    setCameraSensitivity: (s) => !disposed && cameraRig.setSensitivity(s), setScaleMode: transformController.setScaleMode,
    setCutPlaneStyle: (c, o) => !disposed && cutPlaneController.setStyle(c, o),
    setMirrorStyle: (s) => !disposed && mirrorController.setStyle(s),
    setSelectionOutlineStyle: (s) => !disposed && selectionController.setOutlineStyle(s),
    setGizmosVisible: (v) => !disposed && transformController.setGizmosVisible(v),
    setGizmoSize: (s) => !disposed && transformController.setGizmoSize(s),
    getGraphicsInfo: () => caps, setToolMode, setSubMode,
    setSubTarget: (t) => !disposed && subElementController.setSelectedTarget(t),
    setBevelDragActive: (a) => !disposed && extraControllers.setBevelDragActive(a),
    previewSubTransform: subElementController.previewNumericSubTransform,
    commitSubTransform: subElementController.commitNumericSubTransform, setSky: skyController.applySky,
    setCameraPreview: (a, id) => !disposed && (cameraPipeline.setPreview(a, id), syncInteractionGates(), requestRender()),
    setCameraPip: (e, r, id) => !disposed && (cameraPipeline.setPip(e, r, id), requestRender()),
    setMirrorPip: (e, r, id) => !disposed && (cameraPipeline.setMirrorPip(e, r, id), requestRender()),
    ...actions, ...animDriver.controllerApi, dispose,
  };
}
