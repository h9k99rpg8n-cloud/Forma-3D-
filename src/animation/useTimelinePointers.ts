import {PointerEvent, RefObject, useRef} from 'react';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {AnimationKeyframe} from '../types/forma';

export function useTimelinePointers(params: {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  trackAreaRef: RefObject<HTMLDivElement | null>;
  trackNodeId: string | null;
  trackNodeName: string;
  duration: number;
  pxPerSec: number;
  clipWidthPx: number;
  onSeekTime: (timeSec: number) => void;
  onSelectKeyframe: (kf: AnimationKeyframe | null) => void;
  onPreviewMoveKeyframe: (nodeId: string, keyframeId: string, nextTimeSec: number) => void;
  onCommitMoveKeyframe: (nodeId: string, nodeName: string, keyframeId: string, nextTimeSec: number) => void;
  onOpenClipsPopover: () => void;
}) {
  const {
    scrollContainerRef,
    trackAreaRef,
    trackNodeId,
    trackNodeName,
    duration,
    pxPerSec,
    clipWidthPx,
    onSeekTime,
    onSelectKeyframe,
    onPreviewMoveKeyframe,
    onCommitMoveKeyframe,
    onOpenClipsPopover,
  } = params;

  const scrubPointerRef = useRef<number | null>(null);
  const panStateRef = useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
    onClipButton: boolean;
  } | null>(null);
  const kfDragRef = useRef<{
    pointerId: number;
    keyframeId: string;
    startX: number;
    origTime: number;
    moved: boolean;
    lastTime: number;
  } | null>(null);

  const clientXToTime = (clientX: number): number => {
    const el = trackAreaRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(clipWidthPx, clientX - rect.left));
    return x / pxPerSec;
  };

  const handleRulerPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    stopSceneEventBleed(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubPointerRef.current = e.pointerId;
    onSeekTime(clientXToTime(e.clientX));
  };

  const handleRulerPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (scrubPointerRef.current !== e.pointerId) return;
    stopSceneEventBleed(e);
    onSeekTime(clientXToTime(e.clientX));
  };

  const handleRulerPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (scrubPointerRef.current !== e.pointerId) return;
    stopSceneEventBleed(e);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    scrubPointerRef.current = null;
  };

  const handleTrackPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    stopSceneEventBleed(e);
    const scroller = scrollContainerRef.current;
    const targetEl = e.target as HTMLElement | null;
    const onClipButton = Boolean(targetEl?.closest('[data-clip-trigger="true"]'));
    panStateRef.current = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startScrollLeft: scroller?.scrollLeft ?? 0,
      moved: false,
      onClipButton,
    };
    if (e.pointerType !== 'touch') {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const pan = panStateRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    const dx = e.clientX - pan.startX;
    if (Math.abs(dx) > 6 || Math.abs(scroller.scrollLeft - pan.startScrollLeft) > 4) {
      pan.moved = true;
    }
    if (pan.pointerType !== 'touch' && pan.moved) {
      scroller.scrollLeft = pan.startScrollLeft - dx;
    }
  };

  const handleTrackPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const pan = panStateRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    stopSceneEventBleed(e);
    if (pan.pointerType !== 'touch' && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const scroller = scrollContainerRef.current;
    const scrollMoved = scroller ? Math.abs(scroller.scrollLeft - pan.startScrollLeft) > 4 : false;
    const wasTap = !pan.moved && !scrollMoved;
    panStateRef.current = null;
    if (!wasTap) return;
    if (pan.onClipButton) onOpenClipsPopover();
    else onSeekTime(clientXToTime(e.clientX));
  };

  const handleTrackPointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    const pan = panStateRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      if (pan.pointerType !== 'touch' && e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      panStateRef.current = null;
    }
  };

  const handleKfPointerDown = (kf: AnimationKeyframe, e: PointerEvent<HTMLButtonElement>) => {
    stopSceneEventBleed(e);
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    kfDragRef.current = {
      pointerId: e.pointerId,
      keyframeId: kf.id,
      startX: e.clientX,
      origTime: kf.time,
      moved: false,
      lastTime: kf.time,
    };
  };

  const handleKfPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const drag = kfDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !trackNodeId) return;
    stopSceneEventBleed(e);
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 10) return;
    drag.moved = true;
    const nextT = Math.max(0, Math.min(duration, drag.origTime + dx / pxPerSec));
    drag.lastTime = nextT;
    onPreviewMoveKeyframe(trackNodeId, drag.keyframeId, nextT);
  };

  const handleKfPointerUp = (kf: AnimationKeyframe, e: PointerEvent<HTMLButtonElement>) => {
    const drag = kfDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    stopSceneEventBleed(e);
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    kfDragRef.current = null;
    if (drag.moved && trackNodeId) {
      onCommitMoveKeyframe(trackNodeId, trackNodeName, drag.keyframeId, drag.lastTime);
    } else {
      onSelectKeyframe(kf);
    }
  };

  const handleKfPointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
    const drag = kfDragRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      kfDragRef.current = null;
    }
  };

  return {
    handleRulerPointerDown,
    handleRulerPointerMove,
    handleRulerPointerUp,
    handleTrackPointerDown,
    handleTrackPointerMove,
    handleTrackPointerUp,
    handleTrackPointerCancel,
    handleKfPointerDown,
    handleKfPointerMove,
    handleKfPointerUp,
    handleKfPointerCancel,
  };
}
