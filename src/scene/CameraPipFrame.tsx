import {RefObject, useEffect, useLayoutEffect, useRef} from 'react';
import {Camera} from 'lucide-react';
import {SceneEngineController} from './SceneEngine';
import {stopSceneEventBleed} from './usePopoverHost';

interface CameraPipFrameProps {
  visible: boolean;
  cameraId: string | null;
  cameraName: string;
  mountRef: RefObject<HTMLDivElement | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  ready: boolean;
  onEnterPreview: () => void;
}

export function CameraPipFrame({
  visible,
  cameraId,
  cameraName,
  mountRef,
  controllerRef,
  ready,
  onEnterPreview,
}: CameraPipFrameProps) {
  const frameRef = useRef<HTMLButtonElement | null>(null);

  const syncRect = () => {
    const ctrl = controllerRef.current;
    if (!ctrl || !ready) return;
    const frameEl = frameRef.current;
    const mountEl = mountRef.current;
    if (!visible || !cameraId || !frameEl || !mountEl) {
      ctrl.setCameraPip(false, null, null);
      return;
    }
    const f = frameEl.getBoundingClientRect();
    const m = mountEl.getBoundingClientRect();
    if (f.width < 8 || f.height < 8 || m.width < 8 || m.height < 8) {
      ctrl.setCameraPip(false, null, null);
      return;
    }
    ctrl.setCameraPip(
      true,
      {left: f.left - m.left, top: f.top - m.top, width: f.width, height: f.height},
      cameraId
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
      controllerRef.current?.setCameraPip(false, null, null);
    };
  }, [visible, ready, cameraId]);

  if (!visible || !cameraId) return null;

  return (
    <button
      ref={frameRef}
      type="button"
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      onClick={onEnterPreview}
      aria-label={`Cuadrito de cámara: ${cameraName}. Toca para vista previa`}
      className="fixed left-[calc(max(env(safe-area-inset-left,0px),6px)+0.65rem)] top-[calc(max(env(safe-area-inset-top,0px),10px)+3.85rem)] z-20 w-[112px] h-[78px] sm:w-[144px] sm:h-[100px] rounded-2xl border border-sky-400/60 shadow-2xl overflow-hidden bg-transparent pointer-events-auto cursor-pointer touch-manipulation active:scale-[0.97] transition-transform"
    >
      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0B0D12]/72 border border-white/15 text-[10px] font-semibold text-sky-200 max-w-[96px]">
        <Camera className="w-2.5 h-2.5 text-sky-300 shrink-0" aria-hidden="true" />
        <span className="truncate">{cameraName}</span>
      </span>
    </button>
  );
}
