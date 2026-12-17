import {MutableRefObject, RefObject, useCallback, useState} from 'react';
import {
  AnimationClipRecord,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {ImportedModelStats, importModelBundle} from './modelImporter';
import {SceneEngineController} from './SceneEngine';

export function useSceneImportActions(params: {
  objectsRef: RefObject<SceneObjectRecord[]>;
  foldersRef: RefObject<SceneFolderRecord[]>;
  groupsRef: RefObject<SceneGroupRecord[]>;
  controllerRef: RefObject<SceneEngineController | null>;
  clearLiveEdits: () => void;
  clearModelingSessions: () => void;
  commitFullState: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    nextSelectedId: string | null
  ) => void;
  setGroupsState: (groups: SceneGroupRecord[]) => void;
  recordStep: (step: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    folders?: SceneFolderRecord[];
    groups?: SceneGroupRecord[];
    targetId: string | null;
  }) => void;
  appendImportedAnimationsRef: MutableRefObject<(clips: AnimationClipRecord[]) => void>;
}) {
  const {
    objectsRef,
    foldersRef,
    groupsRef,
    controllerRef,
    clearLiveEdits,
    clearModelingSessions,
    commitFullState,
    setGroupsState,
    recordStep,
    appendImportedAnimationsRef,
  } = params;

  const [importBusy, setImportBusy] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [lastImportStats, setLastImportStats] = useState<ImportedModelStats | null>(null);

  const runImport = useCallback(
    async (opts: {file?: File; mtlFile?: File; url?: string}): Promise<boolean> => {
      if (importBusy) return false;
      setImportBusy(true);
      setImportError(null);
      setImportStatus('Preparando importación…');
      try {
        const bundle = await importModelBundle({
          ...opts,
          existingObjects: objectsRef.current,
          existingGroups: groupsRef.current,
          onProgress: setImportStatus,
        });
        clearLiveEdits();
        clearModelingSessions();
        const nextObjects = [...objectsRef.current, ...bundle.objects];
        const nextGroups = bundle.group ? [...groupsRef.current, bundle.group] : groupsRef.current;
        const selectTargetId = bundle.group?.id ?? bundle.objects[0]?.id ?? null;

        setGroupsState(nextGroups);
        controllerRef.current?.syncObjectsSnapshot(
          nextObjects,
          selectTargetId,
          foldersRef.current,
          nextGroups
        );
        commitFullState(nextObjects, foldersRef.current, nextGroups, selectTargetId);

        if (bundle.animations.length > 0) {
          appendImportedAnimationsRef.current(bundle.animations);
        }

        recordStep({
          actionType: 'import',
          objectName: bundle.group?.name ?? bundle.objects[0]?.name ?? bundle.stats.fileName,
          objects: nextObjects,
          folders: foldersRef.current,
          groups: nextGroups,
          targetId: selectTargetId,
        });
        setLastImportStats(bundle.stats);
        return true;
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'No se pudo importar el modelo 3D.'
        );
        return false;
      } finally {
        setImportBusy(false);
        setImportStatus('');
      }
    },
    [
      appendImportedAnimationsRef,
      clearLiveEdits,
      clearModelingSessions,
      commitFullState,
      controllerRef,
      foldersRef,
      groupsRef,
      importBusy,
      objectsRef,
      recordStep,
      setGroupsState,
    ]
  );

  const importModelFromFile = useCallback(
    (file: File, mtlFile?: File) => runImport({file, mtlFile}),
    [runImport]
  );

  const importModelFromUrl = useCallback(
    (url: string) => runImport({url}),
    [runImport]
  );

  const clearImportError = useCallback(() => setImportError(null), []);

  return {
    importBusy,
    importStatus,
    importError,
    lastImportStats,
    importModelFromFile,
    importModelFromUrl,
    clearImportError,
  };
}
