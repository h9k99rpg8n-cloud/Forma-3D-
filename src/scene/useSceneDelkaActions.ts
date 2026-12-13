import {MutableRefObject, RefObject, useCallback, useState} from 'react';
import {importDelkaPhotoFile, importDelkaVideoFile} from '../storage/delkaAssetStore';
import {DelkaFilterId, SceneObjectRecord} from '../types/forma';
import {
  applyDelkaFilterUpdate,
  applyDelkaPlaybackUpdate,
  buildNewDelkaRecord,
  getDelkaFilterLabel,
  isDelkaKind,
  normalizeDelkaFilterId,
} from './delkaCatalog';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';

export function useSceneDelkaActions(params: {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (nextObjects: SceneObjectRecord[], nextSelectedId: string | null) => void;
  clearLiveEdits: () => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}) {
  const {
    objectsRef,
    selectedIdRef,
    controllerRef,
    commitObjects,
    clearLiveEdits,
    recordStep,
  } = params;

  const [delkaBusy, setDelkaBusy] = useState(false);
  const [delkaError, setDelkaError] = useState<string | null>(null);

  const spawnDelka = useCallback(
    async (kind: 'delka_2d' | 'delka_3d', file: File): Promise<boolean> => {
      setDelkaBusy(true);
      setDelkaError(null);
      try {
        const asset =
          kind === 'delka_2d'
            ? await importDelkaPhotoFile(file)
            : await importDelkaVideoFile(file);

        const record = buildNewDelkaRecord({
          kind,
          assetId: asset.assetId,
          fileName: asset.fileName,
          aspect: asset.aspect,
          existingObjects: objectsRef.current,
        });
        const nextObjects = [...objectsRef.current, record];
        clearLiveEdits();
        commitObjects(nextObjects, record.id);
        controllerRef.current?.addDelkaMesh(record, true);
        recordStep({
          actionType: 'add',
          objectName: record.name,
          objects: nextObjects,
          targetId: record.id,
        });
        return true;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'No se pudo importar este archivo para el Delka.';
        setDelkaError(msg);
        return false;
      } finally {
        setDelkaBusy(false);
      }
    },
    [clearLiveEdits, commitObjects, controllerRef, objectsRef, recordStep]
  );

  const importDelkaPhoto = useCallback(
    (file: File) => spawnDelka('delka_2d', file),
    [spawnDelka]
  );

  const importDelkaVideo = useCallback(
    (file: File) => spawnDelka('delka_3d', file),
    [spawnDelka]
  );

  const toggleDelkaPlaying = useCallback(
    (objectId: string) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || target.kind !== 'delka_3d') return;
      const nextPlaying = target.delkaPlaying === false;
      controllerRef.current?.setDelkaPlayback(objectId, {playing: nextPlaying});
      const nextObjects = applyDelkaPlaybackUpdate(objectsRef.current, objectId, {
        playing: nextPlaying,
      });
      commitObjects(nextObjects, selectedIdRef.current);
    },
    [commitObjects, controllerRef, objectsRef, selectedIdRef]
  );

  const toggleDelkaMuted = useCallback(
    (objectId: string) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || target.kind !== 'delka_3d') return;
      const nextMuted = target.delkaMuted === false;
      controllerRef.current?.setDelkaPlayback(objectId, {muted: nextMuted});
      const nextObjects = applyDelkaPlaybackUpdate(objectsRef.current, objectId, {
        muted: nextMuted,
      });
      commitObjects(nextObjects, selectedIdRef.current);
    },
    [commitObjects, controllerRef, objectsRef, selectedIdRef]
  );

  const setDelkaFilter = useCallback(
    (objectId: string, filterId: DelkaFilterId) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || !isDelkaKind(target.kind)) return;
      const safeNext = normalizeDelkaFilterId(filterId);
      const current = normalizeDelkaFilterId(target.delkaFilter);
      if (current === safeNext) return;

      controllerRef.current?.setDelkaFilter(objectId, safeNext);
      const nextObjects = applyDelkaFilterUpdate(objectsRef.current, objectId, safeNext);
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'delka_filter',
        objectName: `Filtro ${getDelkaFilterLabel(safeNext)} en ${target.name}`,
        objects: nextObjects,
        targetId: objectId,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]
  );

  const clearDelkaError = useCallback(() => setDelkaError(null), []);

  return {
    delkaBusy,
    delkaError,
    clearDelkaError,
    importDelkaPhoto,
    importDelkaVideo,
    toggleDelkaPlaying,
    toggleDelkaMuted,
    setDelkaFilter,
  };
}
