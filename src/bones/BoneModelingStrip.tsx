import {Bone, Plus} from 'lucide-react';
import {stopSceneEventBleed} from '../scene/usePopoverHost';
import {BoneDockControls} from './BoneModelingDockItems';

export function BoneModelingStrip({
  objectName,
  bones,
}: {
  objectName: string;
  bones: BoneDockControls;
}) {
  const {bones: list, selectedBone, onSelectBone, onAddBone, onUpdateBoneRadius} = bones;

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto w-full max-w-md min-w-0 rounded-2xl bg-[#141821]/94 border border-white/15 shadow-2xl px-3 py-2 flex flex-col gap-2 text-base"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="inline-flex items-center gap-1.5 text-base font-semibold text-amber-300 shrink-0 pr-1">
          <Bone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-[120px]">{objectName}</span>
        </span>

        {list.length === 0 ? (
          <span className="text-base text-[#9CA3AF] whitespace-nowrap">
            Toca + Hueso para añadir el primero
          </span>
        ) : (
          list.map((bone) => {
            const active = selectedBone?.id === bone.id;
            return (
              <button
                key={bone.id}
                type="button"
                onClick={() => onSelectBone(bone.id)}
                className={`min-h-[40px] px-2.5 py-1 rounded-xl text-base font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer touch-manipulation ${
                  active
                    ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
                    : 'bg-white/6 border-white/10 text-white/85 hover:bg-white/12'
                }`}
              >
                {bone.name}
              </button>
            );
          })
        )}

        {selectedBone && (
          <button
            type="button"
            onClick={() => onAddBone(selectedBone.id)}
            className="ml-auto min-h-[40px] px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/45 text-base font-medium text-sky-200 hover:bg-sky-500/30 whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Hijo</span>
          </button>
        )}
      </div>

      {selectedBone && (
        <div className="flex items-center gap-3 pt-1 border-t border-white/10">
          <label
            htmlFor="modeling-bone-radius"
            className="text-base text-[#D1D5DB] whitespace-nowrap shrink-0"
          >
            Radio
          </label>
          <input
            id="modeling-bone-radius"
            type="range"
            min={0.15}
            max={4}
            step={0.05}
            value={selectedBone.radius}
            onChange={(e) => onUpdateBoneRadius(Number(e.target.value))}
            className="flex-1 min-w-[110px] accent-amber-400 cursor-pointer"
          />
          <span className="text-base font-mono-tabular text-amber-200 w-12 text-right shrink-0">
            {selectedBone.radius.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
}
