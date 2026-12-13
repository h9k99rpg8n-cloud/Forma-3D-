import type * as THREE from 'three';
import {LightKind} from '../types/forma';
import {getLightSvgSrc} from './PrimitiveIcon';

export interface LightIconTexturePool {
  getTexture: (kind: LightKind) => THREE.CanvasTexture;
  dispose: () => void;
}

const ICON_CANVAS_SIZE = 256;

export function createLightIconTexturePool(
  three: typeof THREE,
  onTextureReady: () => void
): LightIconTexturePool {
  const textures = new Map<LightKind, THREE.CanvasTexture>();
  let disposed = false;

  const loadKindTexture = (kind: LightKind): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = ICON_CANVAS_SIZE;
    canvas.height = ICON_CANVAS_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, ICON_CANVAS_SIZE, ICON_CANVAS_SIZE);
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
      ctx.clearRect(0, 0, ICON_CANVAS_SIZE, ICON_CANVAS_SIZE);
      const pad = 12;
      const drawSize = ICON_CANVAS_SIZE - pad * 2;
      ctx.drawImage(img, pad, pad, drawSize, drawSize);
      texture.needsUpdate = true;
      onTextureReady();
    };
    img.src = getLightSvgSrc(kind);

    textures.set(kind, texture);
    return texture;
  };

  return {
    getTexture: (kind: LightKind) =>
      textures.get(kind) ?? loadKindTexture(kind),
    dispose: () => {
      disposed = true;
      textures.forEach((tex) => tex.dispose());
      textures.clear();
    },
  };
}
