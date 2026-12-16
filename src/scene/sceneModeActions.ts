import type * as THREE from 'three';
import {MirrorAxis, ObjectMirrorPlane} from '../types/forma';
import {CutPlaneController} from './cutPlaneController';
import {MirrorController} from './mirrorController';
import {SelectionController} from './selectionController';
import {SubElementController} from './subElementController';

export function createSceneModeActions(params: {
  meshMap: Map<string, THREE.Mesh>;
  selectionController: SelectionController;
  subElementController: SubElementController;
  cutPlaneController: CutPlaneController;
  mirrorController: MirrorController;
  setActiveToolAndSync: (tool: 'select' | 'move' | 'rotate' | 'scale') => void;
  syncTransformAttachment: () => void;
  isDisposed: () => boolean;
}) {
  const {
    meshMap,
    selectionController,
    subElementController,
    cutPlaneController,
    mirrorController,
    setActiveToolAndSync,
    syncTransformAttachment,
    isDisposed,
  } = params;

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
        selectionController.setEnabled(false);
        subElementController.setEnabled(false);
        cutPlaneController.activateForMesh(selected);
        setActiveToolAndSync(tool);
      } else {
        cutPlaneController.deactivate();
        selectionController.setEnabled(true);
        subElementController.setEnabled(true);
        syncTransformAttachment();
      }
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
    setMirrorPlacementMode(
      active: boolean,
      tool: 'move' | 'rotate' = 'move',
      existingPlane?: ObjectMirrorPlane
    ) {
      if (isDisposed()) return;
      if (active) {
        const selected = selectionController.getSelectedMesh();
        if (!isEditablePrimitiveNode(selected)) return;
        cutPlaneController.deactivate();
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
