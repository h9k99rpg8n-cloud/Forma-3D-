import type * as THREE from 'three';

export function getSafeScenePixelRatio(
  isSoftwareGl: boolean,
  optimizedMode = false
): number {
  if (isSoftwareGl || optimizedMode) return 1;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(dpr, 1.5);
}

export function bindSceneViewportEvents(params: {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  onResize: () => void;
  onContextLost: (lost: boolean) => void;
  onRequestRender: () => void;
  onVisibilityChange?: (hidden: boolean) => void;
}): () => void {
  const {
    container, canvas, onResize, onContextLost, onRequestRender, onVisibilityChange,
  } = params;
  let pendingResizeRaf = 0;
  const resizeTimers = new Set<number>();
  const scheduleResizeFrame = () => {
    if (pendingResizeRaf) return;
    pendingResizeRaf = window.requestAnimationFrame(() => {
      pendingResizeRaf = 0;
      if (typeof document !== 'undefined' && document.hidden) return;
      onResize();
    });
  };
  const scheduleOrientationResize = () => {
    scheduleResizeFrame();
    for (const delayMs of [140, 320]) {
      const id = window.setTimeout(() => {
        resizeTimers.delete(id);
        scheduleResizeFrame();
      }, delayMs);
      resizeTimers.add(id);
    }
  };
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleResizeFrame) : null;
  resizeObserver?.observe(container);
  window.addEventListener('resize', scheduleResizeFrame);
  window.addEventListener('orientationchange', scheduleOrientationResize);
  window.visualViewport?.addEventListener('resize', scheduleResizeFrame);

  const handleVisibility = () => onVisibilityChange?.(document.hidden);
  const handlePageHide = () => onVisibilityChange?.(true);
  const handlePageShow = () => {
    onVisibilityChange?.(document.hidden);
    scheduleResizeFrame();
  };
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('pageshow', handlePageShow);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost(true);
  };
  const handleContextRestored = () => {
    onContextLost(false);
    onRequestRender();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  return () => {
    if (pendingResizeRaf) window.cancelAnimationFrame(pendingResizeRaf);
    resizeTimers.forEach((id) => window.clearTimeout(id));
    resizeTimers.clear();
    resizeObserver?.disconnect();
    window.removeEventListener('resize', scheduleResizeFrame);
    window.removeEventListener('orientationchange', scheduleOrientationResize);
    window.visualViewport?.removeEventListener('resize', scheduleResizeFrame);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pagehide', handlePageHide);
    window.removeEventListener('pageshow', handlePageShow);
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
  };
}

export function createSceneRenderer(
  three: typeof import('three'),
  container: HTMLElement,
  width: number,
  height: number,
  isSoftwareGl: boolean,
  optimizedMode = false
): THREE.WebGLRenderer {
  const lightPipeline = isSoftwareGl || optimizedMode;
  const renderer = new three.WebGLRenderer({
    antialias: !lightPipeline,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = three.SRGBColorSpace;
  renderer.shadowMap.enabled = !lightPipeline;
  renderer.shadowMap.type = three.PCFShadowMap;
  renderer.setPixelRatio(getSafeScenePixelRatio(isSoftwareGl, optimizedMode));
  renderer.setSize(width, height, false);
  Object.assign(renderer.domElement.style, {
    width: '100%',
    height: '100%',
    display: 'block',
    touchAction: 'none',
  });
  container.appendChild(renderer.domElement);
  return renderer;
}
