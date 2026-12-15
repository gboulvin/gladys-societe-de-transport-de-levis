// -----------------------------------------------------------------------------
// Download of the STLévis GTFS feed and per-stop cache.
//
// The timetable changes a few times a year: the feed is downloaded at most once
// a day and only what the configured stops need is kept in memory. The network
// is injectable so the tests never touch it.
// -----------------------------------------------------------------------------

import { GTFS_FILES, buildStopData, readZip } from './gtfs.js';

export const FEED_URL =
  'https://www.stlevis.ca/sites/default/files/public/assets/gtfs/transit/gtfs_stlevis.zip';
const MAX_AGE_MS = 24 * 3600 * 1000;
const MAX_BYTES = 200 * 1024 * 1024;

const cache = new Map(); // stop code -> { data, at }

export function clearFeedCache() {
  cache.clear();
}

/** The cached data of a stop, or undefined (never downloads). */
export function cachedStop(code) {
  return cache.get(code)?.data ?? undefined;
}

async function downloadFeed(fetchImpl) {
  const response = await fetchImpl(FEED_URL, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) {
    throw new Error(`STLévis GTFS download failed (HTTP ${response.status})`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_BYTES) {
    throw new Error('STLévis GTFS archive is unexpectedly large');
  }
  return readZip(buffer, GTFS_FILES);
}

/**
 * Load the data of the given stops, downloading the feed only when one of them
 * is missing or older than a day.
 * @returns {Promise<Map<string, object|null>>} stop code -> data (null: unknown stop)
 */
export async function loadStops(codes, { fetch: fetchImpl = fetch, now = Date.now() } = {}) {
  const stale = codes.filter((code) => {
    const entry = cache.get(code);
    return !entry || now - entry.at > MAX_AGE_MS;
  });
  if (stale.length > 0) {
    const files = await downloadFeed(fetchImpl);
    for (const code of stale) {
      cache.set(code, { data: buildStopData(files, code), at: now });
    }
  }
  return new Map(codes.map((code) => [code, cache.get(code).data]));
}
