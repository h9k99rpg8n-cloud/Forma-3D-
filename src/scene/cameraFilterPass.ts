import type * as THREE from 'three';
import {DelkaFilterId} from '../types/forma';
import {normalizeDelkaFilterId} from './delkaCatalog';

const FILTER_INDEX: Record<DelkaFilterId, number> = {
  none: 0,
  fog: 1,
  blur: 2,
  distort: 3,
};

const VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uMap;
uniform float uFilterMode;
uniform vec2 uTexelSize;
uniform float uTime;
varying vec2 vUv;

vec4 sampleSafe(vec2 uv) {
  return texture2D(uMap, clamp(uv, vec2(0.002), vec2(0.998)));
}

void main() {
  vec4 outColor;
  if (uFilterMode < 0.5) {
    outColor = sampleSafe(vUv);
  } else if (uFilterMode < 1.5) {
    vec4 centerTap = sampleSafe(vUv);
    vec2 mistStep = max(uTexelSize * 3.8, vec2(0.0042));
    vec3 diffused = centerTap.rgb * 0.44
      + sampleSafe(vUv + vec2(mistStep.x, mistStep.y * 0.6)).rgb * 0.14
      + sampleSafe(vUv - vec2(mistStep.x, mistStep.y * 0.6)).rgb * 0.14
      + sampleSafe(vUv + vec2(-mistStep.x * 0.6, mistStep.y)).rgb * 0.14
      + sampleSafe(vUv - vec2(-mistStep.x * 0.6, mistStep.y)).rgb * 0.14;
    float verticalVeil = smoothstep(0.0, 1.0, 1.0 - vUv.y * 0.78);
    float radialVeil = smoothstep(0.18, 0.85, length(vUv - vec2(0.5)) * 1.15);
    float hazeMix = clamp(mix(0.24, 0.56, verticalVeil * 0.75 + radialVeil * 0.25), 0.18, 0.64);
    vec3 mistTint = mix(vec3(0.68, 0.76, 0.88), vec3(0.84, 0.88, 0.94), verticalVeil);
    outColor = vec4(mix(diffused, mistTint, hazeMix), 1.0);
  } else if (uFilterMode < 2.5) {
    vec4 centerTap = sampleSafe(vUv);
    vec2 stepUv = max(uTexelSize * 5.2, vec2(0.0045));
    vec2 o1 = vec2(stepUv.x, 0.0);
    vec2 o2 = vec2(0.0, stepUv.y);
    vec2 o3 = stepUv * 0.78;
    vec2 o4 = vec2(stepUv.x, -stepUv.y) * 0.78;
    vec4 s0 = sampleSafe(vUv + o1);
    vec4 s1 = sampleSafe(vUv - o1);
    vec4 s2 = sampleSafe(vUv + o2);
    vec4 s3 = sampleSafe(vUv - o2);
    vec4 s4 = sampleSafe(vUv + o3);
    vec4 s5 = sampleSafe(vUv - o3);
    vec4 s6 = sampleSafe(vUv + o4);
    vec4 s7 = sampleSafe(vUv - o4);
    vec3 rgbSum = centerTap.rgb * 0.24
      + (s0.rgb + s1.rgb + s2.rgb + s3.rgb) * 0.11
      + (s4.rgb + s5.rgb + s6.rgb + s7.rgb) * 0.08;
    outColor = vec4(rgbSum, 1.0);
  } else {
    float wx = sin(vUv.y * 22.0 + uTime * 2.4) * 0.024 + cos(vUv.x * 11.0 - uTime * 1.4) * 0.008;
    float wy = cos(vUv.x * 18.0 - uTime * 1.8) * 0.018;
    vec2 warpedUv = vUv + vec2(wx, wy);
    vec2 chroma = vec2(0.007, 0.0);
    vec4 centerTap = sampleSafe(warpedUv);
    vec4 rTap = sampleSafe(warpedUv + chroma);
    vec4 bTap = sampleSafe(warpedUv - chroma);
    outColor = vec4(rTap.r, centerTap.g, bTap.b, 1.0);
  }
  gl_FragColor = outColor;
  #include <colorspace_fragment>
}
`;

export interface CameraFilterPass {
  renderWithFilter: (params: {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.Camera;
    pixelW: number;
    pixelH: number;
    filter: DelkaFilterId;
    elapsedSec: number;
    viewport?: {x: number; y: number; w: number; h: number};
  }) => void;
  dispose: () => void;
}

export function createCameraFilterPass(three: typeof THREE): CameraFilterPass {
  let rt: THREE.WebGLRenderTarget | null = null;
  let quadGeo: THREE.PlaneGeometry | null = null;
  let quadMat: THREE.ShaderMaterial | null = null;
  let quadMesh: THREE.Mesh | null = null;
  let quadScene: THREE.Scene | null = null;
  let quadCam: THREE.OrthographicCamera | null = null;

  const ensureResources = (w: number, h: number) => {
    const safeW = Math.max(4, Math.min(2048, Math.round(w)));
    const safeH = Math.max(4, Math.min(2048, Math.round(h)));
    if (!rt) {
      rt = new three.WebGLRenderTarget(safeW, safeH, {
        minFilter: three.LinearFilter,
        magFilter: three.LinearFilter,
        format: three.RGBAFormat,
        type: three.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
      });
      rt.texture.colorSpace = three.SRGBColorSpace;
      rt.texture.generateMipmaps = false;
    } else if (rt.width !== safeW || rt.height !== safeH) {
      rt.setSize(safeW, safeH);
    }

    if (!quadScene) {
      quadGeo = new three.PlaneGeometry(2, 2);
      quadMat = new three.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uMap: {value: rt.texture},
          uFilterMode: {value: 0},
          uTexelSize: {value: new three.Vector2(1 / safeW, 1 / safeH)},
          uTime: {value: 0},
        },
      });
      quadMesh = new three.Mesh(quadGeo, quadMat);
      quadMesh.frustumCulled = false;
      quadScene = new three.Scene();
      quadScene.add(quadMesh);
      quadCam = new three.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    if (quadMat) {
      quadMat.uniforms.uMap.value = rt.texture;
      quadMat.uniforms.uTexelSize.value.set(1 / safeW, 1 / safeH);
    }
  };

  return {
    renderWithFilter: ({renderer, scene, camera, pixelW, pixelH, filter, elapsedSec, viewport}) => {
      const clean = normalizeDelkaFilterId(filter);
      ensureResources(pixelW, pixelH);
      if (!rt || !quadMat || !quadScene || !quadCam) return;

      quadMat.uniforms.uFilterMode.value = FILTER_INDEX[clean];
      quadMat.uniforms.uTime.value = elapsedSec;

      const prevTarget = renderer.getRenderTarget();
      const prevScissorTest = renderer.getScissorTest();
      renderer.setScissorTest(false);
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(prevTarget);

      if (viewport) {
        renderer.setScissorTest(true);
        renderer.setViewport(viewport.x, viewport.y, viewport.w, viewport.h);
        renderer.setScissor(viewport.x, viewport.y, viewport.w, viewport.h);
        renderer.clearDepth();
      } else {
        renderer.setScissorTest(prevScissorTest);
      }
      renderer.render(quadScene, quadCam);
      renderer.setScissorTest(false);
    },
    dispose: () => {
      rt?.dispose();
      quadGeo?.dispose();
      quadMat?.dispose();
      quadScene?.clear();
      rt = null;
      quadGeo = null;
      quadMat = null;
      quadMesh = null;
      quadScene = null;
      quadCam = null;
    },
  };
}
