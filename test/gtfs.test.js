import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  GTFS_FILES,
  buildStopData,
  nextDepartures,
  parseCsv,
  parseGtfsTime,
  readZip,
} from '../src/gtfs.js';
import { FEED_URL, clearFeedCache, loadStops } from '../src/feed.js';
import { FEED_FILES, NOW, fakeFetch, makeZip } from './fixtures.js';

beforeEach(() => clearFeedCache());

const dataOf = (code) => buildStopData(new Map(Object.entries(FEED_FILES)), code);

test('parseCsv handles BOM, quotes, escaped quotes and CRLF', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n'), [
    ['a', 'b'],
    ['x, y', 'say "hi"'],
  ]);
});

test('parseGtfsTime accepts hours above 24', () => {
  assert.equal(parseGtfsTime('25:10:00'), 25 * 3600 + 600);
  assert.equal(parseGtfsTime(''), null);
});

test('readZip extracts deflated entries and skips the others', () => {
  const zip = makeZip({ 'a.txt': 'hello', 'b.txt': 'skipped' });
  const files = readZip(zip, ['a.txt']);
  assert.equal(files.get('a.txt'), 'hello');
  assert.equal(files.has('b.txt'), false);
  assert.throws(() => readZip(Buffer.from('nope'), ['a.txt']), /Not a zip/);
});

test('buildStopData finds a stop by code or id, and null when unknown', () => {
  assert.equal(dataOf('1234').stop.name, 'Rue Test, Lévis');
  assert.equal(dataOf('S1').stop.code, '1234');
  assert.equal(dataOf('9999'), null);
});

test('nextDepartures lists the scheduled buses in order, with calendar exceptions', () => {
  // Tuesday 10:00: T3 (12) 10:02, T5 (HOL, added) 10:01, T1 10:07, T2 10:30.
  const list = nextDepartures(dataOf('1234'), { now: NOW });
  assert.deepEqual(
    list.map((d) => [d.route, d.minutes, d.time]),
    [
      ['11', 1, '10:01'],
      ['12', 2, '10:02'],
      ['11', 7, '10:07'],
      ['11', 30, '10:30'],
      // T4 (25:10:00) belongs to the service day starting now: tomorrow 01:10.
      ['11', 15 * 60 + 10, '01:10'],
    ],
  );
});

test('nextDepartures filters by route (case-insensitive) and honours the count', () => {
  const data = dataOf('1234');
  assert.deepEqual(
    nextDepartures(data, { now: NOW, routes: ['12'] }).map((d) => d.route),
    ['12'],
  );
  assert.equal(nextDepartures(data, { now: NOW, count: 2 }).length, 2);
});

test('a service removed by calendar_dates does not run', () => {
  // Wednesday 2026-12-16: WK is removed, NIGHT (01:10) and Thursday's 08:00 remain.
  const wednesday = new Date('2026-12-16T15:00:00Z');
  assert.deepEqual(
    nextDepartures(dataOf('1234'), { now: wednesday }).map((d) => d.time),
    ['01:10', '08:00'],
  );
});

test("yesterday's late service (after 24:00) shows up just after midnight", () => {
  // Wednesday 00:30 local: T4 of Tuesday's NIGHT service leaves at 01:10.
  const justAfterMidnight = new Date('2026-12-16T05:30:00Z');
  const [first] = nextDepartures(dataOf('1234'), { now: justAfterMidnight });
  assert.equal(first.time, '01:10');
  assert.equal(first.minutes, 40);
});

test('loadStops downloads once, caches per stop and refreshes after a day', async () => {
  const { fetch, calls } = fakeFetch();
  const stops = await loadStops(['1234', '9999'], { fetch, now: 1_000 });
  assert.equal(stops.get('1234').stop.id, 'S1');
  assert.equal(stops.get('9999'), null);
  await loadStops(['1234'], { fetch, now: 2_000 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0], FEED_URL);
  await loadStops(['1234'], { fetch, now: 25 * 3600 * 1000 + 5_000 });
  assert.equal(calls.length, 2);
});

test('a failed download is reported', async () => {
  const fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(loadStops(['1234'], { fetch }), /HTTP 503/);
});

test('the reader knows every file the feed needs', () => {
  assert.ok(GTFS_FILES.includes('stop_times.txt'));
});
