export interface GraphicsCapabilities {
  webgl2Supported: boolean;
  webglSupported: boolean;
  webgpuDetected: boolean;
  isSoftwareGl: boolean;
}

export async function probeGraphicsCapabilities(): Promise<GraphicsCapabilities> {
  let webgl2Supported = false;
  let webglSupported = false;
  let isSoftwareGl = false;

  const canvas = document.createElement('canvas');
  const gl2 = canvas.getContext('webgl2');
  const gl = gl2 ?? canvas.getContext('webgl');

  if (gl2) {
    webgl2Supported = true;
    webglSupported = true;
  } else if (gl) {
    webglSupported = true;
  }

  if (gl) {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const rendererName = String(gl.getParameter(param) ?? '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        rendererName
      );
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      isSoftwareGl = false;
    }
  }

  let webgpuDetected = false;
  try {
    const navGpu = (navigator as Navigator & {
      gpu?: {requestAdapter?: () => Promise<unknown | null>};
    }).gpu;
    if (navGpu && typeof navGpu.requestAdapter === 'function') {
      const adapter = await Promise.race([
        navGpu.requestAdapter(),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 250)),
      ]);
      webgpuDetected = Boolean(adapter);
    }
  } catch {
    webgpuDetected = false;
  }

  return {
    webgl2Supported,
    webglSupported,
    webgpuDetected,
    isSoftwareGl,
  };
}
