import {useCallback, useEffect, useRef, useState} from 'react';
import {
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {
  canRedoHistory,
  canUndoHistory,
  createInitialHistoryState,
  jumpToHistoryIndex,
  pushHistoryStep,
  redoHistoryStep,
  SceneHistoryState,
  undoHistoryStep,
} from './sceneHistory';

export function useSceneHistoryBridge(params: {
  initialObjects: SceneObjectRecord[];
  initialFolders?: SceneFolderRecord[];
  initialGroups?: SceneGroupRecord[];
  initialSky: SkySettings;
  getCurrentSky: () => SkySettings;
  getCurrentFolders?: () => SceneFolderRecord[];
  getCurrentGroups?: () => SceneGroupRecord[];
  onApplySnapshot: (
    nextObjects: SceneObjectRecord[],
    nextFolders: SceneFolderRecord[],
    nextGroups: SceneGroupRecord[],
    preferredSelectedId: string | null,
    nextSky: SkySettings
  ) => void;
}) {
  const {
    initialObjects,
    initialFolders = [],
    initialGroups = [],
    initialSky,
    getCurrentSky,
    getCurrentFolders,
    getCurrentGroups,
    onApplySnapshot,
  } = params;
  const getCurrentSkyRef = useRef(getCurrentSky);
  getCurrentSkyRef.current = getCurrentSky;
  const getCurrentFoldersRef = useRef(getCurrentFolders);
  getCurrentFoldersRef.current = getCurrentFolders;
  const getCurrentGroupsRef = useRef(getCurrentGroups);
  getCurrentGroupsRef.current = getCurrentGroups;

  const [history, setHistory] = useState<SceneHistoryState>(() =>
    createInitialHistoryState(initialObjects, initialSky, initialFolders, initialGroups)
  );
  const historyRef = useRef<SceneHistoryState>(history);
  historyRef.current = history;

  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showHistoryNotice = useCallback((text: string) => {
    setHistoryNotice(text);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setHistoryNotice(null);
      noticeTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const updateHistory = useCallback((nextHistory: SceneHistoryState) => {
    historyRef.current = nextHistory;
    setHistory(nextHistory);
  }, []);

  const recordStep = useCallback(
    (step: {
      actionType: Exclude<HistoryActionType, 'base'>;
      objectName: string;
      objects: SceneObjectRecord[];
      folders?: SceneFolderRecord[];
      groups?: SceneGroupRecord[];
      targetId: string | null;
      sky?: SkySettings;
    }) => {
      updateHistory(
        pushHistoryStep(historyRef.current, {
          ...step,
          folders: step.folders ?? getCurrentFoldersRef.current?.(),
          groups: step.groups ?? getCurrentGroupsRef.current?.(),
          sky: step.sky ?? getCurrentSkyRef.current(),
        })
      );
    },
    [updateHistory]
  );

  const undo = useCallback(() => {
    const currentEntry = historyRef.current.entries[historyRef.current.cursor];
    const {nextState, appliedLabel, targetEntry} = undoHistoryStep(historyRef.current);
    if (!targetEntry || !appliedLabel) return;
    updateHistory(nextState);
    onApplySnapshot(
      targetEntry.objects,
      targetEntry.folders,
      targetEntry.groups,
      currentEntry?.targetId ?? targetEntry.targetId,
      targetEntry.sky
    );
    showHistoryNotice(`Deshacer: ${appliedLabel}`);
  }, [onApplySnapshot, showHistoryNotice, updateHistory]);

  const redo = useCallback(() => {
    const {nextState, appliedLabel, targetEntry} = redoHistoryStep(historyRef.current);
    if (!targetEntry || !appliedLabel) return;
    updateHistory(nextState);
    onApplySnapshot(
      targetEntry.objects,
      targetEntry.folders,
      targetEntry.groups,
      targetEntry.targetId,
      targetEntry.sky
    );
    showHistoryNotice(`Rehacer: ${appliedLabel}`);
  }, [onApplySnapshot, showHistoryNotice, updateHistory]);

  const jumpToHistory = useCallback(
    (targetIndex: number) => {
      const {nextState, targetEntry} = jumpToHistoryIndex(historyRef.current, targetIndex);
      if (!targetEntry) return;
      updateHistory(nextState);
      onApplySnapshot(
        targetEntry.objects,
        targetEntry.folders,
        targetEntry.groups,
        targetEntry.targetId,
        targetEntry.sky
      );
      showHistoryNotice(`Historial: ${targetEntry.label}`);
    },
    [onApplySnapshot, showHistoryNotice, updateHistory]
  );

  return {
    canUndo: canUndoHistory(history),
    canRedo: canRedoHistory(history),
    historyEntries: history.entries,
    historyCursor: history.cursor,
    historyNotice,
    recordStep,
    undo,
    redo,
    jumpToHistory,
  };
}
