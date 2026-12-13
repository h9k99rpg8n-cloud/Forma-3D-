const APPLIED_VERSION_KEY = 'forma3d_applied_update_version';

function parseVersionParts(raw: string): number[] {
  const cleaned = raw.trim().replace(/^v/i, '').split(/[+-]/)[0] ?? '';
  if (!cleaned) return [0];
  return cleaned.split('.').map((part) => {
    const n = Number.parseInt(part, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
}

export function compareVersions(a: string, b: string): number {
  const pa = parseVersionParts(a);
  const pb = parseVersionParts(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function isStrictlyNewerVersion(
  candidate: string | null | undefined,
  current: string
): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  return compareVersions(trimmed, current) > 0;
}

export function wasVersionAlreadyApplied(version: string): boolean {
  try {
    return window.sessionStorage.getItem(APPLIED_VERSION_KEY) === version;
  } catch {
    return false;
  }
}

export function markVersionApplied(version: string): void {
  try {
    window.sessionStorage.setItem(APPLIED_VERSION_KEY, version);
  } catch {
    // Ignore storage restriction in private browsing
  }
}

export function clearAppliedVersionMarkIfCurrent(currentVersion: string): void {
  try {
    const marked = window.sessionStorage.getItem(APPLIED_VERSION_KEY);
    if (marked && compareVersions(currentVersion, marked) >= 0) {
      window.sessionStorage.removeItem(APPLIED_VERSION_KEY);
    }
  } catch {
    // Ignore
  }
}

export function queryWorkerVersion(worker: ServiceWorker): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 650);

    try {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const ver = event.data?.version;
        resolve(typeof ver === 'string' && ver.trim() ? ver.trim() : null);
      };
      worker.postMessage({type: 'GET_VERSION'}, [channel.port2]);
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

export interface ServerReleaseMeta {
  version: string;
  summary?: string;
  highlights?: string[];
}

export async function fetchServerReleaseMeta(): Promise<ServerReleaseMeta | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      version?: unknown;
      summary?: unknown;
      highlights?: unknown;
    };
    const version =
      typeof data.version === 'string' && data.version.trim()
        ? data.version.trim()
        : null;
    if (!version) return null;
    const summary =
      typeof data.summary === 'string' && data.summary.trim()
        ? data.summary.trim()
        : undefined;
    const highlights = Array.isArray(data.highlights)
      ? data.highlights.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0
        )
      : undefined;
    return {version, summary, highlights};
  } catch {
    return null;
  }
}

export async function fetchServerVersion(): Promise<string | null> {
  const meta = await fetchServerReleaseMeta();
  return meta?.version ?? null;
}
