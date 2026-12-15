// Synthetic STLévis feed and helpers shared by the tests (no network).
import { deflateRawSync } from 'node:zlib';

/** Build a zip archive (deflated entries) from { name: text }. */
export function makeZip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBuf = Buffer.from(name);
    const data = deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(Buffer.byteLength(text), 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(Buffer.byteLength(text), 24);
    entry.writeUInt16LE(nameBuf.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    central.push(entry, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

export const FEED_FILES = {
  'stops.txt': 'stop_id,stop_code,stop_name\nS1,1234,"Rue Test, Lévis"\nS2,5678,Autre arrêt\n',
  'routes.txt': 'route_id,route_short_name,route_long_name\nR11,11,Onze\nR12,12,Douze\n',
  'trips.txt':
    'route_id,service_id,trip_id,trip_headsign\nR11,WK,T1,Centre\nR11,WK,T2,Centre\nR12,WK,T3,Gare\nR11,NIGHT,T4,Nuit\nR11,HOL,T5,Férié\n',
  'stop_times.txt':
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence\n' +
    'T1,08:00:00,08:00:00,S1,1\nT1,10:07:00,10:07:00,S1,2\nT2,10:30:00,10:30:00,S1,1\n' +
    'T3,10:02:00,10:02:00,S1,1\nT3,10:05:00,10:05:00,S2,2\nT4,25:10:00,25:10:00,S1,1\nT5,10:01:00,10:01:00,S1,1\n',
  'calendar.txt':
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n' +
    'WK,1,1,1,1,1,0,0,20260101,20271231\nNIGHT,1,1,1,1,1,1,1,20260101,20271231\n',
  'calendar_dates.txt': 'service_id,date,exception_type\nHOL,20261215,1\nWK,20261216,2\n',
};

// 2026-12-15 (Tuesday) 10:00 in Lévis (EST, UTC-5).
export const NOW = new Date('2026-12-15T15:00:00Z');

export function fakeFetch(files = FEED_FILES) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const zip = makeZip(files);
    return { ok: true, status: 200, arrayBuffer: async () => zip };
  };
  return { fetch: impl, calls };
}
