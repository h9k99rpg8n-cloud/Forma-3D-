import {cloneAnimationClips} from '../animation/animationSerialization';
import {
  AnimationClipRecord,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SkySettings,
} from '../types/forma';
import {
  buildHistoryLabel,
  cloneSceneFolders,
  cloneSceneGroups,
  cloneSceneObjects,
  HistoryActionType,
  HistoryEntry,
} from './historyCommands';
import {cloneSkySettings} from './skyDefaults';

export const MAX_HISTORY_STEPS = 24;

export interface SceneHistoryState {
  entries: HistoryEntry[];
  cursor: number;
}

let historySeq = 0;

function nextHistoryId(): string {
  historySeq += 1;
  return `hist_${Date.now().toString(36)}_${historySeq}`;
}

export function createInitialHistoryState(
  initialObjects: SceneObjectRecord[],
  initialSky: SkySettings,
  initialFolders: SceneFolderRecord[] = [],
  initialGroups: SceneGroupRecord[] = [],
  initialAnimations: AnimationClipRecord[] = [],
  initialActiveAnimationId: string | null = null
): SceneHistoryState {
  return {
    entries: [
      {
        id: 'hist_base',
        actionType: 'base',
        label: 'Estado inicial',
        objects: cloneSceneObjects(initialObjects),
        folders: cloneSceneFolders(initialFolders),
        groups: cloneSceneGroups(initialGroups),
        animations: cloneAnimationClips(initialAnimations),
        activeAnimationId: initialActiveAnimationId,
        sky: cloneSkySettings(initialSky),
        targetId: null,
        timestamp: Date.now(),
      },
    ],
    cursor: 0,
  };
}

export function pushHistoryStep(
  state: SceneHistoryState,
  params: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    folders?: SceneFolderRecord[];
    groups?: SceneGroupRecord[];
    animations?: AnimationClipRecord[];
    activeAnimationId?: string | null;
    sky: SkySettings;
    targetId: string | null;
  }
): SceneHistoryState {
  const current = state.entries[state.cursor];
  const truncated = state.entries.slice(0, state.cursor + 1);
  const nextEntry: HistoryEntry = {
    id: nextHistoryId(),
    actionType: params.actionType,
    label: buildHistoryLabel(params.actionType, params.objectName),
    objects: cloneSceneObjects(params.objects),
    folders: cloneSceneFolders(params.folders ?? current?.folders ?? []),
    groups: cloneSceneGroups(params.groups ?? current?.groups ?? []),
    animations: cloneAnimationClips(params.animations ?? current?.animations ?? []),
    activeAnimationId:
      params.activeAnimationId !== undefined
        ? params.activeAnimationId
        : (current?.activeAnimationId ?? null),
    sky: cloneSkySettings(params.sky),
    targetId: params.targetId,
    timestamp: Date.now(),
  };

  const combined = [...truncated, nextEntry];
  const overflow = combined.length - (MAX_HISTORY_STEPS + 1);
  const bounded = overflow > 0 ? combined.slice(overflow) : combined;

  return {
    entries: bounded,
    cursor: bounded.length - 1,
  };
}

export function canUndoHistory(state: SceneHistoryState): boolean {
  return state.cursor > 0;
}

export function canRedoHistory(state: SceneHistoryState): boolean {
  return state.cursor < state.entries.length - 1;
}

export function undoHistoryStep(
  state: SceneHistoryState
): {nextState: SceneHistoryState; appliedLabel: string | null; targetEntry: HistoryEntry | null} {
  if (!canUndoHistory(state)) {
    return {nextState: state, appliedLabel: null, targetEntry: null};
  }
  const undoneEntry = state.entries[state.cursor];
  const nextCursor = state.cursor - 1;
  return {
    nextState: {entries: state.entries, cursor: nextCursor},
    appliedLabel: undoneEntry?.label ?? null,
    targetEntry: state.entries[nextCursor] ?? null,
  };
}

export function redoHistoryStep(
  state: SceneHistoryState
): {nextState: SceneHistoryState; appliedLabel: string | null; targetEntry: HistoryEntry | null} {
  if (!canRedoHistory(state)) {
    return {nextState: state, appliedLabel: null, targetEntry: null};
  }
  const nextCursor = state.cursor + 1;
  const redoneEntry = state.entries[nextCursor];
  return {
    nextState: {entries: state.entries, cursor: nextCursor},
    appliedLabel: redoneEntry?.label ?? null,
    targetEntry: redoneEntry ?? null,
  };
}

export function jumpToHistoryIndex(
  state: SceneHistoryState,
  targetIndex: number
): {nextState: SceneHistoryState; targetEntry: HistoryEntry | null} {
  if (
    targetIndex < 0 ||
    targetIndex >= state.entries.length ||
    targetIndex === state.cursor
  ) {
    return {nextState: state, targetEntry: null};
  }
  return {
    nextState: {entries: state.entries, cursor: targetIndex},
    targetEntry: state.entries[targetIndex] ?? null,
  };
}
