import {Pencil, RotateCcw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {
  SceneObjectKind,
  SelectionSubMode,
  SubElementTarget,
} from '../types/forma';
import {LightRadiusStripControl} from './LightRadiusStripControl';
import {isRadiusScalableKind} from './sceneCameraCatalog';
import {
  degreesToRadians,
  formatAxisDisplay,
  MAX_LIGHT_RADIUS,
  MIN_LIGHT_RADIUS,
  MIN_SAFE_SCALE,
  parseAxisNumber,
  radiansToDegrees,
  roundAxisValue,
} from './transformMath';
import {stopSceneEventBleed} from './usePopoverHost';
import {SubStripValues} from './useSubElementState';

export interface TransformStripTarget {
  id: string;
  name: string;
  kind?: SceneObjectKind;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

interface InlineTransformStripProps {
  mode: 'move' | 'rotate' | 'scale';
  subMode: SelectionSubMode;
  subTarget: SubElementTarget | null;
  subValues: SubStripValues | null;
  selectedObject: TransformStripTarget;
  onPreviewTransform: (
    objectId: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number]
  ) => void;
  onCommitNumericTransform: (
    objectId: string,
    mode: 'move' | 'rotate' | 'scale',
    nextValues: [number, number, number]
  ) => void;
  onResetGroup: (objectId: string, mode: 'move' | 'rotate' | 'scale') => void;
  onPreviewSubTransform: (
    mode: 'move' | 'rotate' | 'scale',
    values: [number, number, number]
  ) => void;
  onCommitNumericSubTransform: (
    mode: 'move' | 'rotate' | 'scale',
    values: [number, number, number]
  ) => void;
  onResetSubGroup: (mode: 'move' | 'rotate' | 'scale') => void;
  onOpenSceneList: () => void;
}

const AXIS_LABELS: Array<{index: 0 | 1 | 2; axis: 'x' | 'y' | 'z'; colorClass: string}> = [
  {index: 0, axis: 'x', colorClass: 'text-red-400'},
  {index: 1, axis: 'y', colorClass: 'text-emerald-400'},
  {index: 2, axis: 'z', colorClass: 'text-blue-400'},
];

function subTargetIdentity(target: SubElementTarget | null): string {
  if (!target) return '';
  if (target.type === 'face') return `f:${target.faceIndex}`;
  if (target.type === 'edge') return `e:${target.vertices[0]}-${target.vertices[1]}`;
  return `v:${target.vertexIndex}`;
}

export function InlineTransformStrip(props: InlineTransformStripProps) {
  const {
    mode, subMode, subTarget, subValues, selectedObject,
    onPreviewTransform, onCommitNumericTransform, onResetGroup,
    onPreviewSubTransform, onCommitNumericSubTransform, onResetSubGroup,
    onOpenSceneList,
  } = props;

  const isSub = subMode !== 'object' && subValues !== null;
  const pos = isSub ? subValues.move : selectedObject.position;
  const rotRad = isSub ? subValues.rotate : selectedObject.rotation ?? [0, 0, 0];
  const scl = isSub ? subValues.scale : selectedObject.scale ?? [1, 1, 1];
  const isLightScale =
    !isSub && mode === 'scale' && Boolean(selectedObject.kind && isRadiusScalableKind(selectedObject.kind));

  const decimals = mode === 'rotate' ? 1 : 2;
  const displayValues: [number, number, number] =
    mode === 'move'
      ? pos
      : mode === 'rotate'
        ? [radiansToDegrees(rotRad[0]), radiansToDegrees(rotRad[1]), radiansToDegrees(rotRad[2])]
        : scl;

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftText, setDraftText] = useState('');
  const editingIndexRef = useRef<number | null>(null);
  const draftTextRef = useRef('');
  const beforeValuesRef = useRef<[number, number, number]>([...displayValues]);
  const liveValuesRef = useRef<[number, number, number]>([...displayValues]);
  liveValuesRef.current = displayValues;

  const targetKey = subTargetIdentity(subTarget);
  useEffect(() => {
    editingIndexRef.current = null;
    draftTextRef.current = '';
    setEditingIndex(null);
    setDraftText('');
  }, [mode, subMode, targetKey, selectedObject.id]);

  const clampValue = (val: number): number => {
    let next = val;
    if (isLightScale) next = Math.max(MIN_LIGHT_RADIUS, Math.min(MAX_LIGHT_RADIUS, next));
    else if (mode === 'scale') next = Math.max(MIN_SAFE_SCALE, Math.min(25, next));
    return roundAxisValue(next, decimals);
  };

  const toEngineTuple = (vals: [number, number, number]): [number, number, number] =>
    mode === 'rotate'
      ? [degreesToRadians(vals[0]), degreesToRadians(vals[1]), degreesToRadians(vals[2])]
      : vals;

  const previewTuple = (vals: [number, number, number]) => {
    const converted = toEngineTuple(vals);
    if (isSub) {
      onPreviewSubTransform(mode, converted);
      return;
    }
    if (mode === 'move') onPreviewTransform(selectedObject.id, converted, rotRad, scl);
    else if (mode === 'rotate') onPreviewTransform(selectedObject.id, pos, converted, scl);
    else onPreviewTransform(selectedObject.id, pos, rotRad, converted);
  };

  const handleFocus = (index: 0 | 1 | 2) => {
    const initial = formatAxisDisplay(liveValuesRef.current[index], decimals);
    beforeValuesRef.current = [...liveValuesRef.current] as [number, number, number];
    editingIndexRef.current = index;
    draftTextRef.current = initial;
    setEditingIndex(index);
    setDraftText(initial);
  };

  const handleChange = (index: 0 | 1 | 2, raw: string) => {
    draftTextRef.current = raw;
    setDraftText(raw);
    const parsed = parseAxisNumber(raw);
    if (parsed === null) return;
    const clamped = clampValue(parsed);
    const nextTuple: [number, number, number] = isLightScale
      ? [clamped, clamped, clamped]
      : ([...liveValuesRef.current] as [number, number, number]);
    if (!isLightScale) nextTuple[index] = clamped;
    previewTuple(nextTuple);
  };

  const handleCommit = (index: 0 | 1 | 2) => {
    if (editingIndexRef.current !== index) return;
    const before = beforeValuesRef.current;
    const parsed = parseAxisNumber(draftTextRef.current);
    editingIndexRef.current = null;
    setEditingIndex(null);

    if (parsed === null) {
      previewTuple(before);
      return;
    }
    const clamped = clampValue(parsed);
    const nextTuple: [number, number, number] = isLightScale
      ? [clamped, clamped, clamped]
      : ([...liveValuesRef.current] as [number, number, number]);
    if (!isLightScale) nextTuple[index] = clamped;
    const engineVals = toEngineTuple(nextTuple);
    if (isSub) onCommitNumericSubTransform(mode, engineVals);
    else onCommitNumericTransform(selectedObject.id, mode, engineVals);
  };

  const toggleNegativeSign = () => {
    const idx = editingIndexRef.current;
    if (idx === null || mode === 'scale') return;
    const current = draftTextRef.current;
    handleChange(idx as 0 | 1 | 2, current.startsWith('-') ? current.slice(1) : `-${current}`);
  };

  const modeLabel =
    mode === 'move' ? 'Mover' : mode === 'rotate' ? 'Rotar °' : isLightScale ? 'Radio' : 'Escalar';
  const subNoun =
    subMode === 'face' ? 'Cara' : subMode === 'edge' ? 'Arista' : subMode === 'vertex' ? 'Vértice' : null;

  return (
    <div
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      className="pointer-events-auto flex flex-col items-center gap-1 select-none animate-forma-fade"
    >
      <div className="rounded-full bg-[#141821]/94 border border-white/15 shadow-xl px-2.5 py-1 flex items-center gap-1.5">
        <span className="hidden sm:inline text-[10px] font-semibold text-[#9CA3AF] pl-1 pr-0.5">
          {modeLabel}
        </span>

        {editingIndex !== null && mode !== 'scale' && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleNegativeSign}
            aria-label="Cambiar signo positivo o negativo"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-[#F3F4F6] flex items-center justify-center shrink-0 cursor-pointer touch-manipulation"
          >
            ±
          </button>
        )}

        {isLightScale ? (
          <LightRadiusStripControl
            objectId={selectedObject.id}
            radiusValue={displayValues[0]}
            isEditing={editingIndex === 0}
            draftText={draftText}
            onFocus={() => handleFocus(0)}
            onChangeText={(raw) => handleChange(0, raw)}
            onBlur={() => handleCommit(0)}
            onCancelEdit={() => {
              editingIndexRef.current = null;
              previewTuple(beforeValuesRef.current);
              setEditingIndex(null);
            }}
            onPreviewRadius={(v) => {
              const clamped = clampValue(v);
              previewTuple([clamped, clamped, clamped]);
            }}
            onCommitRadius={(id, vals) => onCommitNumericTransform(id, 'scale', vals)}
          />
        ) : (
          AXIS_LABELS.map(({index, axis, colorClass}) => {
            const isEditing = editingIndex === index;
            const valueText = isEditing ? draftText : formatAxisDisplay(displayValues[index], decimals);
            return (
              <label
                key={axis}
                className="flex items-center gap-1 rounded-full bg-white/5 border border-white/8 px-2 py-0.5 focus-within:border-blue-400/70"
              >
                <span className={`text-[11px] font-bold uppercase ${colorClass}`}>{axis}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  autoComplete="off"
                  autoCorrect="off"
                  value={valueText}
                  aria-label={`${modeLabel} ${axis.toUpperCase()}`}
                  onFocus={() => handleFocus(index)}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onBlur={() => handleCommit(index)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    else if (e.key === 'Escape') {
                      e.stopPropagation();
                      editingIndexRef.current = null;
                      draftTextRef.current = '';
                      previewTuple(beforeValuesRef.current);
                      setEditingIndex(null);
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-[54px] sm:w-[62px] bg-transparent text-center text-base font-mono-tabular font-medium text-[#F3F4F6] focus:outline-none"
                />
              </label>
            );
          })
        )}

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (isSub ? onResetSubGroup(mode) : onResetGroup(selectedObject.id, mode))}
          aria-label={`Restablecer ${modeLabel}`}
          title={`Restablecer ${modeLabel}`}
          className="w-7 h-7 rounded-full flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 active:scale-[0.94] transition-all cursor-pointer touch-manipulation"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onOpenSceneList}
        className="px-2.5 py-0.5 rounded-full bg-[#141821]/70 border border-white/10 text-[11px] font-medium text-[#D1D5DB] flex items-center gap-1.5 hover:bg-[#1E2534] cursor-pointer touch-manipulation"
      >
        <Pencil className="w-3 h-3 text-[#9CA3AF]" aria-hidden="true" />
        <span className="truncate max-w-[180px]">
          {subNoun ? `${subNoun} · ${selectedObject.name}` : `${modeLabel} · ${selectedObject.name}`}
        </span>
      </button>
    </div>
  );
}
