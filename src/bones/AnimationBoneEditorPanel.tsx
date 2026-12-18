import {Bone, BookmarkPlus, Maximize2, Move, Plus, RotateCcw, RotateCw, Trash2, X} from 'lucide-react';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {SceneObjectRecord, TransformToolMode} from '../types/forma';
import {isBoneDescendant, ObjectBoneRecord} from './boneTypes';
import {BonePropPatch} from './useObjectBonesState';

interface AnimationBoneEditorPanelProps {
  selectedObject: SceneObjectRecord;
  selectedBone: ObjectBoneRecord | null;
  selectedBoneId: string | null;
  activeTool: TransformToolMode;
  onSelectBone: (boneId: string | null) => void;
  onSelectTransformGroup: (mode: Exclude<TransformToolMode, 'select'>) => void;
  onAddBone: (parentBoneId?: string | null) => void;
  onUpdateBoneProps: (boneId: string, patch: BonePropPatch) => void;
  onDeleteBone: (boneId: string) => void;
  onResetBonePose: (boneId: string) => void;
  onResetSkeletonPose: () => void;
  onAddBoneKeyframe: () => void;
  onClose: () => void;
}

export function AnimationBoneEditorPanel({
  selectedObject,
  selectedBone,
  selectedBoneId,
  activeTool,
  onSelectBone,
  onSelectTransformGroup,
  onAddBone,
  onUpdateBoneProps,
  onDeleteBone,
  onResetBonePose,
  onResetSkeletonPose,
  onAddBoneKeyframe,
  onClose,
}: AnimationBoneEditorPanelProps) {
  const bones = selectedObject.bones ?? [];
  const parentNameById = new Map(bones.map((b) => [b.id, b.name]));

  const validParentChoices = selectedBone
    ? bones.filter(
        (cand) =>
          cand.id !== selectedBone.id &&
          !isBoneDescendant(cand.id, selectedBone.id, bones)
      )
    : [];

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto w-full max-w-xl min-w-0 mx-auto rounded-2xl bg-[#11151E]/95 border border-white/15 shadow-2xl p-3 flex flex-col gap-2.5 max-h-[34dvh] landscape:max-h-[52dvh] overflow-y-auto overscroll-contain text-base text-[#F3F4F6]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bone className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <span className="text-base font-semibold truncate">
            Huesos · {selectedObject.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {bones.length > 0 && (
            <button
              type="button"
              onClick={onResetSkeletonPose}
              title="Volver esqueleto a pose base"
              className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-base font-medium text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Base</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de huesos"
            className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#9CA3AF] hover:text-white cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Target selector: whole object vs individual bones */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => onSelectBone(null)}
          className={`px-2.5 py-1 rounded-lg text-base font-medium whitespace-nowrap shrink-0 border cursor-pointer touch-manipulation ${
            selectedBoneId === null
              ? 'bg-blue-600/30 border-blue-400/70 text-blue-200'
              : 'bg-white/6 border-white/10 text-[#D1D5DB] hover:bg-white/12'
          }`}
        >
          Objeto completo
        </button>

        {bones.map((bone) => {
          const active = bone.id === selectedBoneId;
          const pName = bone.parentId ? parentNameById.get(bone.parentId) : null;
          return (
            <button
              key={bone.id}
              type="button"
              onClick={() => onSelectBone(bone.id)}
              className={`px-2.5 py-1 rounded-lg text-base font-medium whitespace-nowrap shrink-0 border cursor-pointer touch-manipulation ${
                active
                  ? 'bg-amber-500/25 border-amber-400/75 text-amber-200'
                  : 'bg-white/6 border-white/10 text-white/85 hover:bg-white/12'
              }`}
            >
              {pName ? `${pName} › ${bone.name}` : bone.name}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onAddBone(selectedBoneId)}
          className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/45 text-base font-medium text-sky-200 hover:bg-sky-500/30 whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{selectedBone ? '+ Hijo' : '+ Hueso'}</span>
        </button>
      </div>

      {selectedBone ? (
        <div className="flex flex-col gap-2.5 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectTransformGroup('move')}
              className={`px-2.5 py-1.5 rounded-lg border text-base font-medium inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                activeTool === 'move'
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-white/6 border-white/12 text-[#E5E7EB] hover:bg-white/12'
              }`}
            >
              <Move className="w-4 h-4" aria-hidden="true" />
              <span>Mover</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTransformGroup('rotate')}
              className={`px-2.5 py-1.5 rounded-lg border text-base font-medium inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                activeTool === 'rotate'
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-white/6 border-white/12 text-[#E5E7EB] hover:bg-white/12'
              }`}
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>Rotar</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTransformGroup('scale')}
              className={`px-2.5 py-1.5 rounded-lg border text-base font-medium inline-flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                activeTool === 'scale'
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-white/6 border-white/12 text-[#E5E7EB] hover:bg-white/12'
              }`}
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
              <span>Escalar</span>
            </button>

            <button
              type="button"
              onClick={onAddBoneKeyframe}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/25 border border-cyan-400/60 text-base font-medium text-cyan-200 hover:bg-cyan-500/35 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
              <span>+ Keyframe</span>
            </button>

            <button
              type="button"
              onClick={() => onResetBonePose(selectedBone.id)}
              className="px-2.5 py-1.5 rounded-lg bg-white/6 border border-white/12 text-base font-medium text-[#D1D5DB] hover:bg-white/12 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reiniciar</span>
            </button>

            <button
              type="button"
              onClick={() => onDeleteBone(selectedBone.id)}
              aria-label={`Eliminar ${selectedBone.name}`}
              className="ml-auto px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/35 text-base font-medium text-rose-300 hover:bg-rose-500/25 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex items-center gap-2 text-base text-[#D1D5DB]">
              <span className="shrink-0 w-16">Nombre</span>
              <input
                type="text"
                maxLength={32}
                value={selectedBone.name}
                onChange={(e) => onUpdateBoneProps(selectedBone.id, {name: e.target.value})}
                className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#0D1017] border border-white/15 text-base text-white focus:outline-none focus:border-amber-400"
              />
            </label>

            <label className="flex items-center gap-2 text-base text-[#D1D5DB]">
              <span className="shrink-0 w-16">Padre</span>
              <select
                value={selectedBone.parentId ?? ''}
                onChange={(e) =>
                  onUpdateBoneProps(selectedBone.id, {parentId: e.target.value || null})
                }
                className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#0D1017] border border-white/15 text-base text-white focus:outline-none focus:border-amber-400"
              >
                <option value="">Raíz (sin padre)</option>
                {validParentChoices.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {cand.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex items-center gap-2 text-base text-[#D1D5DB]">
              <span className="shrink-0 w-16">Radio</span>
              <input
                type="range"
                min={0.15}
                max={4}
                step={0.05}
                value={selectedBone.radius}
                onChange={(e) =>
                  onUpdateBoneProps(selectedBone.id, {radius: Number(e.target.value)})
                }
                className="flex-1 min-w-[80px] accent-amber-400 cursor-pointer"
              />
              <span className="w-11 text-right font-mono-tabular text-amber-200 shrink-0">
                {selectedBone.radius.toFixed(2)}
              </span>
            </label>

            <label className="flex items-center gap-2 text-base text-[#D1D5DB]">
              <span className="shrink-0 w-16">Largo</span>
              <input
                type="range"
                min={0.25}
                max={4}
                step={0.05}
                value={selectedBone.length}
                onChange={(e) =>
                  onUpdateBoneProps(selectedBone.id, {length: Number(e.target.value)})
                }
                className="flex-1 min-w-[80px] accent-sky-400 cursor-pointer"
              />
              <span className="w-11 text-right font-mono-tabular text-sky-200 shrink-0">
                {selectedBone.length.toFixed(2)}
              </span>
            </label>
          </div>
        </div>
      ) : (
        <p className="text-base text-[#9CA3AF]">
          {bones.length === 0
            ? `Añade un hueso con + Hueso para deformar y animar partes de ${selectedObject.name}.`
            : 'Elige un hueso arriba o tócalo en la escena para mover esa parte y animarla con keyframes.'}
        </p>
      )}
    </div>
  );
}
