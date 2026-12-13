import {
  readBinaryAssetFromOpfs,
  removeBinaryAssetFromOpfs,
  writeBinaryAssetToOpfs,
} from './opfsStorage';

const SKY_IDB_NAME = 'forma3d_sky_assets_db';
const SKY_IDB_VERSION = 1;
const SKY_IDB_STORE = 'sky_assets';
const MAX_SKY_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_SKY_WIDTH = 2048;
const MAX_SKY_HEIGHT = 1024;

export interface ImportedSkyAsset {
  assetId: string;
  fileName: string;
  aspectWarning: boolean;
  width: number;
  height: number;
}

const ALLOWED_EXT_RE = /\.(png|jpe?g|webp|avif|heic|heif)$/i;

function makeAssetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sky_${crypto.randomUUID()}`;
  }
  return `sky_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function opfsFileNameForAsset(assetId: string): string {
  return `${assetId}.img`;
}

function openSkyAssetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible.'));
      return;
    }
    const req = indexedDB.open(SKY_IDB_NAME, SKY_IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SKY_IDB_STORE)) {
        db.createObjectStore(SKY_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('No se pudo abrir almacenamiento de cielos.'));
  });
}

async function writeAssetToIdb(assetId: string, bytes: ArrayBuffer): Promise<boolean> {
  try {
    const db = await openSkyAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SKY_IDB_STORE, 'readwrite');
      tx.objectStore(SKY_IDB_STORE).put(bytes, assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

async function readAssetFromIdb(assetId: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openSkyAssetDb();
    const result = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(SKY_IDB_STORE, 'readonly');
      const req = tx.objectStore(SKY_IDB_STORE).get(assetId);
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

async function removeAssetFromIdb(assetId: string): Promise<void> {
  try {
    const db = await openSkyAssetDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(SKY_IDB_STORE, 'readwrite');
      tx.objectStore(SKY_IDB_STORE).delete(assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore IDB cleanup error
  }
}

async function decodeImageForSky(
  file: File
): Promise<{source: ImageBitmap | HTMLImageElement; width: number; height: number; release: () => void}> {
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
      // Fall back to HTMLImageElement for Safari formats
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('No se pudo leer la imagen. Usa PNG, JPG, WebP o HEIC.'));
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

async function normalizeSkyImageBytes(file: File): Promise<{
  bytes: ArrayBuffer;
  width: number;
  height: number;
  aspectWarning: boolean;
}> {
  const decoded = await decodeImageForSky(file);
  try {
    const {source, width, height} = decoded;
    if (width < 8 || height < 8) {
      throw new Error('La imagen es demasiado pequeña para usarse como cielo.');
    }
    const aspect = width / height;
    const aspectWarning = Math.abs(aspect - 2) > 0.35;

    const scale = Math.min(1, MAX_SKY_WIDTH / width, MAX_SKY_HEIGHT / height);
    const targetW = Math.max(16, Math.round(width * scale));
    const targetH = Math.max(8, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo procesar la textura en este dispositivo.');
    }
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    );
    if (!blob) {
      throw new Error('No se pudo optimizar la imagen de cielo.');
    }
    return {
      bytes: await blob.arrayBuffer(),
      width: targetW,
      height: targetH,
      aspectWarning,
    };
  } finally {
    decoded.release();
  }
}

export async function importCustomSkyFile(file: File): Promise<ImportedSkyAsset> {
  const hasImageMime = file.type.startsWith('image/');
  const hasImageExt = ALLOWED_EXT_RE.test(file.name);
  if (!hasImageMime && !hasImageExt) {
    throw new Error(
      'Formato no compatible. Elige una imagen PNG, JPG, WebP o HEIC (recomendada 2:1).'
    );
  }
  if (file.size > MAX_SKY_UPLOAD_BYTES) {
    throw new Error(
      'La imagen supera 25 MB. Elige una más ligera para evitar cierres en iPhone.'
    );
  }

  const normalized = await normalizeSkyImageBytes(file);
  const assetId = makeAssetId();
  const fileName = opfsFileNameForAsset(assetId);
  const savedOpfs = await writeBinaryAssetToOpfs(fileName, normalized.bytes);
  const savedIdb = savedOpfs ? true : await writeAssetToIdb(assetId, normalized.bytes);

  if (!savedOpfs && !savedIdb) {
    throw new Error('No se pudo guardar el cielo personalizado sin conexión.');
  }

  return {
    assetId,
    fileName: file.name || 'cielo-personalizado.jpg',
    aspectWarning: normalized.aspectWarning,
    width: normalized.width,
    height: normalized.height,
  };
}

export async function loadCustomSkyBlob(assetId: string): Promise<Blob | null> {
  if (!assetId) return null;
  const opfsBytes = await readBinaryAssetFromOpfs(opfsFileNameForAsset(assetId));
  if (opfsBytes) {
    return new Blob([opfsBytes], {type: 'image/jpeg'});
  }
  const idbBytes = await readAssetFromIdb(assetId);
  if (idbBytes) {
    return new Blob([idbBytes], {type: 'image/jpeg'});
  }
  return null;
}

export async function duplicateCustomSkyAsset(
  assetId: string | undefined
): Promise<string | undefined> {
  if (!assetId) return undefined;
  const opfsBytes = await readBinaryAssetFromOpfs(opfsFileNameForAsset(assetId));
  const bytes = opfsBytes ?? (await readAssetFromIdb(assetId));
  if (!bytes) return undefined;
  const copyId = makeAssetId();
  const savedOpfs = await writeBinaryAssetToOpfs(
    opfsFileNameForAsset(copyId),
    bytes
  );
  if (savedOpfs) return copyId;
  const savedIdb = await writeAssetToIdb(copyId, bytes);
  return savedIdb ? copyId : undefined;
}

export async function deleteCustomSkyAsset(assetId: string | undefined): Promise<void> {
  if (!assetId) return;
  await Promise.all([
    removeBinaryAssetFromOpfs(opfsFileNameForAsset(assetId)),
    removeAssetFromIdb(assetId),
  ]);
}
