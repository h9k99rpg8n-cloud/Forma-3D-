import type * as THREE from 'three';
import {MirrorAxis, ObjectMirrorPlane} from '../types/forma';
import {createCutKnifeController} from './cutKnifeController';
import {CutPlaneController} from './cutPlaneController';
import {MirrorController} from './mirrorController';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';

export function createSceneModeActions(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  domElement: HTMLElement;
  meshMap: Map<string, THREE.Mesh>;
  selectionController: SelectionController;
  subElementController: SubElementController;
  cutPlaneController: CutPlaneController;
  mirrorController: MirrorController;
  setActiveToolAndSync: (tool: 'select' | 'move' | 'rotate' | 'scale') => void;
  syncTransformAttachment: () => void;
  onRequestRender: () => void;
  isDisposed: () => boolean;
}) {
  const {
    three, scene, camera, domElement, meshMap, selectionController, subElementController,
    cutPlaneController, mirrorController, setActiveToolAndSync, syncTransformAttachment,
    onRequestRender, isDisposed,
  } = params;

  const cutKnifeController = createCutKnifeController({three, scene, camera, domElement, onRequestRender});

  const isEditablePrimitiveNode = (node: THREE.Object3D | null): node is THREE.Mesh =>
    Boolean(
      node &&
        !node.userData.isGroup &&
        !node.userData.isLight &&
        !node.userData.isCamera &&
        !node.userData.isDelka &&
        !node.userData.isText
    );

  return {
    setCutPlaneMode(active: boolean, tool: 'move' | 'rotate' = 'move') {
      if (isDisposed()) return;
      if (active) {
        const selected = selectionController.getSelectedMesh();
        if (!isEditablePrimitiveNode(selected)) return;
        mirrorController.deactivatePlacement();
        cutKnifeController.deactivate();
        selectionController.setEnabled(false);
        subElementController.setEnabled(false);
        cutPlaneController.activateForMesh(selected);
        setActiveToolAndSync(tool);
      } else {
        cutPlaneController.deactivate();
        cutKnifeController.deactivate();
        selectionController.setEnabled(true);
        subElementController.setEnabled(true);
        syncTransformAttachment();
      }
    },
    setCutModeKind(kind: 'plane' | 'knife') {
      if (isDisposed()) return;
      const selected = selectionController.getSelectedMesh();
      if (!isEditablePrimitiveNode(selected)) return;
      if (kind === 'knife') {
        cutPlaneController.deactivate();
        cutKnifeController.activateForMesh(selected);
        setActiveToolAndSync('select');
      } else {
        cutKnifeController.deactivate();
        cutPlaneController.activateForMesh(selected);
        setActiveToolAndSync('move');
      }
      syncTransformAttachment();
    },
    undoCutKnifePoint() {
      return isDisposed() ? 0 : cutKnifeController.undoLastPoint();
    },
    getCutKnifeData(objectId: string) {
      if (isDisposed()) return null;
      const mesh = meshMap.get(objectId);
      if (!mesh || !isEditablePrimitiveNode(mesh)) return null;
      return {
        points: cutKnifeController.getLocalPoints(mesh),
        viewDir: cutKnifeController.getLocalViewDir(mesh),
      };
    },
    setKnifePointsListener(listener: ((count: number) => void) | null) {
      cutKnifeController.setPointsListener(listener);
    },
    isKnifeActive() {
      return cutKnifeController.isActive();
    },
    disposeKnife() {
      cutKnifeController.dispose();
    },
    snapCutPlaneAxis(axis: MirrorAxis) {
      if (!isDisposed()) cutPlaneController.snapToAxis(axis);
    },
    getCutPlaneLocalData(objectId: string) {
      if (isDisposed()) return null;
      const mesh = meshMap.get(objectId);
      if (!mesh || !isEditablePrimitiveNode(mesh)) return null;
      return cutPlaneController.getLocalCutPlane(mesh);
    },
    setMirrorPlacementMode(active: boolean, tool: 'move' | 'rotate' = 'move', existingPlane?: ObjectMirrorPlane) {
      if (isDisposed()) return;
      if (active) {
        const selected = selectionController.getSelectedMesh();
        if (!isEditablePrimitiveNode(selected)) return;
        cutPlaneController.deactivate();
        cutKnifeController.deactivate();
        selectionController.setEnabled(false);
        subElementController.setEnabled(false);
        mirrorController.activatePlacement(selected, existingPlane);
        setActiveToolAndSync(tool);
      } else {
        mirrorController.deactivatePlacement();
        selectionController.setEnabled(true);
        subElementController.setEnabled(true);
        syncTransformAttachment();
      }
    },
    getMirrorPlacementLocalPlane(objectId: string): ObjectMirrorPlane | null {
      if (isDisposed()) return null;
      const mesh = meshMap.get(objectId);
      if (!mesh || !isEditablePrimitiveNode(mesh)) return null;
      return mirrorController.getLocalMirrorPlane(mesh);
    },
    setExtraSelectedFaces(faceIndices: number[]) {
      if (!isDisposed()) subElementController.setExtraSelectedFaces(faceIndices);
    },
  };
}
