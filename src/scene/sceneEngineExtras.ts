import type * as THREE from 'three';
import {LightPropsPatch} from './sceneObjectUpdates';
import {createEdgeBevelController, EdgeBevelController} from './edgeBevelController';
import {LightRigPool} from './lightsFactory';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';
import {createSunAngleController, SunAngleController} from './sunAngleController';
import {TransformController} from './transformController';

export interface SceneExtraControllers {
  sunAngleController: SunAngleController;
  edgeBevelController: EdgeBevelController;
  isAnyExtraBusy: () => boolean;
  setEnabled: (enabled: boolean) => void;
  setBevelDragActive: (active: boolean) => void;
  resetInteractionState: () => void;
  dispose: () => void;
}

export function createSceneExtraControllers(params: {
  three: typeof THREE;
  camera: THREE.Camera;
  domElement: HTMLElement;
  lightPool: LightRigPool;
  selectionController: SelectionController;
  getSubElementController: () => SubElementController;
  transformController: TransformController;
  onSyncOrbitInteraction: () => void;
  onDraggingStateChange: (dragging: boolean) => void;
  onLightPropsLive?: (objectId: string, patch: LightPropsPatch) => void;
  onLightPropsCommit?: (objectId: string, patch: LightPropsPatch) => void;
  onBevelDragDelta?: (delta: number) => void;
  onRequestRender: () => void;
}): SceneExtraControllers {
  const {
    three,
    camera,
    domElement,
    lightPool,
    selectionController,
    getSubElementController,
    transformController,
    onSyncOrbitInteraction,
    onDraggingStateChange,
    onLightPropsLive,
    onLightPropsCommit,
    onBevelDragDelta,
    onRequestRender,
  } = params;

  const sunAngleController = createSunAngleController({
    three,
    camera,
    domElement,
    getSelectedLightId: () => selectionController.getSelectedId(),
    getSunAngleHandles: () => lightPool.getSunAngleHandles(),
    getSunAngleValue: (id) => lightPool.getSunAngleValue(id),
    isTransformGizmoBusy: () => transformController.isInteracting(),
    onDraggingChanged: (dragging) => {
      onDraggingStateChange(dragging || edgeBevelController.isDragging());
      onSyncOrbitInteraction();
      transformController.setEnabled(!dragging);
    },
    onSunAngleLive: (id, sunAngle) => {
      lightPool.updateRigLiveProps(id, {sunAngle});
      onLightPropsLive?.(id, {sunAngle});
      onRequestRender();
    },
    onSunAngleCommit: (id, sunAngle) => {
      lightPool.updateRigLiveProps(id, {sunAngle});
      onLightPropsCommit?.(id, {sunAngle});
      onRequestRender();
    },
  });

  const edgeBevelController = createEdgeBevelController({
    three,
    camera,
    domElement,
    getActiveMesh: () => {
      const node = selectionController.getSelectedMesh();
      return node && !node.userData.isGroup && !node.userData.isLight && !node.userData.isCamera && !node.userData.isDelka && !node.userData.isText
        ? (node as THREE.Mesh)
        : null;
    },
    isTransformGizmoBusy: () => transformController.isInteracting() || sunAngleController.isDragging(),
    onDraggingChanged: (dragging) => {
      onDraggingStateChange(dragging || sunAngleController.isDragging());
      onSyncOrbitInteraction();
      getSubElementController().setEnabled(!dragging);
    },
    onDragDelta: (delta) => onBevelDragDelta?.(delta),
  });

  return {
    sunAngleController,
    edgeBevelController,
    isAnyExtraBusy: () => sunAngleController.isDragging() || edgeBevelController.isDragging(),
    setEnabled: (enabled: boolean) => sunAngleController.setEnabled(enabled),
    setBevelDragActive: (active: boolean) => edgeBevelController.setActive(active),
    resetInteractionState: () => {
      sunAngleController.resetDrag();
      edgeBevelController.resetDrag();
    },
    dispose: () => {
      sunAngleController.dispose();
      edgeBevelController.dispose();
    },
  };
}
