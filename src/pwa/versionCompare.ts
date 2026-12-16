import {UpdateReleaseInfo} from '../types/forma';

const APPLIED_VERSION_KEY = 'forma3d_applied_update_version';
const PENDING_JUST_UPDATED_KEY = 'forma3d_pending_just_updated_v1';
const LAST_RUNNING_VERSION_KEY = 'forma3d_last_running_version_v1';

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

export function savePendingJustUpdatedRelease(release: UpdateReleaseInfo): void {
  if (release.isSimulated) return;
  try {
    window.localStorage.setItem(PENDING_JUST_UPDATED_KEY, JSON.stringify(release));
  } catch {
    // Ignore storage restriction
  }
}

export function consumeJustUpdatedRelease(
  currentVersion: string
): UpdateReleaseInfo | null {
  try {
    const lastRunning = window.localStorage.getItem(LAST_RUNNING_VERSION_KEY);
    const rawPending = window.localStorage.getItem(PENDING_JUST_UPDATED_KEY);
    window.localStorage.setItem(LAST_RUNNING_VERSION_KEY, currentVersion);

    if (rawPending) {
      const parsed = JSON.parse(rawPending) as Partial<UpdateReleaseInfo>;
      if (
        typeof parsed?.version === 'string' &&
        compareVersions(currentVersion, parsed.version) >= 0
      ) {
        window.localStorage.removeItem(PENDING_JUST_UPDATED_KEY);
        if (lastRunning === currentVersion) {
          return null;
        }
        return {
          version: currentVersion,
          summary:
            typeof parsed.summary === 'string' && parsed.summary.trim()
              ? parsed.summary.trim()
              : `Forma-3D se actualizó correctamente a la versión ${currentVersion}.`,
          highlights: Array.isArray(parsed.highlights)
            ? parsed.highlights.filter(
                (item): item is string =>
                  typeof item === 'string' && item.trim().length > 0
              )
            : [],
          isSimulated: false,
        };
      }
      if (
        typeof parsed?.version === 'string' &&
        compareVersions(currentVersion, parsed.version) < 0
      ) {
        // Pending release belongs to an upcoming reload; leave intact if needed
        return null;
      }
      window.localStorage.removeItem(PENDING_JUST_UPDATED_KEY);
    }

    if (lastRunning && isStrictlyNewerVersion(currentVersion, lastRunning)) {
      return {
        version: currentVersion,
        summary: `Forma-3D se actualizó correctamente a la versión ${currentVersion}.`,
        highlights: [
          'Tus proyectos locales en IndexedDB permanecen intactos.',
          'La caché sin conexión ya trabaja con esta versión.',
        ],
        isSimulated: false,
      };
    }

    return null;
  } catch {
    return null;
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
    }, 1200);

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

export function waitForInstalledWorker(
  reg: ServiceWorkerRegistration,
  timeoutMs = 10000
): Promise<ServiceWorker | null> {
  if (reg.waiting) return Promise.resolve(reg.waiting);
  const installing = reg.installing;
  if (!installing) return Promise.resolve(null);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (worker: ServiceWorker | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      installing.removeEventListener('statechange', onStateChange);
      resolve(worker);
    };

    const onStateChange = () => {
      if (installing.state === 'installed') {
        finish(reg.waiting ?? installing);
      } else if (installing.state === 'redundant' || installing.state === 'activated') {
        finish(reg.waiting ?? null);
      }
    };

    const timer = window.setTimeout(() => {
      finish(reg.waiting ?? null);
    }, timeoutMs);

    installing.addEventListener('statechange', onStateChange);
    onStateChange();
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

export function buildReleaseInfo(
  version: string,
  meta?: ServerReleaseMeta | null
): UpdateReleaseInfo {
  return {
    version,
    summary: meta?.summary ?? `La versión ${version} está lista para aplicarse.`,
    highlights:
      meta?.highlights && meta.highlights.length > 0
        ? meta.highlights
        : [
            'Tus proyectos locales en IndexedDB permanecen intactos.',
            'La caché sin conexión se renovará al reiniciar.',
          ],
    isSimulated: false,
  };
}

export function buildSimulatedReleaseInfo(): UpdateReleaseInfo {
  return {
    version: '0.6.1.2 (simulación)',
    summary: 'Simulación de descarga completa en segundo plano sin recarga automática.',
    highlights: [
      'Comprueba que la app esperó tu confirmación antes de actualizar.',
      'Todos tus proyectos locales siguen intactos.',
      'Al confirmar, se cierra el aviso sin borrar datos.',
    ],
    isSimulated: true,
  };
}
