import {StorageDiagnostics} from '../types/forma';
import {getActiveStorageBackend} from './projectStore';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx += 1;
  }
  const decimals = unitIdx === 0 ? 0 : value >= 100 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[unitIdx]}`;
}

export async function readStorageDiagnostics(): Promise<StorageDiagnostics> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  const estimateSupported = Boolean(storage && typeof storage.estimate === 'function');
  const persistSupported = Boolean(storage && typeof storage.persist === 'function');

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persisted: boolean | null = null;

  if (estimateSupported && storage) {
    try {
      const est = await storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    } catch {
      usageBytes = null;
      quotaBytes = null;
    }
  }

  if (storage && typeof storage.persisted === 'function') {
    try {
      persisted = await storage.persisted();
    } catch {
      persisted = null;
    }
  }

  return {
    backend: getActiveStorageBackend(),
    usageBytes,
    quotaBytes,
    persisted,
    persistSupported,
    estimateSupported,
  };
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  granted: boolean;
}> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (!storage || typeof storage.persist !== 'function') {
    return {supported: false, granted: false};
  }

  try {
    const granted = await storage.persist();
    return {supported: true, granted};
  } catch {
    return {supported: true, granted: false};
  }
}
