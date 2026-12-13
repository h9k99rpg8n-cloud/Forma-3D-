import {PointerEvent, TouchEvent, useEffect, useRef, useState} from 'react';

export function useSwipeDrawer(open: boolean, onClose: () => void) {
  const [kbMaxHeight, setKbMaxHeight] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastDx: number;
    lastDy: number;
    isWide: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setKbMaxHeight(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    const vv = window.visualViewport;
    const syncViewport = () => {
      if (!vv) return;
      const keyboardOpen = vv.height < window.innerHeight - 90;
      setKbMaxHeight(
        keyboardOpen ? Math.max(220, Math.floor(vv.height - 16)) : null
      );
    };
    syncViewport();
    vv?.addEventListener('resize', syncViewport);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      vv?.removeEventListener('resize', syncViewport);
    };
  }, [open, onClose]);

  const stopCanvasBleed = (
    e: PointerEvent<HTMLElement> | TouchEvent<HTMLElement>
  ) => {
    e.stopPropagation();
  };

  const handleHeaderPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      lastDy: 0,
      isWide: window.innerWidth >= 768,
    };
  };

  const handleHeaderPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId || !sheetRef.current) return;
    e.stopPropagation();
    const dx = Math.max(0, e.clientX - state.startX);
    const dy = Math.max(0, e.clientY - state.startY);
    state.lastDx = dx;
    state.lastDy = dy;
    sheetRef.current.style.transition = 'none';
    sheetRef.current.style.transform = state.isWide
      ? `translate3d(${dx}px, 0, 0)`
      : `translate3d(0, ${dy}px, 0)`;
  };

  const finishHeaderDrag = (
    e: PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (sheetRef.current) {
      sheetRef.current.style.transition = '';
      sheetRef.current.style.transform = '';
    }
    if (cancelled) return;
    if (state.isWide ? state.lastDx > 64 : state.lastDy > 60) {
      onClose();
    }
  };

  return {
    sheetRef,
    kbMaxHeight,
    stopCanvasBleed,
    handleHeaderPointerDown,
    handleHeaderPointerMove,
    finishHeaderDrag,
  };
}
