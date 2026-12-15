// -----------------------------------------------------------------------------
// Dashboard widget: the next departures of a stop.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { stopCodes } from './config.js';
import { clearFeedCache } from './feed.js';
import { departuresOf } from './devices/stop.js';

const logger = createLogger({ name: 'widgets' });

export const NEXT_DEPARTURES_WIDGET = 'next_departures';

function colorOf(minutes) {
  if (minutes <= 2) {
    return WIDGET_COLORS.DANGER;
  }
  return minutes <= 10 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
}

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [NEXT_DEPARTURES_WIDGET]: {
    // `settings.stop_code` picks the stop (the first configured one by default).
    async get(gladys, { settings = {}, config, deps }) {
      const code = settings.stop_code || stopCodes(config)[0];
      logger.debug(`onWidgetGet <- ${NEXT_DEPARTURES_WIDGET} (${code})`);
      if (!code) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: text(
                'Set a stop number in the integration configuration.',
                "Indiquez un numéro d'arrêt dans la configuration de l'intégration.",
                'Geben Sie in der Konfiguration der Integration eine Haltestellennummer an.',
                'Indique un número de parada en la configuración de la integración.',
              ),
            },
          ],
        };
      }
      const { data, departures } = await departuresOf(code, config, { count: 5, deps });
      if (!data) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: text(
                `Stop ${code} was not found in the STLévis timetable.`,
                `L'arrêt ${code} est introuvable dans l'horaire de STLévis.`,
                `Die Haltestelle ${code} wurde im STLévis-Fahrplan nicht gefunden.`,
                `La parada ${code} no se encuentra en el horario de STLévis.`,
              ),
            },
          ],
        };
      }
      const components = [{ type: 'text', text: data.stop.name, variant: 'heading' }];
      if (departures.length === 0) {
        components.push({
          type: 'text',
          text: text(
            'No departure scheduled in the next 24 hours.',
            'Aucun passage prévu dans les prochaines 24 heures.',
            'Keine Abfahrt in den nächsten 24 Stunden geplant.',
            'Ninguna salida prevista en las próximas 24 horas.',
          ),
        });
      } else {
        components.push({
          type: 'status',
          items: departures.map((d) => ({
            label: `${d.route} ${d.headsign}`.trim().slice(0, 40),
            icon: 'truck',
            value: `${d.minutes} min (${d.time})`,
            color: colorOf(d.minutes),
          })),
        });
      }
      components.push({
        type: 'button',
        label: text(
          'Reload the timetable',
          "Recharger l'horaire",
          'Fahrplan neu laden',
          'Recargar el horario',
        ),
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: 'reload', params: {} },
      });
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey }) {
      if (actionKey !== 'reload') {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      clearFeedCache();
      return text(
        'Timetable reloaded.',
        'Horaire rechargé.',
        'Fahrplan neu geladen.',
        'Horario recargado.',
      );
    },
  },
};

/** Nudge the core to re-pull the widgets now (fire-and-forget). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
