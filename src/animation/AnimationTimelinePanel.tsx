import {Bone, Boxes, ChevronLeft, ChevronRight, Layers, Plus} from 'lucide-react';
import {RefObject, useRef} from 'react';
import {PrimitiveIcon} from '../scene/PrimitiveIcon';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {AnimationClipRecord, AnimationKeyframe, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {clampAnimationDuration} from './animationEval';
import {formatSecondsShort, formatTimecodeClock} from './animationSerialization';
import {DEFAULT_ANIMATION_DURATION, DEFAULT_TIMELINE_PX_PER_SEC} from './animationTypes';
import {TimelineRulerBar} from './TimelineRulerBar';
import {TimelineTransportBar} from './TimelineTransportBar';
import {useTimelinePointers} from './useTimelinePointers';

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
  hasCopiedPose: boolean;
  curveMenuOpen: boolean;
  minimized: boolean;
  canUndo: boolean;
  canRedo: boolean;
  playheadElRef: RefObject<HTMLDivElement | null>;
  clockTextElRef: RefObject<HTMLSpanElement | null>;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePlayback: () => void;
  onCopySelected: () => void;
  onPasteAtCurrent: () => void;
  onToggleCurveMenu: () => void;
  onAddKeyframe: () => void;
  onToggleMinimized: () => void;
  onSeekTime: (timeSec: number) => void;
  onSelectKeyframe: (kf: AnimationKeyframe | null) => void;
  onPreviewMoveKeyframe: (nodeId: string, keyframeId: string, nextTimeSec: number) => void;
  onCommitMoveKeyframe: (nodeId: string, nodeName: string, keyframeId: string, nextTimeSec: number) => void;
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
  hasCopiedPose,
  curveMenuOpen,
  minimized,
  canUndo,
  canRedo,
  playheadElRef,
  clockTextElRef,
  onUndo,
  onRedo,
  onTogglePlayback,
  onCopySelected,
  onPasteAtCurrent,
  onToggleCurveMenu,
  onAddKeyframe,
  onToggleMinimized,
  onSeekTime,
  onSelectKeyframe,
  onPreviewMoveKeyframe,
  onCommitMoveKeyframe,
  onOpenCreateAnimation,
  onOpenClipsPopover,
}: AnimationTimelinePanelProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);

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
  const canvasWidthPx = Math.max(560, Math.ceil(clipWidthPx + 280));

  const trackKeyframes: AnimationKeyframe[] =
    trackNodeId && activeAnimation ? (activeAnimation.tracks[trackNodeId] ?? []) : [];

  const activeSelectedKeyframe =
    (selectedKeyframeId ? trackKeyframes.find((k) => k.id === selectedKeyframeId) : undefined) ??
    trackKeyframes.find((k) => Math.abs(k.time - currentTime) <= 0.03) ??
    null;

  const {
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
  } = useTimelinePointers({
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
  });

  const durationLabel = formatSecondsShort(duration);
  const showExpandedTrack = !minimized && Boolean(selectedTarget);

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto w-full max-w-full min-w-0 rounded-2xl bg-[#11151E]/95 border border-white/15 shadow-2xl overflow-hidden select-none"
    >
      <TimelineTransportBar
        canUndo={canUndo}
        canRedo={canRedo}
        isPlaying={isPlaying}
        canKeyframe={canKeyframe}
        hasSelectedKeyframe={Boolean(activeSelectedKeyframe && trackNodeId)}
        hasCopiedPose={hasCopiedPose}
        curveMenuOpen={curveMenuOpen}
        hasActiveClip={Boolean(activeAnimation)}
        onUndo={onUndo}
        onRedo={onRedo}
        onTogglePlayback={onTogglePlayback}
        onCopySelected={() => {
          if (activeSelectedKeyframe) onCopySelected();
        }}
        onPasteAtCurrent={onPasteAtCurrent}
        onToggleCurveMenu={onToggleCurveMenu}
        onAddKeyframe={onAddKeyframe}
      />

      {showExpandedTrack ? (
        <div className="flex w-full max-w-full min-w-0 items-stretch">
          <div className="w-[116px] sm:w-[144px] shrink-0 bg-[#121620] border-r border-white/10">
            <div className="h-7 px-2 flex items-center border-b border-white/10 bg-[#0F131C]">
              <span
                ref={clockTextElRef}
                className="text-xs font-mono-tabular font-semibold text-[#E5E7EB] truncate"
              >
                {formatTimecodeClock(currentTime)} · {formatSecondsShort(currentTime)}
              </span>
            </div>

            <div className="h-[52px] pl-2 pr-1 flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 min-w-0">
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
                <span className="text-sm sm:text-base font-medium text-[#F3F4F6] truncate">
                  {trackNodeName}
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleMinimized}
                aria-label="Contraer pista"
                title="Contraer pista"
                className="w-5 h-7 rounded-l-md bg-white/90 text-[#11151E] flex items-center justify-center shrink-0 hover:bg-white cursor-pointer touch-manipulation"
              >
                <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            className="flex-1 min-w-0 overflow-x-auto no-scrollbar bg-[#0D1017] touch-pan-x"
          >
            <div
              ref={trackAreaRef}
              className="relative"
              style={{width: `${canvasWidthPx}px`}}
            >
              <TimelineRulerBar
                duration={duration}
                pxPerSec={pxPerSec}
                clipWidthPx={clipWidthPx}
                durationLabel={durationLabel}
                onPointerDown={handleRulerPointerDown}
                onPointerMove={handleRulerPointerMove}
                onPointerUp={handleRulerPointerUp}
              />

              <div
                onPointerDown={handleTrackPointerDown}
                onPointerMove={handleTrackPointerMove}
                onPointerUp={handleTrackPointerUp}
                onPointerCancel={handleTrackPointerCancel}
                className="relative h-[52px] flex items-center touch-pan-x cursor-grab active:cursor-grabbing"
              >
                {activeAnimation ? (
                  <div
                    className="relative h-[40px] rounded-md bg-[#1F5692]/85 border border-sky-400/55 flex items-center overflow-hidden"
                    style={{width: `${clipWidthPx}px`}}
                  >
                    <button
                      type="button"
                      data-clip-trigger="true"
                      className="px-2.5 py-0.5 text-left truncate max-w-full cursor-pointer touch-pan-x"
                      title="Cambiar o editar animación"
                    >
                      <p className="text-sm font-semibold text-white truncate leading-tight">
                        {activeAnimation.name}
                      </p>
                      <p className="text-xs font-mono-tabular text-sky-100/85 leading-tight">
                        {durationLabel}
                      </p>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenCreateAnimation}
                    className="ml-2 h-9 px-3 rounded-xl border border-dashed border-sky-400/45 bg-sky-500/10 text-sm font-medium text-sky-200 hover:bg-sky-500/20 cursor-pointer touch-manipulation"
                  >
                    Toca + o Keyframe para animar
                  </button>
                )}

                {trackKeyframes.map((kf) => {
                  const isSelected = kf.id === activeSelectedKeyframe?.id;
                  return (
                    <button
                      key={kf.id}
                      type="button"
                      onPointerDown={(e) => handleKfPointerDown(kf, e)}
                      onPointerMove={handleKfPointerMove}
                      onPointerUp={(e) => handleKfPointerUp(kf, e)}
                      onPointerCancel={handleKfPointerCancel}
                      aria-label={`Keyframe en ${formatSecondsShort(kf.time)}`}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 w-10 h-11 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
                      style={{left: `${kf.time * pxPerSec}px`}}
                    >
                      <span
                        className={`w-4 h-4 rotate-45 rounded-[2px] border transition-transform ${
                          isSelected
                            ? 'bg-amber-300 border-white scale-115 shadow-[0_0_8px_rgba(252,211,77,0.85)]'
                            : 'bg-cyan-300 border-[#0D1017] shadow-md'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div
                ref={playheadElRef}
                className="pointer-events-none absolute top-0 bottom-0 left-0 z-30 w-[2px] bg-white shadow-[0_0_6px_rgba(255,255,255,0.6)]"
                style={{transform: `translate3d(${(currentTime * pxPerSec).toFixed(2)}px, 0, 0)`}}
              >
                <div className="w-3 h-2.5 -translate-x-[5px] bg-white rounded-b-sm" />
              </div>
            </div>
          </div>

          <div className="shrink-0 flex flex-col bg-[#11151E]/95 border-l border-white/10">
            <div className="h-7 border-b border-white/10 bg-[#131823]" />
            <div className="h-[52px] px-1.5 flex items-center justify-center">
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
      ) : (
        <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-[#0E121A]">
          <button
            type="button"
            onClick={onToggleMinimized}
            aria-label="Expandir pista"
            className="min-h-[34px] px-2 rounded-lg bg-white/10 text-white text-sm font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer touch-manipulation"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
            <span className="truncate max-w-[110px]">{trackNodeName}</span>
          </button>
          <span
            ref={clockTextElRef}
            className="text-sm font-mono-tabular font-semibold text-[#E5E7EB] truncate"
          >
            {formatTimecodeClock(currentTime)} · {formatSecondsShort(currentTime)}
          </span>
          <button
            type="button"
            onClick={onOpenCreateAnimation}
            aria-label="Nueva animación"
            className="min-h-[34px] px-2.5 rounded-xl bg-[#3898E8] text-white text-sm font-semibold flex items-center gap-1 shrink-0 cursor-pointer touch-manipulation"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Clip</span>
          </button>
        </div>
      )}
    </div>
  );
}
