// -----------------------------------------------------------------------------
// Minimal GTFS reader: a zip extractor (Node only ships zlib, and the
// integration has a single runtime dependency), a CSV parser and the
// "next departures of a stop" computation.
//
// STLévis publishes the SCHEDULED timetable only (static GTFS): there is no
// real-time feed, so delays are not known.
// -----------------------------------------------------------------------------

import { inflateRawSync } from 'node:zlib';

export const TIMEZONE = 'America/Toronto';
const DAY = 86400;

/**
 * Extract the wanted entries of a zip archive (stored or deflated).
 * @param {Buffer} buffer the zip file
 * @param {string[]} names entry names to extract
 * @returns {Map<string, string>} name -> utf8 text (absent entries are skipped)
 */
export function readZip(buffer, names) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error('Not a zip archive');
  }
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count; n += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error('Corrupted zip directory');
    }
    const method = buffer.readUInt16LE(offset + 10);
    const size = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    offset += 46 + nameLength + extraLength + commentLength;
    if (!names.includes(name)) {
      continue;
    }
    const start =
      localOffset +
      30 +
      buffer.readUInt16LE(localOffset + 26) +
      buffer.readUInt16LE(localOffset + 28);
    const raw = buffer.subarray(start, start + size);
    if (method !== 0 && method !== 8) {
      throw new Error(`Unsupported zip compression (${method}) for ${name}`);
    }
    files.set(name, (method === 8 ? inflateRawSync(raw) : raw).toString('utf8'));
  }
  return files;
}

/**
 * Parse a CSV text (RFC 4180 quotes, BOM, CRLF) into rows of cells.
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') {
        i += 1;
      }
      row.push(cell);
      cell = '';
      if (row.length > 1 || row[0] !== '') {
        rows.push(row);
      }
      row = [];
    } else {
      cell += c;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// Rows of a CSV text as objects keyed by the header, optionally filtered.
function table(text, keep = () => true) {
  if (!text) {
    return [];
  }
  const [header, ...rows] = parseCsv(text);
  const result = [];
  for (const cells of rows) {
    const entry = {};
    header.forEach((name, i) => {
      entry[name.trim()] = (cells[i] ?? '').trim();
    });
    if (keep(entry)) {
      result.push(entry);
    }
  }
  return result;
}

/** "HH:MM:SS" (hours may exceed 23) -> seconds since the service day start. */
export function parseGtfsTime(value) {
  const match = /^(\d{1,3}):(\d{2}):(\d{2})$/.exec(value ?? '');
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

export const GTFS_FILES = [
  'stops.txt',
  'routes.txt',
  'trips.txt',
  'stop_times.txt',
  'calendar.txt',
  'calendar_dates.txt',
];

/**
 * Extract what one stop needs from the feed: its identity, its scheduled
 * passages and the service calendar.
 * @param {Map<string, string>} files texts of the GTFS files
 * @param {string} stopCode the public stop number (stop_code) or the stop_id
 * @returns {object|null} null when the stop does not exist
 */
export function buildStopData(files, stopCode) {
  const stops = table(
    files.get('stops.txt'),
    (s) => s.stop_code === stopCode || s.stop_id === stopCode,
  );
  if (stops.length === 0) {
    return null;
  }
  const stopIds = new Set(stops.map((s) => s.stop_id));
  const routes = new Map(
    table(files.get('routes.txt')).map((r) => [
      r.route_id,
      r.route_short_name || r.route_long_name,
    ]),
  );
  const trips = new Map(table(files.get('trips.txt')).map((t) => [t.trip_id, t]));

  const times = [];
  const [header, ...rows] = parseCsv(files.get('stop_times.txt') ?? '');
  const col = Object.fromEntries((header ?? []).map((name, i) => [name.trim(), i]));
  for (const cells of rows) {
    if (!stopIds.has(cells[col.stop_id])) {
      continue;
    }
    const trip = trips.get(cells[col.trip_id]);
    const secs = parseGtfsTime(cells[col.departure_time]) ?? parseGtfsTime(cells[col.arrival_time]);
    if (trip && secs !== null) {
      times.push({
        serviceId: trip.service_id,
        route: routes.get(trip.route_id) ?? trip.route_id,
        headsign: trip.trip_headsign ?? '',
        secs,
      });
    }
  }

  const calendar = new Map(table(files.get('calendar.txt')).map((c) => [c.service_id, c]));
  const exceptions = new Map(
    table(files.get('calendar_dates.txt')).map((e) => [
      `${e.date}|${e.service_id}`,
      e.exception_type,
    ]),
  );
  return {
    stop: {
      id: stops[0].stop_id,
      code: stops[0].stop_code || stops[0].stop_id,
      name: stops[0].stop_name,
    },
    times,
    calendar,
    exceptions,
  };
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Built once: each Intl.DateTimeFormat holds native ICU memory the garbage
// collector does not see, so one per call would grow the container's memory.
const CLOCK_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

// Local wall clock (y, m, d, seconds since midnight) in the network's timezone.
function localClock(now) {
  const parts = Object.fromEntries(
    CLOCK_FORMAT.formatToParts(now).map((p) => [p.type, Number(p.value)]),
  );
  return {
    y: parts.year,
    m: parts.month,
    d: parts.day,
    secs: parts.hour * 3600 + parts.minute * 60 + parts.second,
  };
}

function serviceRuns(data, serviceId, date, weekday) {
  const exception = data.exceptions.get(`${date}|${serviceId}`);
  if (exception === '1') {
    return true;
  }
  if (exception === '2') {
    return false;
  }
  const entry = data.calendar.get(serviceId);
  return Boolean(
    entry && entry[weekday] === '1' && entry.start_date <= date && date <= entry.end_date,
  );
}

const pad = (n) => String(n).padStart(2, '0');

/** Seconds since midnight (may exceed 24 h) -> "HH:MM". */
export function formatClock(secs) {
  return `${pad(Math.floor(secs / 3600) % 24)}:${pad(Math.floor((secs % 3600) / 60))}`;
}

/**
 * The next scheduled departures of a stop.
 * @param {object} data result of buildStopData
 * @param {{ now?: Date, routes?: string[], count?: number }} [options]
 * @returns {{ key: string, route: string, headsign: string, minutes: number, time: string }[]}
 */
export function nextDepartures(data, { now = new Date(), routes = [], count = 5 } = {}) {
  const clock = localClock(now);
  const wanted = routes.map((r) => r.toLowerCase());
  const found = [];
  // Yesterday's service day still runs past midnight (times above 24:00:00).
  for (const offset of [-1, 0, 1]) {
    const day = new Date(Date.UTC(clock.y, clock.m - 1, clock.d + offset));
    const date = `${day.getUTCFullYear()}${pad(day.getUTCMonth() + 1)}${pad(day.getUTCDate())}`;
    const weekday = WEEKDAYS[day.getUTCDay()];
    for (const t of data.times) {
      const delta = offset * DAY + t.secs - clock.secs;
      if (delta < 0 || delta > DAY) {
        continue;
      }
      if (wanted.length > 0 && !wanted.includes(t.route.toLowerCase())) {
        continue;
      }
      if (serviceRuns(data, t.serviceId, date, weekday)) {
        found.push({
          key: `${data.stop.id}|${date}|${t.route}|${t.secs}`,
          route: t.route,
          headsign: t.headsign,
          minutes: Math.floor(delta / 60),
          time: formatClock(t.secs),
          delta,
        });
      }
    }
  }
  return found
    .sort((a, b) => a.delta - b.delta)
    .slice(0, count)
    .map(({ key, route, headsign, minutes, time }) => ({ key, route, headsign, minutes, time }));
}
