import { version as pkgVersion } from '../package.json';

export const APP_VERSION: string = pkgVersion;

export const BUG_REPORT_URL = 'https://github.com/stevenhollett/blackjack_cc/issues';

export interface VersionManifest {
  version: string;
}

export type UpdateCheckStatus =
  | { state: 'up-to-date'; version: string }
  | { state: 'update-available'; version: string }
  | { state: 'error' }
  | { state: 'throttled' };

function parseSemver(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^[vV]/, '').split(/[-+]/)[0];
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(cleaned);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Returns true only when `remoteVersion` is strictly newer than `currentVersion`
 * under MAJOR.MINOR.PATCH Semantic Versioning.
 */
export function isNewerVersion(
  remoteVersion: string,
  currentVersion: string = APP_VERSION
): boolean {
  const remote = parseSemver(remoteVersion);
  const current = parseSemver(currentVersion);
  if (!remote || !current) return false;

  for (let i = 0; i < 3; i += 1) {
    if (remote[i] > current[i]) return true;
    if (remote[i] < current[i]) return false;
  }
  return false;
}

/**
 * Fetches `./version.json` bypassing HTTP cache. Never throws; returns null on error.
 */
export async function fetchLatestVersion(signal?: AbortSignal): Promise<string | null> {
  if (typeof globalThis.fetch !== 'function') return null;

  try {
    const res = await globalThis.fetch(`./version.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal,
    });
    if (!res || !res.ok) return null;
    const data = (await res.json()) as Partial<VersionManifest> | null;
    if (!data || typeof data.version !== 'string') return null;
    const trimmed = data.version.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

/**
 * Revalidates the entry document cache and reloads the page to pick up a new release.
 */
export function reloadApp(): void {
  if (typeof window === 'undefined') return;
  if (typeof globalThis.fetch === 'function') {
    globalThis
      .fetch(window.location.pathname, { cache: 'reload' })
      .catch(() => {})
      .finally(() => {
        window.location.reload();
      });
    return;
  }
  window.location.reload();
}
