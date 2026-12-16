import {MutableRefObject, RefObject, useEffect, useRef, useState} from 'react';
import {BoneControllerPayload} from '../bones/boneSceneController';
import {
  ScaleAccessibilityMode, SceneFolderRecord, SceneGroupRecord, SceneObjectRecord,
  SelectionSubMode, SkySettings, SubElementTarget, SubTransformPayload, TransformToolMode,
} from '../types/forma';
import {GraphicsCapabilities} from './graphicsProbe';
import {MirrorLineVisualStyle} from './mirrorCatalog';
import {LightPropsPatch} from './sceneObjectUpdates';
import {mountSceneEngine, SceneEngineController} from './SceneEngine';
import {SelectionOutlineStyle} from './selectionOutlines';
import {ObjectTransformPayload} from './transformController';

export interface SceneBoneCallbacks {
  onSelectBone?: (objectId: string, boneId: string) => void;
  onBoneRestLive?: (payload: BoneControllerPayload) => void;
  onBoneRestCommit?: (payload: BoneControllerPayload) => void;
  onBoneAnimLive?: (payload: BoneControllerPayload) => void;
  onBoneAnimCommit?: (payload: BoneControllerPayload) => void;
}

export function useSceneViewportSession(params: {
  projectId: string;
  mountRef: RefObject<HTMLDivElement | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  initialObjectsRef: RefObject<SceneObjectRecord[]>;
  initialFoldersRef: RefObject<SceneFolderRecord[]>;
  initialGroupsRef: RefObject<SceneGroupRecord[]>;
  initialSelectedRef: RefObject<string | null>;
  initialSkyRef: RefObject<SkySettings>;
  gridVisible: boolean;
  cameraSensitivity: number;
  scaleMode: ScaleAccessibilityMode;
  cutPlaneColor: string;
  cutPlaneOpacity: number;
  mirrorStyle: MirrorLineVisualStyle;
  selectionOutlineStyle: SelectionOutlineStyle;
  showGizmos: boolean;
  gizmoSize: number;
  optimizedMode?: boolean;
  interactionEnabled: boolean;
  activeTool: TransformToolMode;
  subMode: SelectionSubMode;
  bevelActive: boolean;
  onSelectObject: (objectId: string | null) => void;
  onTransformLive: (payload: ObjectTransformPayload) => void;
  onTransformCommit: (payload: ObjectTransformPayload) => void;
  onSubSelectChange: (
    target: SubElementTarget | null,
    centroid: [number, number, number] | null
  ) => void;
  onSubTransformLive: (payload: SubTransformPayload) => void;
  onSubTransformCommit: (payload: SubTransformPayload) => void;
  onBevelDragDelta: (delta: number) => void;
  onLightPropsLive: (objectId: string, patch: LightPropsPatch) => void;
  onLightPropsCommit: (objectId: string, patch: LightPropsPatch) => void;
  onSkyAssetMissing?: (fileName?: string) => void;
  boneCallbacksRef?: MutableRefObject<SceneBoneCallbacks>;
  onResetSessionUi: () => void;
}) {
  const {
    projectId, mountRef, controllerRef,
    initialObjectsRef, initialFoldersRef, initialGroupsRef, initialSelectedRef, initialSkyRef,
    gridVisible, cameraSensitivity, scaleMode, cutPlaneColor, cutPlaneOpacity, mirrorStyle,
    selectionOutlineStyle, showGizmos, gizmoSize, optimizedMode = false, interactionEnabled, activeTool, subMode, bevelActive,
    onSelectObject, onTransformLive, onTransformCommit, onSubSelectChange, onSubTransformLive,
    onSubTransformCommit, onBevelDragDelta, onLightPropsLive, onLightPropsCommit,
    onSkyAssetMissing, boneCallbacksRef, onResetSessionUi,
  } = params;

  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('Iniciando…');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [graphicsInfo, setGraphicsInfo] = useState<GraphicsCapabilities | null>(
    null
  );
  const [camQuat, setCamQuat] = useState<[number, number, number, number]>([
    0, 0, 0, 1,
  ]);

  const previewRef = useRef(onTransformLive);
  previewRef.current = onTransformLive;
  const commitRef = useRef(onTransformCommit);
  commitRef.current = onTransformCommit;
  const subSelectRef = useRef(onSubSelectChange);
  subSelectRef.current = onSubSelectChange;
  const subPreviewRef = useRef(onSubTransformLive);
  subPreviewRef.current = onSubTransformLive;
  const subCommitRef = useRef(onSubTransformCommit);
  subCommitRef.current = onSubTransformCommit;
  const bevelDragRef = useRef(onBevelDragDelta);
  bevelDragRef.current = onBevelDragDelta;
  const lightPreviewRef = useRef(onLightPropsLive);
  lightPreviewRef.current = onLightPropsLive;
  const lightCommitRef = useRef(onLightPropsCommit);
  lightCommitRef.current = onLightPropsCommit;
  const skyMissingRef = useRef(onSkyAssetMissing);
  skyMissingRef.current = onSkyAssetMissing;
  const selectRef = useRef(onSelectObject);
  selectRef.current = onSelectObject;
  const resetUiRef = useRef(onResetSessionUi);
  resetUiRef.current = onResetSessionUi;
  const settingsRef = useRef({
    gridVisible,
    cameraSensitivity,
    scaleMode,
    cutPlaneColor,
    cutPlaneOpacity,
    mirrorStyle,
    selectionOutlineStyle,
    showGizmos,
    gizmoSize,
  });
  settingsRef.current = {
    gridVisible,
    cameraSensitivity,
    scaleMode,
    cutPlaneColor,
    cutPlaneOpacity,
    mirrorStyle,
    selectionOutlineStyle,
    showGizmos,
    gizmoSize,
  };

  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    const preventGestureZoom = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', preventGestureZoom, {passive: false});
    document.addEventListener('gesturechange', preventGestureZoom, {passive: false});

    return () => {
      document.removeEventListener('gesturestart', preventGestureZoom);
      document.removeEventListener('gesturechange', preventGestureZoom);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    setReady(false);
    setLoadError(null);
    setContextLost(false);
    resetUiRef.current();
    setProgress(5);
    setStatusText('Preparando entorno…');

    mountSceneEngine({
      container,
      initialObjects: initialObjectsRef.current,
      initialFolders: initialFoldersRef.current,
      initialGroups: initialGroupsRef.current,
      initialSelectedObjectId: initialSelectedRef.current,
      initialSky: initialSkyRef.current,
      initialGridVisible: settingsRef.current.gridVisible,
      initialCameraSensitivity: settingsRef.current.cameraSensitivity,
      initialScaleMode: settingsRef.current.scaleMode,
      initialCutPlaneColor: settingsRef.current.cutPlaneColor,
      initialCutPlaneOpacity: settingsRef.current.cutPlaneOpacity,
      initialMirrorStyle: settingsRef.current.mirrorStyle,
      initialSelectionOutline: settingsRef.current.selectionOutlineStyle,
      initialShowGizmos: settingsRef.current.showGizmos,
      initialGizmoSize: settingsRef.current.gizmoSize,
      optimizedMode,
      onProgress: ({progress: nextProgress, status}) => {
        if (cancelled) return;
        setProgress(nextProgress);
        setStatusText(status);
      },
      onCameraQuaternion: (q) => !cancelled && setCamQuat(q),
      onSelectObject: (objectId) => !cancelled && selectRef.current(objectId),
      onTransformLive: (payload) => !cancelled && previewRef.current(payload),
      onTransformCommit: (payload) => !cancelled && commitRef.current(payload),
      onSubSelectChange: (target, centroid) =>
        !cancelled && subSelectRef.current(target, centroid),
      onSubTransformLive: (payload) => !cancelled && subPreviewRef.current(payload),
      onSubTransformCommit: (payload) => !cancelled && subCommitRef.current(payload),
      onBevelDragDelta: (delta) => !cancelled && bevelDragRef.current(delta),
      onLightPropsLive: (id, patch) => !cancelled && lightPreviewRef.current(id, patch),
      onLightPropsCommit: (id, patch) => !cancelled && lightCommitRef.current(id, patch),
      onSkyAssetMissing: (fileName) => !cancelled && skyMissingRef.current?.(fileName),
      onSelectBone: (oid, bid) => !cancelled && boneCallbacksRef?.current.onSelectBone?.(oid, bid),
      onBoneRestLive: (p) => !cancelled && boneCallbacksRef?.current.onBoneRestLive?.(p),
      onBoneRestCommit: (p) => !cancelled && boneCallbacksRef?.current.onBoneRestCommit?.(p),
      onBoneAnimLive: (p) => !cancelled && boneCallbacksRef?.current.onBoneAnimLive?.(p),
      onBoneAnimCommit: (p) => !cancelled && boneCallbacksRef?.current.onBoneAnimCommit?.(p),
      onContextLost: (lost) => !cancelled && setContextLost(lost),
      isCancelled: () => cancelled,
    })
      .then((controller) => {
        if (cancelled) return controller.dispose();
        controllerRef.current = controller;
        setGraphicsInfo(controller.getGraphicsInfo());
        setReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Ocurrió un error al preparar la escena 3D.'
          );
        }
      });

    return () => {
      cancelled = true;
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, [projectId, optimizedMode, mountRef, controllerRef, initialObjectsRef, initialSelectedRef, initialSkyRef]);

  useEffect(() => {
    controllerRef.current?.setInteractionEnabled(interactionEnabled);
  }, [interactionEnabled, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setToolMode(activeTool);
  }, [activeTool, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setSubMode(subMode);
  }, [subMode, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setBevelDragActive(bevelActive);
  }, [bevelActive, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setGridVisible(gridVisible);
  }, [gridVisible, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setCameraSensitivity(cameraSensitivity);
  }, [cameraSensitivity, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setScaleMode(scaleMode);
  }, [scaleMode, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setCutPlaneStyle(cutPlaneColor, cutPlaneOpacity);
  }, [cutPlaneColor, cutPlaneOpacity, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setMirrorStyle(mirrorStyle);
  }, [mirrorStyle, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setSelectionOutlineStyle(selectionOutlineStyle);
  }, [selectionOutlineStyle, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setGizmosVisible(showGizmos);
  }, [showGizmos, ready, controllerRef]);

  useEffect(() => {
    controllerRef.current?.setGizmoSize(gizmoSize);
  }, [gizmoSize, ready, controllerRef]);

  return {progress, statusText, loadError, ready, contextLost, graphicsInfo, camQuat};
}
