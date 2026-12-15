// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST stay consistent with the manifest defaults.
// -----------------------------------------------------------------------------

export const MAX_STOPS = 10;

export const DEFAULT_CONFIG = {
  stop_codes: '', // public stop numbers, comma separated
  route_filter: '', // route numbers to keep, comma separated (empty = all)
  alert_minutes: 5, // the bus_approaching trigger fires within this delay
  poll_frequency: 60, // seconds (Gladys polls once a minute at most)
};

const list = (value) =>
  String(value ?? '')
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * Merge the user config with the defaults and parse the lists.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    stop_codes: String(raw.stop_codes ?? DEFAULT_CONFIG.stop_codes),
    route_filter: String(raw.route_filter ?? DEFAULT_CONFIG.route_filter),
    alert_minutes: Number(raw.alert_minutes ?? DEFAULT_CONFIG.alert_minutes),
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}

/** Configured stop codes, without duplicates, capped to MAX_STOPS. */
export function stopCodes(config) {
  return [...new Set(list(config.stop_codes))].slice(0, MAX_STOPS);
}

/** Configured route filter (lowercase comparison is done by the reader). */
export function routeFilter(config) {
  return list(config.route_filter);
}
