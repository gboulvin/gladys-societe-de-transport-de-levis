// -----------------------------------------------------------------------------
// Device type: BUS STOP. One device per configured stop, with the minutes left
// before the next two scheduled departures. Cloud only: the data comes from
// the STLévis open-data feed.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { cachedStop, loadStops } from '../feed.js';
import { nextDepartures } from '../gtfs.js';
import { routeFilter, stopCodes } from '../config.js';

export const DEVICE_TYPE = 'stop';
export const BUS_APPROACHING_TRIGGER = 'bus_approaching';

const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = { NEXT: 'next-departure', FOLLOWING: 'following-departure' };

// Departures already announced by the trigger, so one bus fires once.
const announced = new Set();

function minutesFeature(ids, key, name) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.DURATION,
    type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
    unit: DEVICE_FEATURE_UNITS.MINUTES,
    min: 0,
    max: 1440,
    read_only: true,
    has_feedback: false,
    keep_history: false,
  };
}

export function buildDevice(gladys, code) {
  const ids = gladys.externalIds(DEVICE_TYPE, code);
  const name = cachedStop(code)?.stop.name;
  return {
    name: name ? `STLévis ${code} - ${name}` : `STLévis stop ${code}`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      minutesFeature(ids, FEATURE.NEXT, 'Next departure'),
      minutesFeature(ids, FEATURE.FOLLOWING, 'Following departure'),
    ],
  };
}

export function buildDevices(gladys, config) {
  return stopCodes(config).map((code) => buildDevice(gladys, code));
}

/** The configured stop code behind a device, or undefined. */
export function findStopCode(gladys, device, config) {
  return stopCodes(config).find(
    (code) => gladys.externalIds(DEVICE_TYPE, code).device === device.external_id,
  );
}

/**
 * Departures of a stop, with the user's route filter.
 * @param {object} deps optional network override (tests)
 * @returns {Promise<{ data: object|null, departures: object[] }>}
 */
export async function departuresOf(code, config, { count = 5, now, deps } = {}) {
  const stops = await loadStops([code], deps);
  const data = stops.get(code);
  return {
    data,
    departures: data ? nextDepartures(data, { now, count, routes: routeFilter(config) }) : [],
  };
}

/**
 * Poll one stop: publish the minutes left and fire `bus_approaching` once per
 * bus entering the alert window.
 */
export async function pollStop(gladys, code, config, options = {}) {
  const { data, departures } = await departuresOf(code, config, { ...options, count: 10 });
  if (!data) {
    logger.warn(`Stop ${code} not found in the STLévis feed`);
    return;
  }
  const ids = gladys.externalIds(DEVICE_TYPE, code);
  const states = [];
  if (departures[0]) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.NEXT),
      state: departures[0].minutes,
    });
  }
  if (departures[1]) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.FOLLOWING),
      state: departures[1].minutes,
    });
  }
  if (states.length > 0) {
    await gladys.publishStates(states);
  }
  for (const departure of departures) {
    if (departure.minutes > config.alert_minutes || announced.has(departure.key)) {
      continue;
    }
    announced.add(departure.key);
    await gladys.publishSceneEvent(BUS_APPROACHING_TRIGGER, {
      stop_code: code,
      stop_name: data.stop.name,
      route: departure.route,
      headsign: departure.headsign,
      minutes: departure.minutes,
      departure_time: departure.time,
    });
  }
  if (announced.size > 500) {
    announced.clear();
  }
}

export function resetAnnounced() {
  announced.clear();
}
