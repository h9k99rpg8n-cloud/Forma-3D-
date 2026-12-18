import {RefObject, useEffect, useLayoutEffect, useRef} from 'react';
import {FlipHorizontal2} from 'lucide-react';
import {SceneEngineController} from './SceneEngine';
import {stopSceneEventBleed} from './usePopoverHost';

interface MirrorPipFrameProps {
  visible: boolean;
  targetObjectId: string | null;
  objectName: string;
  hasCameraPipAbove: boolean;
  mountRef: RefObject<HTMLDivElement | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  ready: boolean;
}

export function MirrorPipFrame({
  visible,
  targetObjectId,
  objectName,
  hasCameraPipAbove,
  mountRef,
  controllerRef,
  ready,
}: MirrorPipFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);

  const syncRect = () => {
    const ctrl = controllerRef.current;
    if (!ctrl || !ready) return;
    const frameEl = frameRef.current;
    const mountEl = mountRef.current;
    if (!visible || !targetObjectId || !frameEl || !mountEl) {
      ctrl.setMirrorPip(false, null, null);
      return;
    }
    const f = frameEl.getBoundingClientRect();
    const m = mountEl.getBoundingClientRect();
    if (f.width < 8 || f.height < 8 || m.width < 8 || m.height < 8) {
      ctrl.setMirrorPip(false, null, null);
      return;
    }
    ctrl.setMirrorPip(
      true,
      {left: f.left - m.left, top: f.top - m.top, width: f.width, height: f.height},
      targetObjectId
    );
  };

  useLayoutEffect(() => {
    syncRect();
  });

  useEffect(() => {
    if (!visible || !ready || !frameRef.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncRect());
    ro.observe(frameRef.current);
    window.addEventListener('resize', syncRect);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncRect);
      controllerRef.current?.setMirrorPip(false, null, null);
    };
  }, [visible, ready, targetObjectId, hasCameraPipAbove]);

  if (!visible || !targetObjectId) return null;

  return (
    <div
      ref={frameRef}
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      aria-label={`Vista espejo del lado opuesto de ${objectName}`}
      style={{
        top: hasCameraPipAbove
          ? 'calc(max(env(safe-area-inset-top, 0px), 10px) + 9.4rem)'
          : 'calc(max(env(safe-area-inset-top, 0px), 10px) + 3.85rem)',
      }}
      className="fixed left-[calc(max(env(safe-area-inset-left,0px),6px)+0.65rem)] z-20 w-[112px] h-[78px] sm:w-[144px] sm:h-[100px] rounded-2xl border border-amber-400/65 shadow-2xl overflow-hidden bg-transparent pointer-events-auto"
    >
      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#0B0D12]/78 border border-white/15 text-[11px] font-semibold text-amber-200 max-w-[104px]">
        <FlipHorizontal2 className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
        <span className="truncate">Lado opuesto</span>
      </span>
    </div>
  );
}
