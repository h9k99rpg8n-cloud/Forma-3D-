import {useCallback, useEffect, useRef, useState} from 'react';
import {SceneObjectRecord, SkySettings} from '../types/forma';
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
  initialSky: SkySettings;
  getCurrentSky: () => SkySettings;
  onApplySnapshot: (
    nextObjects: SceneObjectRecord[],
    preferredSelectedId: string | null,
    nextSky: SkySettings
  ) => void;
}) {
  const {initialObjects, initialSky, getCurrentSky, onApplySnapshot} = params;
  const getCurrentSkyRef = useRef(getCurrentSky);
  getCurrentSkyRef.current = getCurrentSky;

  const [history, setHistory] = useState<SceneHistoryState>(() =>
    createInitialHistoryState(initialObjects, initialSky)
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
      targetId: string | null;
      sky?: SkySettings;
    }) => {
      updateHistory(
        pushHistoryStep(historyRef.current, {
          ...step,
          sky: step.sky ?? getCurrentSkyRef.current(),
        })
      );
    },
    [updateHistory]
  );

  const undo = useCallback(() => {
    const currentEntry = historyRef.current.entries[historyRef.current.cursor];
    const {nextState, appliedLabel, targetEntry} = undoHistoryStep(
      historyRef.current
    );
    if (!targetEntry || !appliedLabel) return;
    updateHistory(nextState);
    onApplySnapshot(
      targetEntry.objects,
      currentEntry?.targetId ?? targetEntry.targetId,
      targetEntry.sky
    );
    showHistoryNotice(`Deshacer: ${appliedLabel}`);
  }, [onApplySnapshot, showHistoryNotice, updateHistory]);

  const redo = useCallback(() => {
    const {nextState, appliedLabel, targetEntry} = redoHistoryStep(
      historyRef.current
    );
    if (!targetEntry || !appliedLabel) return;
    updateHistory(nextState);
    onApplySnapshot(targetEntry.objects, targetEntry.targetId, targetEntry.sky);
    showHistoryNotice(`Rehacer: ${appliedLabel}`);
  }, [onApplySnapshot, showHistoryNotice, updateHistory]);

  const jumpToHistory = useCallback(
    (targetIndex: number) => {
      const {nextState, targetEntry} = jumpToHistoryIndex(
        historyRef.current,
        targetIndex
      );
      if (!targetEntry) return;
      updateHistory(nextState);
      onApplySnapshot(targetEntry.objects, targetEntry.targetId, targetEntry.sky);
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
