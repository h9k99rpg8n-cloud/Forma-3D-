import {detectAppleWebCapabilities} from '../pwa/appleCapabilities';

export interface MediaBridgeCapabilities {
  filePickerReady: boolean;
  webShareReady: boolean;
  modelPreviewElementReady: boolean;
  opfsReady: boolean;
}

/**
 * Arquitectura base para Medios, vistas previas con <model> y Web Share.
 * En v0.8 se mantiene en preparación sin activar controles falsos en la UI.
 */
export function probeMediaBridgeCapabilities(): MediaBridgeCapabilities {
  const apple = detectAppleWebCapabilities();
  const hasFileInput =
    typeof document !== 'undefined' &&
    'files' in document.createElement('input');

  return {
    filePickerReady: hasFileInput,
    webShareReady: apple.webShare,
    modelPreviewElementReady: apple.modelElement,
    opfsReady: apple.opfs,
  };
}

export function getSupportedMediaAcceptList(): string {
  return 'image/*,.glb,.gltf,.usdz';
}
