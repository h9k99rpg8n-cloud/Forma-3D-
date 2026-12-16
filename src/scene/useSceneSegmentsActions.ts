import {MutableRefObject, RefObject, useCallback, useRef, useState} from 'react';
import {EditableMeshData, PrimitiveKind, SceneObjectRecord, SkySettings} from '../types/forma';
import {createDefaultEditableMesh} from './editableMeshData';
import {HistoryActionType} from './historyCommands';
import {resolveActiveMirrorPlanes} from './mirrorCatalog';
import {buildMultiPlaneMirroredMesh} from './mirrorGeometry';
import {
  clampPrimitiveSegments,
  getObjectSegments,
  isSegmentablePrimitiveKind,
} from './primitiveSegments';
import {SceneEngineController} from './SceneEngine';

function buildSegmentedMeshForRecord(
  record: SceneObjectRecord,
  segments: number
): EditableMeshData {
  const baseMesh = createDefaultEditableMesh(record.kind as PrimitiveKind, segments);
  const planes = resolveActiveMirrorPlanes(record);
  if (planes.length > 0) {
    return buildMultiPlaneMirroredMesh(baseMesh, planes);
  }
  return baseMesh;
}

export function useSceneSegmentsActions(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
    sky?: SkySettings;
  }) => void;
}) {
  const {objectsRef, controllerRef, commitObjects, recordStep} = params;
  const [liveSegments, setLiveSegments] = useState<{id: string; segments: number} | null>(null);
  const previewingObjectRef = useRef<string | null>(null);

  const clearLiveSegments = useCallback(() => {
    previewingObjectRef.current = null;
    setLiveSegments(null);
  }, []);

  const previewObjectSegments = useCallback(
    (objectId: string, rawSegments: number) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || !isSegmentablePrimitiveKind(target.kind)) return;
      const clamped = clampPrimitiveSegments(rawSegments, target.kind);
      previewingObjectRef.current = objectId;
      setLiveSegments({id: objectId, segments: clamped});
      const meshData = buildSegmentedMeshForRecord(target, clamped);
      controllerRef.current?.previewObjectMeshData(objectId, meshData);
    },
    [controllerRef, objectsRef]
  );

  const commitObjectSegments = useCallback(
    (objectId: string, rawSegments: number) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      const wasPreviewing = previewingObjectRef.current === objectId;
      previewingObjectRef.current = null;
      setLiveSegments(null);
      if (!target || !isSegmentablePrimitiveKind(target.kind)) return;

      const clamped = clampPrimitiveSegments(rawSegments, target.kind);
      const savedSegments = getObjectSegments(target);
      const nextMesh = buildSegmentedMeshForRecord(target, clamped);
      const unchangedGeometry =
        savedSegments === clamped &&
        target.meshData?.vertices.length === nextMesh.vertices.length &&
        target.meshData?.faces.length === nextMesh.faces.length;

      if (unchangedGeometry && !wasPreviewing) return;

      controllerRef.current?.previewObjectMeshData(objectId, nextMesh);
      if (savedSegments === clamped && (!target.meshData || unchangedGeometry)) {
        return;
      }

      const nextObjects = objectsRef.current.map((item) =>
        item.id === objectId ? {...item, segments: clamped, meshData: nextMesh} : item
      );
      commitObjects(nextObjects, objectId);
      recordStep({
        actionType: 'segments',
        objectName: target.name,
        objects: nextObjects,
        targetId: objectId,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep]
  );

  return {
    liveSegments,
    clearLiveSegments,
    previewObjectSegments,
    commitObjectSegments,
  };
}
