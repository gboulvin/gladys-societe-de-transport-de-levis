# Société de transport de Lévis

Next bus departures of the Lévis transit network (STLévis), from its public timetable.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Société de transport de Lévis** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Stop number**: the number on the stop sign, several separated by commas (10 at most);
- **Routes to keep** (optional): only these route numbers are shown;
- **Alert delay**: the _Bus approaching_ trigger fires when a bus is due within this many minutes;
- **Refresh interval**: how often departures are recomputed (one minute minimum).

The **Test the timetable** button downloads the timetable and checks that each stop exists. No account or API key is needed; the integration works over the cloud (the public STLévis timetable) and is meant for the Lévis network in Canada.

## Usage

Each stop becomes a device with two sensors: minutes before the **next** and the **following** departure. Add them to your dashboards and scenes.

**Limits:** STLévis publishes the scheduled timetable only, not real-time positions. Times are therefore scheduled times, and delays are not shown. When no bus is scheduled in the next 24 hours, the sensors keep their last value.

## Scenes and dashboards

- **Trigger _Bus approaching_**: fires once per bus when it is due within the alert delay. Optional filters: stop number and route. Variables: `stop_code`, `stop_name`, `route`, `headsign`, `minutes`, `departure_time`.
- **Action _Find the next bus_**: looks up the next scheduled bus of a stop (the first configured one by default), optionally on one route. Outputs: `found`, `route`, `headsign`, `minutes`, `departure_time`.
- **Widget _Next buses_**: the next five departures of a stop, with a button to reload the timetable. Its _Stop number_ setting is optional.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-societe-de-transport-de-levis/issues).
