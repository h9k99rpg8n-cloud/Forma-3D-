import type * as THREE from 'three';
import {DelkaFilterId, DelkaKind} from '../types/forma';
import {normalizeDelkaFilterId} from './delkaCatalog';

export interface DelkaFilterUniforms {
  uFilterMode: {value: number};
  uTexelSize: {value: THREE.Vector2};
  uTime: {value: number};
}

export interface DelkaPosterMaterialHandle {
  material: THREE.MeshBasicMaterial;
  uniforms: DelkaFilterUniforms;
  filter: DelkaFilterId;
}

const FILTER_MODE_INDEX: Record<DelkaFilterId, number> = {
  none: 0,
  fog: 1,
  blur: 2,
  distort: 3,
};

const DELKA_MAP_PARS_INJECT = /* glsl */ `
#include <map_pars_fragment>
uniform float uFilterMode;
uniform vec2 uTexelSize;
uniform float uTime;
#ifdef USE_MAP
vec4 sampleDelkaTexel(vec2 uv) {
  vec4 c = texture2D(map, clamp(uv, vec2(0.002), vec2(0.998)));
  #ifdef DECODE_VIDEO_TEXTURE
    c = sRGBTransferEOTF(c);
  #endif
  return c;
}
#endif
`;

const DELKA_MAP_FRAGMENT_INJECT = /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor;
  if (uFilterMode < 0.5) {
    sampledDiffuseColor = texture2D(map, vMapUv);
    #ifdef DECODE_VIDEO_TEXTURE
      sampledDiffuseColor = sRGBTransferEOTF(sampledDiffuseColor);
    #endif
  } else if (uFilterMode < 1.5) {
    vec4 centerTap = sampleDelkaTexel(vMapUv);
    vec2 mistStep = max(uTexelSize * 3.8, vec2(0.0042));
    vec4 h0 = sampleDelkaTexel(vMapUv + vec2(mistStep.x, mistStep.y * 0.6));
    vec4 h1 = sampleDelkaTexel(vMapUv - vec2(mistStep.x, mistStep.y * 0.6));
    vec4 h2 = sampleDelkaTexel(vMapUv + vec2(-mistStep.x * 0.6, mistStep.y));
    vec4 h3 = sampleDelkaTexel(vMapUv - vec2(-mistStep.x * 0.6, mistStep.y));
    float aAcc = centerTap.a * 0.44 + (h0.a + h1.a + h2.a + h3.a) * 0.14;
    vec3 diffusedRgb = (centerTap.rgb * centerTap.a * 0.44
      + (h0.rgb * h0.a + h1.rgb * h1.a + h2.rgb * h2.a + h3.rgb * h3.a) * 0.14) / max(aAcc, 0.001);
    float verticalVeil = smoothstep(0.0, 1.0, 1.0 - vMapUv.y * 0.78);
    float radialVeil = smoothstep(0.18, 0.85, length(vMapUv - vec2(0.5)) * 1.15);
    float hazeMix = clamp(mix(0.24, 0.56, verticalVeil * 0.75 + radialVeil * 0.25), 0.18, 0.64);
    vec3 mistTint = mix(vec3(0.68, 0.76, 0.88), vec3(0.84, 0.88, 0.94), verticalVeil);
    sampledDiffuseColor = vec4(mix(diffusedRgb, mistTint, hazeMix), centerTap.a);
  } else if (uFilterMode < 2.5) {
    vec4 centerTap = sampleDelkaTexel(vMapUv);
    vec2 stepUv = max(uTexelSize * 5.2, vec2(0.0045));
    vec2 o1 = vec2(stepUv.x, 0.0);
    vec2 o2 = vec2(0.0, stepUv.y);
    vec2 o3 = stepUv * 0.78;
    vec2 o4 = vec2(stepUv.x, -stepUv.y) * 0.78;
    vec4 s0 = sampleDelkaTexel(vMapUv + o1);
    vec4 s1 = sampleDelkaTexel(vMapUv - o1);
    vec4 s2 = sampleDelkaTexel(vMapUv + o2);
    vec4 s3 = sampleDelkaTexel(vMapUv - o2);
    vec4 s4 = sampleDelkaTexel(vMapUv + o3);
    vec4 s5 = sampleDelkaTexel(vMapUv - o3);
    vec4 s6 = sampleDelkaTexel(vMapUv + o4);
    vec4 s7 = sampleDelkaTexel(vMapUv - o4);
    vec3 rgbSum = centerTap.rgb * centerTap.a * 0.24
      + (s0.rgb * s0.a + s1.rgb * s1.a + s2.rgb * s2.a + s3.rgb * s3.a) * 0.11
      + (s4.rgb * s4.a + s5.rgb * s5.a + s6.rgb * s6.a + s7.rgb * s7.a) * 0.08;
    float aAcc = centerTap.a * 0.24
      + (s0.a + s1.a + s2.a + s3.a) * 0.11
      + (s4.a + s5.a + s6.a + s7.a) * 0.08;
    sampledDiffuseColor = vec4(aAcc > 0.001 ? rgbSum / aAcc : centerTap.rgb, aAcc);
  } else {
    float wx = sin(vMapUv.y * 22.0 + uTime * 2.4) * 0.024 + cos(vMapUv.x * 11.0 - uTime * 1.4) * 0.008;
    float wy = cos(vMapUv.x * 18.0 - uTime * 1.8) * 0.018;
    vec2 warpedUv = vMapUv + vec2(wx, wy);
    vec2 chroma = vec2(0.007, 0.0);
    vec4 centerTap = sampleDelkaTexel(warpedUv);
    vec4 rTap = sampleDelkaTexel(warpedUv + chroma);
    vec4 bTap = sampleDelkaTexel(warpedUv - chroma);
    sampledDiffuseColor = vec4(rTap.r, centerTap.g, bTap.b, centerTap.a);
  }
  diffuseColor *= sampledDiffuseColor;
#endif
`;

export function createDelkaPosterMaterial(
  three: typeof THREE,
  kind: DelkaKind,
  initialTexture: THREE.Texture,
  initialFilter?: DelkaFilterId
): DelkaPosterMaterialHandle {
  const filter = normalizeDelkaFilterId(initialFilter);
  const uniforms: DelkaFilterUniforms = {
    uFilterMode: {value: FILTER_MODE_INDEX[filter]},
    uTexelSize: {value: new three.Vector2(1 / 512, 1 / 512)},
    uTime: {value: 0},
  };

  const material = new three.MeshBasicMaterial({
    map: initialTexture,
    side: three.DoubleSide,
    toneMapped: false,
    transparent: kind === 'delka_2d',
    alphaTest: kind === 'delka_2d' ? (filter === 'blur' ? 0.004 : 0.01) : 0,
  });

  material.customProgramCacheKey = () => 'forma-delka-filter-v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFilterMode = uniforms.uFilterMode;
    shader.uniforms.uTexelSize = uniforms.uTexelSize;
    shader.uniforms.uTime = uniforms.uTime;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', DELKA_MAP_PARS_INJECT)
      .replace('#include <map_fragment>', DELKA_MAP_FRAGMENT_INJECT);
  };

  return {material, uniforms, filter};
}

export function setDelkaMaterialFilter(
  handle: DelkaPosterMaterialHandle,
  kind: DelkaKind,
  nextFilter: DelkaFilterId | undefined
): boolean {
  const clean = normalizeDelkaFilterId(nextFilter);
  const changed = handle.filter !== clean;
  handle.filter = clean;
  handle.uniforms.uFilterMode.value = FILTER_MODE_INDEX[clean];

  if (kind === 'delka_2d') {
    handle.material.transparent = true;
    handle.material.alphaTest = clean === 'blur' ? 0.004 : 0.01;
  } else {
    handle.material.transparent = false;
    handle.material.alphaTest = 0;
  }
  return changed;
}

export function setDelkaMaterialTexelSize(
  handle: DelkaPosterMaterialHandle,
  width: number,
  height: number
): void {
  const safeW = Number.isFinite(width) && width > 4 ? width : 512;
  const safeH = Number.isFinite(height) && height > 4 ? height : 512;
  handle.uniforms.uTexelSize.value.set(1 / safeW, 1 / safeH);
}
