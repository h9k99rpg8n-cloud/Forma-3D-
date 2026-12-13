export async function decodePhotoForDelka(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  release: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement for Safari edge formats (HEIC/HEIF)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la foto. Usa PNG, JPG, WebP o HEIC.'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export function hasAlphaChannel(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 248) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function probeVideoFileMetadata(
  file: File
): Promise<{width: number; height: number; durationSec: number}> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    let settled = false;
    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('No se pudo leer la información del video a tiempo.'));
    }, 6000);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      cleanup();
      if (width < 4 || height < 4) {
        reject(new Error('El video no tiene dimensiones válidas.'));
        return;
      }
      resolve({width, height, durationSec});
    };
    video.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Safari/WebKit no pudo decodificar este video. Usa MP4 (H.264) o MOV.'));
    };
    video.src = url;
  });
}

export function detectDelkaMime(bytes: ArrayBuffer, fallbackKind: 'delka_2d' | 'delka_3d'): string {
  const v = new Uint8Array(bytes.slice(0, 16));
  if (v.length >= 4 && v[0] === 0x89 && v[1] === 0x50 && v[2] === 0x4e && v[3] === 0x47) {
    return 'image/png';
  }
  if (v.length >= 3 && v[0] === 0xff && v[1] === 0xd8 && v[2] === 0xff) {
    return 'image/jpeg';
  }
  if (v.length >= 4 && v[0] === 0x1a && v[1] === 0x45 && v[2] === 0xdf && v[3] === 0xa3) {
    return 'video/webm';
  }
  if (v.length >= 8 && v[4] === 0x66 && v[5] === 0x74 && v[6] === 0x79 && v[7] === 0x70) {
    return 'video/mp4';
  }
  return fallbackKind === 'delka_2d' ? 'image/jpeg' : 'video/mp4';
}
