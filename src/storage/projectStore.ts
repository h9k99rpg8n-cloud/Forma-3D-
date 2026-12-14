import {sanitizeProjectRecord} from '../projects/projectMigration';
import {ProjectRecord} from '../types/forma';

const DB_NAME = 'forma3d_launcher_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const FALLBACK_KEY = 'forma3d_projects_fallback_v1';

let activeBackend: 'indexeddb' | 'localstorage' = 'indexeddb';

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as {name?: string}).name;
  const code = (err as {code?: number}).code;
  return name === 'QuotaExceededError' || code === 22 || code === 1014;
}

function sortNewestFirst(items: ProjectRecord[]): ProjectRecord[] {
  return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
}

function sanitizeRows(rawRows: unknown): ProjectRecord[] {
  if (!Array.isArray(rawRows)) return [];
  const clean: ProjectRecord[] = [];
  for (const row of rawRows) {
    const normalized = sanitizeProjectRecord(row);
    if (normalized) clean.push(normalized);
  }
  return sortNewestFirst(clean);
}

function clearLegacyFallback(): void {
  try {
    window.localStorage.removeItem(FALLBACK_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

function readFallback(): ProjectRecord[] {
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    return sanitizeRows(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeFallback(items: ProjectRecord[]): void {
  try {
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota failure on fallback mirror
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB no disponible'));
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('updatedAt', 'updatedAt', {unique: false});
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('Error al abrir IndexedDB'));
  });
}

export function getActiveStorageBackend(): 'indexeddb' | 'localstorage' {
  return activeBackend;
}

export async function loadAllProjects(): Promise<ProjectRecord[]> {
  try {
    const db = await openDatabase();
    activeBackend = 'indexeddb';
    const list = await new Promise<ProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        resolve(sanitizeRows(req.result));
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Error de lectura en IndexedDB'));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error('Lectura cancelada en IndexedDB'));
      };
    });
    clearLegacyFallback();
    return list;
  } catch {
    activeBackend = 'localstorage';
    return readFallback();
  }
}

export async function saveProjectRecord(
  project: ProjectRecord,
  existingList?: ProjectRecord[]
): Promise<ProjectRecord[]> {
  try {
    const db = await openDatabase();
    activeBackend = 'indexeddb';
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(project);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error('Escritura cancelada en IndexedDB'));
      };
    });
    clearLegacyFallback();
    if (existingList) {
      return sortNewestFirst([
        project,
        ...existingList.filter((item) => item.id !== project.id),
      ]);
    }
    return await loadAllProjects();
  } catch (err) {
    if (isQuotaError(err)) {
      throw new Error(
        'Espacio insuficiente en el dispositivo para guardar este proyecto.'
      );
    }
    if (typeof window !== 'undefined' && 'indexedDB' in window) {
      throw err instanceof Error
        ? err
        : new Error('No se pudo guardar el proyecto en IndexedDB.');
    }
    activeBackend = 'localstorage';
    const current = existingList ?? readFallback();
    const filtered = current.filter((item) => item.id !== project.id);
    const next = sortNewestFirst([project, ...filtered]);
    writeFallback(next);
    return next;
  }
}

export async function removeProjectRecord(
  id: string,
  existingList?: ProjectRecord[]
): Promise<ProjectRecord[]> {
  try {
    const db = await openDatabase();
    activeBackend = 'indexeddb';
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error('Eliminación cancelada en IndexedDB'));
      };
    });
    clearLegacyFallback();
    if (existingList) {
      return sortNewestFirst(existingList.filter((item) => item.id !== id));
    }
    return await loadAllProjects();
  } catch (err) {
    if (typeof window !== 'undefined' && 'indexedDB' in window) {
      throw err instanceof Error
        ? err
        : new Error('No se pudo eliminar el proyecto de IndexedDB.');
    }
    activeBackend = 'localstorage';
    const next = (existingList ?? readFallback()).filter((item) => item.id !== id);
    writeFallback(next);
    return next;
  }
}
