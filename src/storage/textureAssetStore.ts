import {
  readBinaryAssetFromOpfs,
  removeBinaryAssetFromOpfs,
  writeBinaryAssetToOpfs,
} from './opfsStorage';

const TEX_IDB_NAME = 'forma3d_tex_assets_db';
const TEX_IDB_VERSION = 1;
const TEX_IDB_STORE = 'tex_assets';
const MAX_TEXTURE_UPLOAD_BYTES = 25 * 1024 * 1024;
const HEAVY_TEXTURE_BYTES = 4 * 1024 * 1024;
const MAX_TEXTURE_DIM = 1024;
const ALLOWED_EXT_RE = /\.(png|jpe?g|webp|avif|heic|heif)$/i;

export interface ImportedTextureAsset {
  assetId: string;
  fileName: string;
  tooHeavyWarning: boolean;
  width: number;
  height: number;
  mimeType: string;
}

function makeTextureId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tex_${crypto.randomUUID()}`;
  }
  return `tex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function opfsNameForTexture(assetId: string): string {
  return `${assetId}.img`;
}

function detectImageMime(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes.slice(0, 8));
  if (view.length >= 4 && view[0] === 0x89 && view[1] === 0x50 && view[2] === 0x4e && view[3] === 0x47) {
    return 'image/png';
  }
  return 'image/jpeg';
}

function openTextureDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible.'));
      return;
    }
    const req = indexedDB.open(TEX_IDB_NAME, TEX_IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TEX_IDB_STORE)) {
        db.createObjectStore(TEX_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('No se pudo abrir almacenamiento de texturas.'));
  });
}

async function writeTextureIdb(assetId: string, bytes: ArrayBuffer): Promise<boolean> {
  try {
    const db = await openTextureDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(TEX_IDB_STORE, 'readwrite');
      tx.objectStore(TEX_IDB_STORE).put(bytes, assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

async function readTextureIdb(assetId: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openTextureDb();
    const result = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(TEX_IDB_STORE, 'readonly');
      const req = tx.objectStore(TEX_IDB_STORE).get(assetId);
      req.onsuccess = () => {
        const val = req.result;
        resolve(val instanceof ArrayBuffer ? val : null);
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

async function removeTextureIdb(assetId: string): Promise<void> {
  try {
    const db = await openTextureDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(TEX_IDB_STORE, 'readwrite');
      tx.objectStore(TEX_IDB_STORE).delete(assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore IDB cleanup error
  }
}

async function decodeImageFile(file: File): Promise<{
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
      // Fallback to HTMLImageElement on Safari edge formats
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen. Usa PNG, JPG, WebP o HEIC.'));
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

function hasTransparentPixels(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function normalizeTextureBytes(file: File): Promise<{
  bytes: ArrayBuffer;
  width: number;
  height: number;
  mimeType: string;
  tooHeavyWarning: boolean;
}> {
  const decoded = await decodeImageFile(file);
  let canvas: HTMLCanvasElement | null = null;
  try {
    const {source, width, height} = decoded;
    if (width < 4 || height < 4) {
      throw new Error('La imagen es demasiado pequeña para usarse como textura.');
    }
    const tooHeavyWarning =
      file.size > HEAVY_TEXTURE_BYTES || width > MAX_TEXTURE_DIM || height > MAX_TEXTURE_DIM;
    const scale = Math.min(1, MAX_TEXTURE_DIM / width, MAX_TEXTURE_DIM / height);
    const targetW = Math.max(8, Math.round(width * scale));
    const targetH = Math.max(8, Math.round(height * scale));

    canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo procesar la textura en este dispositivo.');
    }
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const usePng = hasTransparentPixels(ctx, targetW, targetH);
    const mimeType = usePng ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas?.toBlob(resolve, mimeType, usePng ? undefined : 0.9)
    );
    if (!blob) {
      throw new Error('No se pudo optimizar la textura.');
    }
    return {
      bytes: await blob.arrayBuffer(),
      width: targetW,
      height: targetH,
      mimeType,
      tooHeavyWarning,
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    decoded.release();
  }
}

export async function importObjectTextureFile(file: File): Promise<ImportedTextureAsset> {
  const hasImageMime = file.type.startsWith('image/');
  const hasImageExt = ALLOWED_EXT_RE.test(file.name);
  if (!hasImageMime && !hasImageExt) {
    throw new Error('Formato no compatible. Elige una imagen PNG, JPG, WebP o HEIC.');
  }
  if (file.size > MAX_TEXTURE_UPLOAD_BYTES) {
    throw new Error('La textura supera 25 MB. Elige una imagen más ligera para iPhone.');
  }

  const normalized = await normalizeTextureBytes(file);
  const assetId = makeTextureId();
  const opfsSaved = await writeBinaryAssetToOpfs(opfsNameForTexture(assetId), normalized.bytes);
  const idbSaved = opfsSaved ? true : await writeTextureIdb(assetId, normalized.bytes);

  if (!opfsSaved && !idbSaved) {
    throw new Error('No se pudo guardar la textura sin conexión.');
  }

  return {
    assetId,
    fileName: file.name || (normalized.mimeType === 'image/png' ? 'textura.png' : 'textura.jpg'),
    tooHeavyWarning: normalized.tooHeavyWarning,
    width: normalized.width,
    height: normalized.height,
    mimeType: normalized.mimeType,
  };
}

export async function loadObjectTextureBlob(
  assetId: string
): Promise<{blob: Blob; mimeType: string} | null> {
  if (!assetId) return null;
  const opfsBytes = await readBinaryAssetFromOpfs(opfsNameForTexture(assetId));
  if (opfsBytes) {
    const mimeType = detectImageMime(opfsBytes);
    return {blob: new Blob([opfsBytes], {type: mimeType}), mimeType};
  }
  const idbBytes = await readTextureIdb(assetId);
  if (idbBytes) {
    const mimeType = detectImageMime(idbBytes);
    return {blob: new Blob([idbBytes], {type: mimeType}), mimeType};
  }
  return null;
}

export async function duplicateObjectTextureAsset(
  assetId: string | undefined
): Promise<string | undefined> {
  if (!assetId) return undefined;
  const opfsBytes = await readBinaryAssetFromOpfs(opfsNameForTexture(assetId));
  const bytes = opfsBytes ?? (await readTextureIdb(assetId));
  if (!bytes) return undefined;
  const copyId = makeTextureId();
  if (await writeBinaryAssetToOpfs(opfsNameForTexture(copyId), bytes)) return copyId;
  return (await writeTextureIdb(copyId, bytes)) ? copyId : undefined;
}

export async function deleteObjectTextureAsset(assetId: string | undefined): Promise<void> {
  if (!assetId) return;
  await Promise.all([
    removeBinaryAssetFromOpfs(opfsNameForTexture(assetId)),
    removeTextureIdb(assetId),
  ]);
}
