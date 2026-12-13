import type * as THREE from 'three';
import {LightKind} from '../types/forma';
import {getLightSvgSrc} from './PrimitiveIcon';

export interface LightIconTexturePool {
  getTexture: (kind: LightKind) => THREE.CanvasTexture;
  getSelectionRingTexture: () => THREE.CanvasTexture;
  dispose: () => void;
}

const ICON_CANVAS_SIZE = 256;

function paintBlenderLightBadge(
  ctx: CanvasRenderingContext2D,
  kind: LightKind,
  img?: HTMLImageElement
): void {
  const c = ICON_CANVAS_SIZE / 2;
  const radius = c - 14;
  ctx.clearRect(0, 0, ICON_CANVAS_SIZE, ICON_CANVAS_SIZE);

  // Clean dark badge like Blender viewport light gizmos
  ctx.beginPath();
  ctx.arc(c, c, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 19, 29, 0.86)';
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle =
    kind === 'light_directional'
      ? 'rgba(250, 204, 21, 0.92)'
      : kind === 'light_spot'
        ? 'rgba(251, 146, 60, 0.92)'
        : 'rgba(253, 224, 71, 0.92)';
  ctx.stroke();

  if (img) {
    const pad = 42;
    const drawSize = ICON_CANVAS_SIZE - pad * 2;
    ctx.drawImage(img, pad, pad, drawSize, drawSize);
  }
}

export function createLightIconTexturePool(
  three: typeof THREE,
  onTextureReady: () => void
): LightIconTexturePool {
  const textures = new Map<LightKind, THREE.CanvasTexture>();
  let selectionRingTex: THREE.CanvasTexture | null = null;
  let disposed = false;

  const loadKindTexture = (kind: LightKind): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = ICON_CANVAS_SIZE;
    canvas.height = ICON_CANVAS_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      paintBlenderLightBadge(ctx, kind);
    }

    const texture = new three.CanvasTexture(canvas);
    texture.colorSpace = three.SRGBColorSpace;
    texture.minFilter = three.LinearFilter;
    texture.magFilter = three.LinearFilter;
    texture.generateMipmaps = false;

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (disposed || !ctx) return;
      paintBlenderLightBadge(ctx, kind, img);
      texture.needsUpdate = true;
      onTextureReady();
    };
    img.src = getLightSvgSrc(kind);

    textures.set(kind, texture);
    return texture;
  };

  const getSelectionRingTexture = (): THREE.CanvasTexture => {
    if (selectionRingTex) return selectionRingTex;
    const canvas = document.createElement('canvas');
    canvas.width = ICON_CANVAS_SIZE;
    canvas.height = ICON_CANVAS_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const c = ICON_CANVAS_SIZE / 2;
      ctx.clearRect(0, 0, ICON_CANVAS_SIZE, ICON_CANVAS_SIZE);
      ctx.beginPath();
      ctx.arc(c, c, c - 10, 0, Math.PI * 2);
      ctx.lineWidth = 8;
      ctx.setLineDash([18, 12]);
      ctx.strokeStyle = '#FB923C';
      ctx.stroke();
    }
    const tex = new three.CanvasTexture(canvas);
    tex.colorSpace = three.SRGBColorSpace;
    tex.minFilter = three.LinearFilter;
    tex.magFilter = three.LinearFilter;
    tex.generateMipmaps = false;
    selectionRingTex = tex;
    return tex;
  };

  return {
    getTexture: (kind: LightKind) =>
      textures.get(kind) ?? loadKindTexture(kind),
    getSelectionRingTexture,
    dispose: () => {
      disposed = true;
      textures.forEach((tex) => tex.dispose());
      textures.clear();
      selectionRingTex?.dispose();
      selectionRingTex = null;
    },
  };
}
