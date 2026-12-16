import {RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {
  EditorSettings,
  EditorShortcutRule,
  LightKind,
  PrimitiveKind,
  ShortcutActionId,
  ShortcutTriggerId,
} from '../types/forma';
import {
  executeShortcutAction,
  KEY_CODE_TO_TRIGGER,
  ShortcutExecutionHandlers,
} from './shortcutActionExecutor';

interface UseViewportShortcutsParams extends ShortcutExecutionHandlers {
  mountRef: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  shortcuts: EditorShortcutRule[];
  editorSettings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
  onAddLight: (kind: LightKind) => void;
  onAddPrimitive: (kind: PrimitiveKind) => void;
  onAddCamera: () => void;
  onToggleEditorMode: () => void;
  onToggleCameraPreview: () => void;
  onResetCamera: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function useViewportShortcuts(params: UseViewportShortcutsParams) {
  const {mountRef, enabled, shortcuts} = params;
  const [shortcutNotice, setShortcutNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const latestRef = useRef(params);
  latestRef.current = params;

  const showNotice = useCallback((text: string) => {
    setShortcutNotice(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setShortcutNotice(null);
      noticeTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const executeAction = useCallback(
    (action: ShortcutActionId) => {
      showNotice(executeShortcutAction(action, latestRef.current));
    },
    [showNotice]
  );

  const fireTrigger = useCallback(
    (trigger: ShortcutTriggerId): boolean => {
      const matching = latestRef.current.shortcuts.filter(
        (rule) => rule.enabled && rule.trigger === trigger
      );
      if (matching.length === 0) return false;
      for (const rule of matching) {
        executeAction(rule.action);
      }
      return true;
    },
    [executeAction]
  );

  useEffect(() => {
    const el = mountRef.current;
    if (!enabled || !el) return;

    const active = new Map<number, {sx: number; sy: number; maxMove: number}>();
    let gestureStartTime = 0;
    let maxPointers = 0;
    let gestureMaxMove = 0;
    let gestureCancelled = false;
    let longPressFired = false;
    let longPressTimer: number | null = null;
    let lastSingleTap: {time: number; x: number; y: number} | null = null;

    const clearLongPress = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const resetGesture = () => {
      clearLongPress();
      maxPointers = 0;
      gestureMaxMove = 0;
      gestureCancelled = false;
      longPressFired = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (active.size === 0) {
        gestureStartTime = performance.now();
        maxPointers = 1;
        gestureMaxMove = 0;
        gestureCancelled = false;
        longPressFired = false;
        const hasLongPress = latestRef.current.shortcuts.some(
          (r) => r.enabled && r.trigger === 'long_press'
        );
        if (hasLongPress) {
          clearLongPress();
          longPressTimer = window.setTimeout(() => {
            longPressTimer = null;
            if (active.size === 1 && maxPointers === 1 && gestureMaxMove <= 10 && !gestureCancelled) {
              longPressFired = fireTrigger('long_press');
            }
          }, 520);
        }
      } else {
        clearLongPress();
        maxPointers = Math.max(maxPointers, active.size + 1);
      }
      active.set(e.pointerId, {sx: e.clientX, sy: e.clientY, maxMove: 0});
    };

    const onPointerMove = (e: PointerEvent) => {
      const entry = active.get(e.pointerId);
      if (!entry) return;
      const dist = Math.hypot(e.clientX - entry.sx, e.clientY - entry.sy);
      if (dist > entry.maxMove) entry.maxMove = dist;
      if (dist > gestureMaxMove) gestureMaxMove = dist;
      if (gestureMaxMove > 10) clearLongPress();
    };

    const finishPointer = (e: PointerEvent, cancelled: boolean) => {
      const entry = active.get(e.pointerId);
      if (entry) {
        const dist = Math.hypot(e.clientX - entry.sx, e.clientY - entry.sy);
        if (dist > gestureMaxMove) gestureMaxMove = dist;
        active.delete(e.pointerId);
      }
      if (cancelled) gestureCancelled = true;
      if (active.size > 0) return;

      clearLongPress();
      const now = performance.now();
      const elapsed = now - gestureStartTime;
      if (!gestureCancelled && !longPressFired) {
        if (maxPointers === 2 && elapsed <= 300 && gestureMaxMove <= 14) {
          fireTrigger('two_finger_tap');
        } else if (maxPointers === 3 && elapsed <= 360 && gestureMaxMove <= 18) {
          fireTrigger('three_finger_tap');
        } else if (maxPointers === 1 && elapsed <= 220 && gestureMaxMove <= 10) {
          if (
            lastSingleTap &&
            now - lastSingleTap.time <= 290 &&
            Math.hypot(e.clientX - lastSingleTap.x, e.clientY - lastSingleTap.y) <= 22
          ) {
            lastSingleTap = null;
            fireTrigger('double_tap');
          } else {
            lastSingleTap = {time: now, x: e.clientX, y: e.clientY};
          }
        }
      }
      resetGesture();
    };

    const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
    const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      const trigger = KEY_CODE_TO_TRIGGER[e.code];
      if (trigger && fireTrigger(trigger)) {
        e.preventDefault();
      }
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearLongPress();
      active.clear();
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled, fireTrigger, mountRef, shortcuts]);

  return {shortcutNotice};
}
