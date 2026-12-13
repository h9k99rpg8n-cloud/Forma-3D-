import type * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SkySettings} from '../types/forma';
import {sanitizeSkySettings} from './skyDefaults';
import {
  BuiltinSkyPreset,
  createBuiltinSkyTexture,
  loadCustomSkyTexture,
} from './skyTextures';

interface CachedSkyPair {
  bgTex: THREE.Texture;
  envTex: THREE.Texture;
  envTarget?: THREE.WebGLRenderTarget;
}

export interface SkyController {
  applySky: (sky: SkySettings) => Promise<void>;
  dispose: () => void;
}

export function createSkyController(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  defaultBackground: THREE.Color;
  defaultFog: THREE.Fog;
  onSkyIblActive: (active: boolean) => void;
  onRequestRender: () => void;
  onAssetMissing?: (fileName?: string) => void;
  isDisposed: () => boolean;
}): SkyController {
  const {
    three,
    scene,
    renderer,
    defaultBackground,
    defaultFog,
    onSkyIblActive,
    onRequestRender,
    onAssetMissing,
    isDisposed,
  } = params;

  const pmrem = new three.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const builtinCache = new Map<BuiltinSkyPreset, CachedSkyPair>();
  let customCache: {assetId: string; pair: CachedSkyPair} | null = null;
  let studioEnvTarget: THREE.WebGLRenderTarget | null = null;
  let applySeq = 0;

  const getStudioEnvTex = (): THREE.Texture | null => {
    if (!studioEnvTarget) {
      try {
        const roomEnv = new RoomEnvironment();
        studioEnvTarget = pmrem.fromScene(roomEnv, 0.04);
        roomEnv.dispose();
      } catch {
        return null;
      }
    }
    return studioEnvTarget.texture;
  };

  const applyStudioEnvironmentFallback = () => {
    const studioTex = getStudioEnvTex();
    scene.environment = studioTex;
    scene.environmentIntensity = studioTex ? 0.36 : 0;
    scene.environmentRotation.set(0, 0, 0);
  };

  const buildPair = (bgTex: THREE.Texture): CachedSkyPair => {
    try {
      const envTarget = pmrem.fromEquirectangular(bgTex);
      return {bgTex, envTex: envTarget.texture, envTarget};
    } catch {
      return {bgTex, envTex: bgTex};
    }
  };

  const disposePair = (pair: CachedSkyPair) => {
    pair.envTarget?.dispose();
    pair.bgTex.dispose();
  };

  const getBuiltinPair = (preset: BuiltinSkyPreset): CachedSkyPair => {
    const existing = builtinCache.get(preset);
    if (existing) return existing;
    const pair = buildPair(createBuiltinSkyTexture(three, preset));
    builtinCache.set(preset, pair);
    return pair;
  };

  const applyNone = () => {
    scene.background = defaultBackground;
    scene.backgroundIntensity = 1;
    scene.backgroundRotation.set(0, 0, 0);
    scene.fog = defaultFog;
    applyStudioEnvironmentFallback();
    onSkyIblActive(false);
    onRequestRender();
  };

  const applySky = async (rawSky: SkySettings): Promise<void> => {
    if (isDisposed()) return;
    const seq = ++applySeq;
    const sky = sanitizeSkySettings(rawSky);

    if (sky.preset === 'none') {
      applyNone();
      return;
    }

    let pair: CachedSkyPair | null = null;
    if (sky.preset === 'custom') {
      const assetId = sky.customAssetId;
      if (!assetId) {
        applyNone();
        return;
      }
      if (customCache?.assetId === assetId) {
        pair = customCache.pair;
      } else {
        const tex = await loadCustomSkyTexture(three, assetId).catch(() => null);
        if (isDisposed() || seq !== applySeq) {
          tex?.dispose();
          return;
        }
        if (!tex) {
          applyNone();
          onAssetMissing?.(sky.customFileName);
          return;
        }
        if (customCache) {
          disposePair(customCache.pair);
          customCache = null;
        }
        pair = buildPair(tex);
        customCache = {assetId, pair};
      }
    } else {
      pair = getBuiltinPair(sky.preset);
    }

    if (isDisposed() || seq !== applySeq || !pair) return;

    const rotRad = three.MathUtils.degToRad(sky.rotationDeg);
    scene.fog = null;
    scene.background = pair.bgTex;
    scene.backgroundIntensity = sky.strength;
    scene.backgroundRotation.set(0, rotRad, 0);

    if (sky.illuminate) {
      scene.environment = pair.envTex;
      scene.environmentIntensity = sky.strength;
      scene.environmentRotation.set(0, rotRad, 0);
      onSkyIblActive(true);
    } else {
      applyStudioEnvironmentFallback();
      onSkyIblActive(false);
    }

    onRequestRender();
  };

  const dispose = () => {
    applySeq += 1;
    for (const pair of builtinCache.values()) {
      disposePair(pair);
    }
    builtinCache.clear();
    if (customCache) {
      disposePair(customCache.pair);
      customCache = null;
    }
    studioEnvTarget?.dispose();
    studioEnvTarget = null;
    pmrem.dispose();
  };

  return {applySky, dispose};
}
