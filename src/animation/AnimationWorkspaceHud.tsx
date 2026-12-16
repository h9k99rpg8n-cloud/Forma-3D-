import {useState} from 'react';
import {InlineTransformStrip, TransformStripTarget} from '../scene/InlineTransformStrip';
import {ContextualPanelId} from '../scene/BottomContextualBar';
import {AnimationClipRecord, SceneGroupRecord, SceneObjectRecord, TransformToolMode} from '../types/forma';
import {AnimationBottomDock} from './AnimationBottomDock';
import {AnimationClipsPopover} from './AnimationClipsPopover';
import {AnimationCreateModal} from './AnimationCreateModal';
import {AnimationTimelinePanel} from './AnimationTimelinePanel';
import {evaluateTrackAtTime} from './animationEval';
import {ObjectTransformTuple} from './animationTypes';
import {useSceneAnimationState} from './useSceneAnimationState';

interface AnimationWorkspaceHudProps {
  anim: ReturnType<typeof useSceneAnimationState>;
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedLocked: boolean;
  liveAnimPose: (ObjectTransformTuple & {id: string}) | null;
  activePanel: ContextualPanelId;
  activeTool: TransformToolMode;
  numericStripOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onOpenSceneList: () => void;
  onPreviewAnimTransform: (
    id: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number]
  ) => void;
  onCommitAnimNumericTransform: (
    id: string,
    mode: 'move' | 'rotate' | 'scale',
    nextValues: [number, number, number]
  ) => void;
  onResetAnimTransformGroup: (id: string, mode: 'move' | 'rotate' | 'scale') => void;
}

export function AnimationWorkspaceHud({
  anim,
  selectedObject,
  selectedGroup,
  selectedLocked,
  liveAnimPose,
  activePanel,
  activeTool,
  numericStripOpen,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSelectTransformGroup,
  onOpenSceneList,
  onPreviewAnimTransform,
  onCommitAnimNumericTransform,
  onResetAnimTransformGroup,
}: AnimationWorkspaceHudProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingClip, setEditingClip] = useState<AnimationClipRecord | null>(null);
  const [clipsOpen, setClipsOpen] = useState(false);

  const selectedTarget = selectedGroup ?? selectedObject;
  const targetVisible = selectedObject
    ? selectedObject.visible !== false
    : selectedGroup
      ? selectedGroup.visible !== false
      : false;

  const baseTargetPose: ObjectTransformTuple | null = selectedTarget
    ? {
        position: [...selectedTarget.position],
        rotation: selectedTarget.rotation ? [...selectedTarget.rotation] : [0, 0, 0],
        scale: selectedTarget.scale ? [...selectedTarget.scale] : [1, 1, 1],
      }
    : null;

  const currentEvaluatedPose =
    selectedTarget && baseTargetPose
      ? liveAnimPose?.id === selectedTarget.id
        ? liveAnimPose
        : (evaluateTrackAtTime(
            anim.activeAnimation?.tracks[selectedTarget.id],
            anim.currentTime
          ) ?? baseTargetPose)
      : null;

  const activeStripTarget: TransformStripTarget | null =
    selectedTarget && currentEvaluatedPose
      ? {
          id: selectedTarget.id,
          name: selectedTarget.name,
          kind: selectedObject?.kind,
          position: currentEvaluatedPose.position,
          rotation: currentEvaluatedPose.rotation,
          scale: currentEvaluatedPose.scale,
        }
      : null;

  const stripMode = activeTool === 'select' ? null : activeTool;
  const canShowStrip =
    Boolean(activeStripTarget && targetVisible) &&
    !selectedLocked &&
    stripMode !== null &&
    numericStripOpen &&
    activePanel === null;

  const handleAddKeyframe = () => {
    if (!selectedTarget || !targetVisible || selectedLocked) return;
    anim.addKeyframeAtCurrentTime(selectedTarget.id, selectedTarget.name, {
      position: [...selectedTarget.position],
      rotation: selectedTarget.rotation ? [...selectedTarget.rotation] : [0, 0, 0],
      scale: selectedTarget.scale ? [...selectedTarget.scale] : [1, 1, 1],
    });
  };

  const suggestedName = `Animación ${anim.animations.length + 1}`;

  return (
    <>
      <div
        className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none flex flex-col gap-1.5"
        style={{
          paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 6px) + 0.65rem)',
          paddingLeft: 'calc(max(env(safe-area-inset-left, 0px), 6px) + 0.65rem)',
          paddingRight: 'calc(max(env(safe-area-inset-right, 0px), 6px) + 0.65rem)',
        }}
      >
        {canShowStrip && stripMode && activeStripTarget && (
          <div className="w-full flex justify-center">
            <InlineTransformStrip
              mode={stripMode}
              subMode="object"
              subTarget={null}
              subValues={null}
              selectedObject={activeStripTarget}
              onPreviewTransform={onPreviewAnimTransform}
              onCommitNumericTransform={onCommitAnimNumericTransform}
              onResetGroup={onResetAnimTransformGroup}
              onPreviewSubTransform={() => {}}
              onCommitNumericSubTransform={() => {}}
              onResetSubGroup={() => {}}
              onOpenSceneList={onOpenSceneList}
            />
          </div>
        )}

        {anim.animNotice && (
          <div className="w-full flex justify-center animate-forma-fade">
            <div className="px-3 py-1 rounded-full bg-[#141821]/92 border border-cyan-400/45 text-xs font-medium text-cyan-200 shadow-lg">
              {anim.animNotice}
            </div>
          </div>
        )}

        <AnimationTimelinePanel
          activeAnimation={anim.activeAnimation}
          currentTime={anim.currentTime}
          isPlaying={anim.isPlaying}
          selectedObject={selectedObject}
          selectedGroup={selectedGroup}
          selectedLocked={selectedLocked}
          selectedKeyframeId={anim.selectedKeyframeId}
          canUndo={canUndo}
          canRedo={canRedo}
          playheadElRef={anim.playheadElRef}
          clockTextElRef={anim.clockTextElRef}
          onUndo={onUndo}
          onRedo={onRedo}
          onTogglePlayback={anim.togglePlayback}
          onSeekTime={anim.seekTime}
          onAddKeyframe={handleAddKeyframe}
          onSelectKeyframe={anim.selectKeyframe}
          onPreviewMoveKeyframe={anim.previewMoveKeyframe}
          onCommitMoveKeyframe={anim.commitMoveKeyframe}
          onDeleteKeyframe={anim.deleteKeyframeById}
          onOpenCreateAnimation={() => {
            setEditingClip(null);
            setCreateOpen(true);
          }}
          onOpenClipsPopover={() => setClipsOpen(true)}
        />

        <AnimationBottomDock
          selectedObject={selectedObject}
          selectedGroup={selectedGroup}
          selectedLocked={selectedLocked}
          activeTool={activeTool}
          animationsCount={anim.animations.length}
          clipsModalOpen={clipsOpen}
          sceneListOpen={activePanel === 'scene'}
          onSelectTransformGroup={onSelectTransformGroup}
          onOpenClipsModal={() => setClipsOpen(true)}
          onOpenSceneList={onOpenSceneList}
        />
      </div>

      <AnimationCreateModal
        open={createOpen}
        mode={editingClip ? 'edit' : 'create'}
        initialName={editingClip?.name ?? ''}
        initialDuration={editingClip?.duration ?? 2}
        suggestedName={suggestedName}
        onClose={() => {
          setCreateOpen(false);
          setEditingClip(null);
        }}
        onSubmit={(name, duration) => {
          if (editingClip) anim.updateAnimationMeta(editingClip.id, {name, duration});
          else anim.createAnimation(name, duration);
        }}
      />

      <AnimationClipsPopover
        open={clipsOpen}
        animations={anim.animations}
        activeAnimationId={anim.activeAnimationId}
        onClose={() => setClipsOpen(false)}
        onSelect={anim.selectAnimation}
        onOpenCreate={() => {
          setEditingClip(null);
          setCreateOpen(true);
        }}
        onEditClip={(clip) => {
          setEditingClip(clip);
          setCreateOpen(true);
        }}
        onDeleteClip={anim.deleteAnimation}
      />
    </>
  );
}
