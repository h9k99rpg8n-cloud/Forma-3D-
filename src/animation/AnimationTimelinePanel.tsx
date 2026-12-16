import {Bone, Boxes, Layers, Plus} from 'lucide-react';
import {PointerEvent, RefObject, useRef} from 'react';
import {PrimitiveIcon} from '../scene/PrimitiveIcon';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {AnimationClipRecord, AnimationKeyframe, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {clampAnimationDuration} from './animationEval';
import {formatSecondsShort, formatTimecodeClock} from './animationSerialization';
import {DEFAULT_ANIMATION_DURATION, DEFAULT_TIMELINE_PX_PER_SEC} from './animationTypes';
import {TimelineTransportBar} from './TimelineTransportBar';

interface AnimationTimelinePanelProps {
  activeAnimation: AnimationClipRecord | null;
  currentTime: number;
  isPlaying: boolean;
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedLocked: boolean;
  boneTrackId?: string | null;
  boneTrackLabel?: string | null;
  selectedKeyframeId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  playheadElRef: RefObject<HTMLDivElement | null>;
  clockTextElRef: RefObject<HTMLSpanElement | null>;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePlayback: () => void;
  onSeekTime: (timeSec: number) => void;
  onAddKeyframe: () => void;
  onSelectKeyframe: (kf: AnimationKeyframe) => void;
  onPreviewMoveKeyframe: (nodeId: string, keyframeId: string, nextTimeSec: number) => void;
  onCommitMoveKeyframe: (nodeId: string, nodeName: string, keyframeId: string, nextTimeSec: number) => void;
  onDeleteKeyframe: (nodeId: string, nodeName: string, keyframeId: string) => void;
  onOpenCreateAnimation: () => void;
  onOpenClipsPopover: () => void;
}

export function AnimationTimelinePanel({
  activeAnimation,
  currentTime,
  isPlaying,
  selectedObject,
  selectedGroup,
  selectedLocked,
  boneTrackId = null,
  boneTrackLabel = null,
  selectedKeyframeId,
  canUndo,
  canRedo,
  playheadElRef,
  clockTextElRef,
  onUndo,
  onRedo,
  onTogglePlayback,
  onSeekTime,
  onAddKeyframe,
  onSelectKeyframe,
  onPreviewMoveKeyframe,
  onCommitMoveKeyframe,
  onDeleteKeyframe,
  onOpenCreateAnimation,
  onOpenClipsPopover,
}: AnimationTimelinePanelProps) {
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const scrubPointerRef = useRef<number | null>(null);
  const kfDragRef = useRef<{
    pointerId: number;
    keyframeId: string;
    startX: number;
    origTime: number;
    moved: boolean;
    lastTime: number;
  } | null>(null);

  const selectedTarget = selectedGroup ?? selectedObject;
  const isBoneTrack = Boolean(boneTrackId && selectedObject && !selectedGroup);
  const trackNodeId = isBoneTrack ? boneTrackId : (selectedTarget?.id ?? null);
  const trackNodeName = isBoneTrack ? (boneTrackLabel ?? selectedTarget?.name ?? 'Hueso') : (selectedTarget?.name ?? 'Sin objeto');
  const targetVisible = selectedObject
    ? selectedObject.visible !== false
    : selectedGroup
      ? selectedGroup.visible !== false
      : false;
  const canKeyframe = Boolean(selectedTarget && trackNodeId && targetVisible && !selectedLocked);
  const duration = clampAnimationDuration(activeAnimation?.duration ?? DEFAULT_ANIMATION_DURATION);
  const pxPerSec = DEFAULT_TIMELINE_PX_PER_SEC;
  const clipWidthPx = duration * pxPerSec;
  const canvasWidthPx = Math.max(260, Math.ceil(clipWidthPx + 28));

  const trackKeyframes: AnimationKeyframe[] =
    trackNodeId && activeAnimation ? (activeAnimation.tracks[trackNodeId] ?? []) : [];

  const activeSelectedKeyframe =
    (selectedKeyframeId ? trackKeyframes.find((k) => k.id === selectedKeyframeId) : undefined) ??
    trackKeyframes.find((k) => Math.abs(k.time - currentTime) <= 0.03) ??
    null;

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
    if (!drag.moved && Math.abs(dx) < 5) return;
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

  const wholeSeconds = Math.floor(duration + 1e-6);
  const interiorSeconds: number[] = [];
  for (let s = 0; s <= wholeSeconds; s++) {
    if (s < duration - 0.12) interiorSeconds.push(s);
  }
  const dotIntervals: number[] = [];
  for (let s = 0; s <= wholeSeconds; s++) dotIntervals.push(s);
  const durationLabel = formatSecondsShort(duration);

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto w-full rounded-2xl bg-[#11151E]/94 border border-white/15 shadow-2xl overflow-hidden select-none"
    >
      <TimelineTransportBar
        canUndo={canUndo}
        canRedo={canRedo}
        isPlaying={isPlaying}
        canKeyframe={canKeyframe}
        hasSelectedKeyframe={Boolean(activeSelectedKeyframe && trackNodeId)}
        onUndo={onUndo}
        onRedo={onRedo}
        onTogglePlayback={onTogglePlayback}
        onAddKeyframe={onAddKeyframe}
        onDeleteSelectedKeyframe={() => {
          if (activeSelectedKeyframe && trackNodeId) {
            onDeleteKeyframe(trackNodeId, trackNodeName, activeSelectedKeyframe.id);
          }
        }}
      />

      {/* Synchronized Timeline Ruler & Track Area */}
      <div className="relative overflow-x-auto no-scrollbar">
        <div className="flex min-w-full w-max items-stretch">
          {/* Sticky Left Column: Time readout + Selected object/bone row */}
          <div className="sticky left-0 z-20 w-[124px] sm:w-[152px] shrink-0 bg-[#121620] border-r border-white/10">
            <div className="h-7 px-2.5 flex items-center border-b border-white/10 bg-[#0F131C]">
              <span
                ref={clockTextElRef}
                className="text-xs font-mono-tabular font-semibold text-[#E5E7EB] truncate"
              >
                {formatTimecodeClock(currentTime)} · {formatSecondsShort(currentTime)}
              </span>
            </div>

            <div className="h-[52px] px-2.5 flex items-center gap-2">
              {isBoneTrack ? (
                <Bone className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              ) : selectedGroup ? (
                <Boxes className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
              ) : selectedObject ? (
                <PrimitiveIcon
                  kind={selectedObject.kind}
                  className="w-4 h-4 text-blue-300 shrink-0"
                />
              ) : (
                <Layers className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
              )}
              <span className="text-xs sm:text-sm font-medium text-[#F3F4F6] truncate">
                {selectedTarget ? trackNodeName : 'Sin objeto'}
              </span>
            </div>
          </div>

          {/* Right Track Area */}
          <div
            ref={trackAreaRef}
            className="relative flex-1 bg-[#0D1017]"
            style={{minWidth: `${canvasWidthPx}px`}}
          >
            {/* Seconds Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              onPointerCancel={handleRulerPointerUp}
              className="relative h-7 border-b border-white/10 bg-[#131823] touch-none cursor-ew-resize"
            >
              {interiorSeconds.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 flex items-center pointer-events-none"
                  style={{left: `${sec * pxPerSec}px`}}
                >
                  {sec > 0 && <span className="w-px h-2 self-end bg-white/20" />}
                  <span className="pl-1 text-[11px] font-mono-tabular font-medium text-[#9CA3AF]">
                    {sec}s
                  </span>
                </div>
              ))}
              {dotIntervals.map((sec) =>
                [0.2, 0.4, 0.6, 0.8].map((frac) => {
                  const t = sec + frac;
                  if (t >= duration - 0.04) return null;
                  return (
                    <span
                      key={`${sec}-${frac}`}
                      className="absolute top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/25 pointer-events-none"
                      style={{left: `${t * pxPerSec}px`}}
                    />
                  );
                })
              )}
              <div
                className="absolute top-0 bottom-0 flex items-center -translate-x-full pointer-events-none"
                style={{left: `${clipWidthPx}px`}}
              >
                <span className="pr-1 text-[11px] font-mono-tabular font-semibold text-sky-300">
                  {durationLabel}
                </span>
                <span className="w-px h-full bg-sky-400/50" />
              </div>
            </div>

            {/* Track Row: Active Clip Bar + Keyframe Diamonds */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              onPointerCancel={handleRulerPointerUp}
              className="relative h-[52px] flex items-center touch-none"
            >
              {activeAnimation ? (
                <div
                  className="relative h-[40px] rounded-md bg-[#1F5692]/85 border border-sky-400/55 flex items-center overflow-hidden"
                  style={{width: `${clipWidthPx}px`}}
                >
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenClipsPopover();
                    }}
                    className="px-2.5 py-0.5 text-left truncate max-w-full cursor-pointer touch-manipulation"
                    title="Cambiar o editar animación"
                  >
                    <p className="text-xs font-semibold text-white truncate leading-tight">
                      {activeAnimation.name}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-sky-100/85 leading-tight">
                      {durationLabel}
                    </p>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onOpenCreateAnimation}
                  className="ml-2 h-9 px-3 rounded-lg border border-dashed border-sky-400/45 bg-sky-500/10 text-xs font-medium text-sky-200 hover:bg-sky-500/20 cursor-pointer touch-manipulation"
                >
                  Toca + o Keyframe para animar
                </button>
              )}

              {/* Keyframe Diamonds */}
              {trackKeyframes.map((kf) => {
                const isSelected = kf.id === activeSelectedKeyframe?.id;
                return (
                  <button
                    key={kf.id}
                    type="button"
                    onPointerDown={(e) => handleKfPointerDown(kf, e)}
                    onPointerMove={handleKfPointerMove}
                    onPointerUp={(e) => handleKfPointerUp(kf, e)}
                    onPointerCancel={(e) => handleKfPointerUp(kf, e)}
                    aria-label={`Keyframe en ${formatSecondsShort(kf.time)}`}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 w-9 h-10 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
                    style={{left: `${kf.time * pxPerSec}px`}}
                  >
                    <span
                      className={`w-3.5 h-3.5 rotate-45 rounded-[2px] border transition-transform ${
                        isSelected
                          ? 'bg-amber-300 border-white scale-115 shadow-[0_0_8px_rgba(252,211,77,0.8)]'
                          : 'bg-cyan-300 border-[#0D1017] shadow-md'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* White Playhead Needle (DOM transform updated directly during 60fps playback) */}
            <div
              ref={playheadElRef}
              className="pointer-events-none absolute top-0 bottom-0 left-0 z-30 w-[2px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]"
              style={{transform: `translate3d(${(currentTime * pxPerSec).toFixed(2)}px, 0, 0)`}}
            >
              <div className="w-3 h-2.5 -translate-x-[5px] bg-white rounded-b-sm" />
            </div>
          </div>

          {/* Sticky Right + Button to add new animation clip */}
          <div className="sticky right-0 z-20 flex flex-col bg-[#11151E]/95 border-l border-white/10">
            <div className="h-7 border-b border-white/10 bg-[#131823]" />
            <div className="h-[52px] px-2 flex items-center justify-center">
              <button
                type="button"
                onClick={onOpenCreateAnimation}
                aria-label="Nueva animación"
                title="Nueva animación"
                className="w-10 h-10 rounded-xl bg-[#3898E8] hover:bg-[#49A5F2] active:scale-[0.95] text-white flex items-center justify-center shadow-lg transition-all cursor-pointer touch-manipulation"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
