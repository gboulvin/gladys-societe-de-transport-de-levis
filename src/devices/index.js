// -----------------------------------------------------------------------------
// Device registry: the integration has one device type, the bus stop.
// -----------------------------------------------------------------------------

import { loadStops } from '../feed.js';
import { stopCodes } from '../config.js';
import { buildDevices, findStopCode, pollStop } from './stop.js';

export { BUS_APPROACHING_TRIGGER } from './stop.js';

// Every scene trigger key the integration fires (declared in the manifest).
export const SCENE_TRIGGER_KEYS = ['bus_approaching'];

/** Discovery payload: one device per configured stop. */
export function buildDiscoveredDevices(gladys, config) {
  return buildDevices(gladys, config);
}

/** Download the feed first so the discovered devices carry the real stop names. */
export async function warmUp(config, deps) {
  const codes = stopCodes(config);
  if (codes.length > 0) {
    await loadStops(codes, deps);
  }
}

/**
 * Poll dispatcher: read the stop at the refresh interval the user chose
 * (Gladys polls once a minute at most; slower intervals skip polls).
 * Resolves `true` when read, `false` when skipped.
 */
export function createPoller(options = {}) {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const code = findStopCode(gladys, device, config);
    if (!code) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(code);
    // Gladys' ticks drift by a few milliseconds: half a minute of tolerance.
    if (lastRead !== undefined && now - lastRead < config.poll_frequency * 1000 - 30_000) {
      return false;
    }
    await pollStop(gladys, code, config, options);
    lastReads.set(code, now);
    return true;
  };
}

const msg = (en, fr, de, es) => ({ en, fr, de, es });

/**
 * Handler of the `test_feed` manifest action: download the timetable and tell
 * whether each configured stop exists.
 */
export async function testFeed(config, deps) {
  const codes = stopCodes(config);
  if (codes.length === 0) {
    return msg(
      'No stop configured yet: enter a stop number first.',
      "Aucun arrêt configuré : saisissez d'abord un numéro d'arrêt.",
      'Noch keine Haltestelle konfiguriert: Geben Sie zuerst eine Nummer ein.',
      'Aún no hay parada configurada: introduzca primero un número.',
    );
  }
  const stops = await loadStops(codes, deps);
  const names = [...stops].map(([code, data]) =>
    data ? `${code} (${data.stop.name})` : `${code} ?`,
  );
  const missing = [...stops].filter(([, data]) => !data).length;
  const list = names.join(', ');
  return missing === 0
    ? msg(
        `Timetable OK: ${list}.`,
        `Horaire OK : ${list}.`,
        `Fahrplan OK: ${list}.`,
        `Horario OK: ${list}.`,
      )
    : msg(
        `Timetable downloaded, but ${missing} stop(s) not found: ${list}.`,
        `Horaire téléchargé, mais ${missing} arrêt(s) introuvable(s) : ${list}.`,
        `Fahrplan geladen, aber ${missing} Haltestelle(n) nicht gefunden: ${list}.`,
        `Horario descargado, pero ${missing} parada(s) no encontrada(s): ${list}.`,
      );
}
