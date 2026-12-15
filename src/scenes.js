// -----------------------------------------------------------------------------
// Scene actions. The trigger (bus_approaching) is fired by src/devices/stop.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { stopCodes } from './config.js';
import { departuresOf } from './devices/stop.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Look up the next scheduled bus of a stop (the first configured one by
  // default), optionally on one route. Never throws for "no bus": the scene
  // author gates on `found`.
  async next_departure(gladys, { fields, config, deps }) {
    const code = fields.stop_code || stopCodes(config)[0];
    if (!code) {
      throw new Error('No stop configured');
    }
    logger.info(`Scene action next_departure <- stop ${code}`);
    const filter = fields.route ? { ...config, route_filter: fields.route } : config;
    const { data, departures } = await departuresOf(code, filter, { count: 1, deps });
    const next = departures[0];
    if (!data || !next) {
      return { found: false, route: '', headsign: '', minutes: 0, departure_time: '' };
    }
    return {
      found: true,
      route: next.route,
      headsign: next.headsign,
      minutes: next.minutes,
      departure_time: next.time,
    };
  },
};
