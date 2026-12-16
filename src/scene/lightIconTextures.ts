import type * as THREE from 'three';
import {LightKind} from '../types/forma';

export interface LightIconTexturePool {
  getTexture: (kind: LightKind) => THREE.CanvasTexture;
  getSelectionRingTexture: () => THREE.CanvasTexture;
  dispose: () => void;
}

const DOT_CANVAS_SIZE = 128;

function getKindColors(kind: LightKind): {
  core: string;
  tint: string;
  glow: string;
} {
  if (kind === 'light_directional') {
    return {core: '#FFFBEB', tint: '#FACC15', glow: 'rgba(250, 204, 21, 0.42)'};
  }
  if (kind === 'light_spot') {
    return {core: '#FFF7ED', tint: '#FB923C', glow: 'rgba(251, 146, 60, 0.42)'};
  }
  return {core: '#FEFCE8', tint: '#FDE047', glow: 'rgba(253, 224, 71, 0.44)'};
}

function paintCenterLightDot(ctx: CanvasRenderingContext2D, kind: LightKind): void {
  const c = DOT_CANVAS_SIZE / 2;
  const {core, tint, glow} = getKindColors(kind);
  ctx.clearRect(0, 0, DOT_CANVAS_SIZE, DOT_CANVAS_SIZE);

  // Soft optical bloom around the center point
  const radial = ctx.createRadialGradient(c, c, 4, c, c, 46);
  radial.addColorStop(0, glow);
  radial.addColorStop(0.55, 'rgba(255, 245, 200, 0.14)');
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(c, c, 46, 0, Math.PI * 2);
  ctx.fill();

  // Crisp subtle signature accents tightly around the center dot
  ctx.strokeStyle = tint;
  ctx.fillStyle = tint;
  ctx.lineCap = 'round';

  if (kind === 'light_directional') {
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 23, c + Math.sin(a) * 23);
      ctx.lineTo(c + Math.cos(a) * 32, c + Math.sin(a) * 32);
      ctx.stroke();
    }
  } else if (kind === 'light_spot') {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(c, c, 24, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c, c, 24, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else {
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(c, c, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Dark contrast hairline + bright luminous center dot
  ctx.beginPath();
  ctx.arc(c, c, 15.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(11, 13, 18, 0.82)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = tint;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
}

function createCanvasTex(
  three: typeof THREE,
  canvas: HTMLCanvasElement
): THREE.CanvasTexture {
  const tex = new three.CanvasTexture(canvas);
  tex.colorSpace = three.SRGBColorSpace;
  tex.minFilter = three.LinearFilter;
  tex.magFilter = three.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function createLightIconTexturePool(
  three: typeof THREE,
  _onTextureReady?: () => void
): LightIconTexturePool {
  const textures = new Map<LightKind, THREE.CanvasTexture>();
  const canvases: HTMLCanvasElement[] = [];
  let selectionRingTex: THREE.CanvasTexture | null = null;

  const getKindTexture = (kind: LightKind): THREE.CanvasTexture => {
    const existing = textures.get(kind);
    if (existing) return existing;
    const canvas = document.createElement('canvas');
    canvas.width = DOT_CANVAS_SIZE;
    canvas.height = DOT_CANVAS_SIZE;
    canvases.push(canvas);
    const ctx = canvas.getContext('2d');
    if (ctx) paintCenterLightDot(ctx, kind);
    const tex = createCanvasTex(three, canvas);
    textures.set(kind, tex);
    return tex;
  };

  const getSelectionRingTexture = (): THREE.CanvasTexture => {
    if (selectionRingTex) return selectionRingTex;
    const canvas = document.createElement('canvas');
    canvas.width = DOT_CANVAS_SIZE;
    canvas.height = DOT_CANVAS_SIZE;
    canvases.push(canvas);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const c = DOT_CANVAS_SIZE / 2;
      ctx.clearRect(0, 0, DOT_CANVAS_SIZE, DOT_CANVAS_SIZE);
      ctx.beginPath();
      ctx.arc(c, c, c - 14, 0, Math.PI * 2);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.95)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c, c, c - 20, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.stroke();
    }
    selectionRingTex = createCanvasTex(three, canvas);
    return selectionRingTex;
  };

  return {
    getTexture: getKindTexture,
    getSelectionRingTexture,
    dispose: () => {
      textures.forEach((tex) => tex.dispose());
      textures.clear();
      selectionRingTex?.dispose();
      selectionRingTex = null;
      for (const c of canvases) {
        c.width = 0;
        c.height = 0;
      }
      canvases.length = 0;
    },
  };
}
