import {useEffect, useState} from 'react';
import {AnimationBoneEditorPanel} from '../bones/AnimationBoneEditorPanel';
import {makeBoneTrackId} from '../bones/boneTypes';
import {useObjectBonesState} from '../bones/useObjectBonesState';
import {ContextualPanelId} from '../scene/BottomContextualBar';
import {InlineTransformStrip, TransformStripTarget} from '../scene/InlineTransformStrip';
import {AnimationClipRecord, SceneGroupRecord, SceneObjectRecord, TransformToolMode} from '../types/forma';
import {AnimationBottomDock} from './AnimationBottomDock';
import {AnimationClipsPopover} from './AnimationClipsPopover';
import {AnimationCreateModal} from './AnimationCreateModal';
import {AnimationTimelinePanel} from './AnimationTimelinePanel';
import {evaluateTrackAtTime} from './animationEval';
import {ObjectTransformTuple} from './animationTypes';
import {KeyframeActionStrip} from './KeyframeActionStrip';
import {useSceneAnimationState} from './useSceneAnimationState';

interface AnimationWorkspaceHudProps {
  anim: ReturnType<typeof useSceneAnimationState>;
  bones: ReturnType<typeof useObjectBonesState>;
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
  onDeselect: () => void;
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
  bones,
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
  onDeselect,
  onSelectTransformGroup,
  onOpenSceneList,
  onPreviewAnimTransform,
  onCommitAnimNumericTransform,
  onResetAnimTransformGroup,
}: AnimationWorkspaceHudProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingClip, setEditingClip] = useState<AnimationClipRecord | null>(null);
  const [clipsOpen, setClipsOpen] = useState(false);
  const [timelineMinimized, setTimelineMinimized] = useState(false);
  const [curveMenuOpen, setCurveMenuOpen] = useState(false);

  const selectedTarget = selectedGroup ?? selectedObject;
  const selectedTargetId = selectedTarget?.id ?? null;

  useEffect(() => {
    setCurveMenuOpen(false);
  }, [selectedTargetId]);

  const targetVisible = selectedObject
    ? selectedObject.visible !== false
    : selectedGroup
      ? selectedGroup.visible !== false
      : false;

  const activeBone =
    !selectedGroup && selectedObject && bones.canEditSelectedBones ? bones.selectedBone : null;
  const boneTrackId =
    selectedObject && activeBone ? makeBoneTrackId(selectedObject.id, activeBone.id) : null;
  const boneTrackLabel =
    selectedObject && activeBone ? `${selectedObject.name} · ${activeBone.name}` : null;

  const baseTargetPose: ObjectTransformTuple | null =
    selectedObject && activeBone
      ? {
          position: [...activeBone.position],
          rotation: [...activeBone.rotation],
          scale: activeBone.scale ? [...activeBone.scale] : [1, 1, 1],
        }
      : selectedTarget
        ? {
            position: [...selectedTarget.position],
            rotation: selectedTarget.rotation ? [...selectedTarget.rotation] : [0, 0, 0],
            scale: selectedTarget.scale ? [...selectedTarget.scale] : [1, 1, 1],
          }
        : null;

  const liveBoneMatch =
    selectedObject &&
    activeBone &&
    bones.liveBoneAnimPose?.objectId === selectedObject.id &&
    bones.liveBoneAnimPose?.boneId === activeBone.id
      ? bones.liveBoneAnimPose
      : null;

  const trackKeyForEval = boneTrackId ?? selectedTarget?.id ?? null;
  const currentEvaluatedPose =
    trackKeyForEval && baseTargetPose
      ? liveBoneMatch
        ? liveBoneMatch
        : !boneTrackId && liveAnimPose?.id === trackKeyForEval
          ? liveAnimPose
          : (evaluateTrackAtTime(
              anim.activeAnimation?.tracks[trackKeyForEval],
              anim.currentTime
            ) ?? baseTargetPose)
      : null;

  const activeStripTarget: TransformStripTarget | null =
    selectedTarget && currentEvaluatedPose
      ? {
          id: boneTrackId ?? selectedTarget.id,
          name: boneTrackLabel ?? selectedTarget.name,
          kind: activeBone ? undefined : selectedObject?.kind,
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
    if (selectedObject && activeBone && boneTrackId && boneTrackLabel) {
      const boneFallback: ObjectTransformTuple = currentEvaluatedPose ?? {
        position: [...activeBone.position],
        rotation: [...activeBone.rotation],
        scale: activeBone.scale ? [...activeBone.scale] : [1, 1, 1],
      };
      anim.addKeyframeAtCurrentTime(boneTrackId, boneTrackLabel, boneFallback);
      return;
    }
    anim.addKeyframeAtCurrentTime(selectedTarget.id, selectedTarget.name, {
      position: [...selectedTarget.position],
      rotation: selectedTarget.rotation ? [...selectedTarget.rotation] : [0, 0, 0],
      scale: selectedTarget.scale ? [...selectedTarget.scale] : [1, 1, 1],
    });
  };

  const suggestedName = `Animación ${anim.animations.length + 1}`;
  const showBoneEditor = Boolean(
    bones.boneEditorOpen && bones.canEditSelectedBones && selectedObject && activePanel === null
  );
  const activeTrackNodeId = boneTrackId ?? selectedTarget?.id ?? null;
  const activeTrackNodeName = boneTrackLabel ?? selectedTarget?.name ?? 'Objeto';
  const activeTrackKeyframes =
    activeTrackNodeId && anim.activeAnimation
      ? (anim.activeAnimation.tracks[activeTrackNodeId] ?? [])
      : [];
  const activeSelectedKeyframe =
    (anim.selectedKeyframeId
      ? activeTrackKeyframes.find((k) => k.id === anim.selectedKeyframeId)
      : undefined) ??
    activeTrackKeyframes.find((k) => Math.abs(k.time - anim.currentTime) <= 0.03) ??
    null;

  return (
    <>
      <div
        className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none flex flex-col gap-1.5 w-full max-w-full min-w-0"
        style={{
          paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 6px) + 0.65rem)',
          paddingLeft: 'calc(max(env(safe-area-inset-left, 0px), 6px) + 0.65rem)',
          paddingRight: 'calc(max(env(safe-area-inset-right, 0px), 6px) + 0.65rem)',
        }}
      >
        {showBoneEditor && selectedObject && (
          <AnimationBoneEditorPanel
            selectedObject={selectedObject}
            selectedBone={activeBone}
            selectedBoneId={bones.selectedBoneId}
            activeTool={activeTool}
            onSelectBone={bones.setSelectedBoneId}
            onSelectTransformGroup={onSelectTransformGroup}
            onAddBone={(parentId) => bones.addBoneToObject(selectedObject.id, parentId ?? null)}
            onUpdateBoneProps={(boneId, patch) =>
              bones.updateBoneProps(selectedObject.id, boneId, patch)
            }
            onDeleteBone={(boneId) => bones.deleteBoneFromObject(selectedObject.id, boneId)}
            onResetBonePose={(boneId) => bones.resetBoneAnimPose(selectedObject.id, boneId)}
            onResetSkeletonPose={() => bones.resetSkeletonAnimPose(selectedObject.id)}
            onAddBoneKeyframe={handleAddKeyframe}
            onClose={() => bones.setBoneEditorOpen(false)}
          />
        )}

        {canShowStrip && stripMode && activeStripTarget && (
          <div className="w-full flex justify-center">
            <InlineTransformStrip
              mode={stripMode}
              subMode="object"
              subTarget={null}
              subValues={null}
              selectedObject={activeStripTarget}
              onPreviewTransform={(_id, pos, rot, scl) => {
                if (selectedObject && activeBone) {
                  bones.previewBoneAnimNumeric(selectedObject.id, activeBone.id, pos, rot, scl);
                } else {
                  onPreviewAnimTransform(_id, pos, rot, scl);
                }
              }}
              onCommitNumericTransform={(id, mode, vals) => {
                if (selectedObject && activeBone) {
                  bones.commitBoneAnimNumeric(selectedObject.id, activeBone.id, mode, vals);
                } else {
                  onCommitAnimNumericTransform(id, mode, vals);
                }
              }}
              onResetGroup={(id, mode) => {
                if (selectedObject && activeBone) {
                  bones.resetBoneAnimPose(selectedObject.id, activeBone.id, mode);
                } else {
                  onResetAnimTransformGroup(id, mode);
                }
              }}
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

        {curveMenuOpen && !timelineMinimized && activePanel === null && (
          <KeyframeActionStrip
            selectedKeyframe={activeSelectedKeyframe}
            hasCopiedPose={Boolean(anim.copiedKeyframe)}
            canEditTrack={Boolean(activeTrackNodeId && targetVisible && !selectedLocked)}
            activeClip={anim.activeAnimation}
            currentTime={anim.currentTime}
            onCopy={anim.copyKeyframe}
            onPaste={() => {
              if (activeTrackNodeId) anim.pasteKeyframeAtCurrentTime(activeTrackNodeId, activeTrackNodeName);
            }}
            onDuplicate={(kf) => {
              if (activeTrackNodeId) anim.duplicateKeyframeById(activeTrackNodeId, activeTrackNodeName, kf.id);
            }}
            onDeleteKeyframe={(kf) => {
              if (activeTrackNodeId) anim.deleteKeyframeById(activeTrackNodeId, activeTrackNodeName, kf.id);
            }}
            onSetCurve={(kf, mode, tension) => {
              if (activeTrackNodeId) anim.setKeyframeCurve(activeTrackNodeId, activeTrackNodeName, kf.id, mode, tension);
            }}
            onTrimClip={anim.trimAnimation}
            onDeleteClip={anim.deleteAnimation}
            onDismissSelection={() => setCurveMenuOpen(false)}
          />
        )}

        <AnimationTimelinePanel
          activeAnimation={anim.activeAnimation}
          currentTime={anim.currentTime}
          isPlaying={anim.isPlaying}
          selectedObject={selectedObject}
          selectedGroup={selectedGroup}
          selectedLocked={selectedLocked}
          boneTrackId={boneTrackId}
          boneTrackLabel={boneTrackLabel}
          selectedKeyframeId={anim.selectedKeyframeId}
          hasCopiedPose={Boolean(anim.copiedKeyframe)}
          curveMenuOpen={curveMenuOpen}
          minimized={timelineMinimized}
          canUndo={canUndo}
          canRedo={canRedo}
          playheadElRef={anim.playheadElRef}
          clockTextElRef={anim.clockTextElRef}
          onUndo={onUndo}
          onRedo={onRedo}
          onTogglePlayback={anim.togglePlayback}
          onCopySelected={() => {
            if (activeSelectedKeyframe) anim.copyKeyframe(activeSelectedKeyframe);
          }}
          onPasteAtCurrent={() => {
            if (activeTrackNodeId) anim.pasteKeyframeAtCurrentTime(activeTrackNodeId, activeTrackNodeName);
          }}
          onToggleCurveMenu={() => setCurveMenuOpen((v) => !v)}
          onAddKeyframe={handleAddKeyframe}
          onToggleMinimized={() => setTimelineMinimized((v) => !v)}
          onSeekTime={anim.seekTime}
          onSelectKeyframe={(kf) => {
            if (kf) anim.selectKeyframe(kf);
          }}
          onPreviewMoveKeyframe={anim.previewMoveKeyframe}
          onCommitMoveKeyframe={anim.commitMoveKeyframe}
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
          bonesEditorOpen={showBoneEditor}
          onDeselect={onDeselect}
          onSelectTransformGroup={onSelectTransformGroup}
          onToggleBonesEditor={() => bones.setBoneEditorOpen(!bones.boneEditorOpen)}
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
