import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller, testFeed, warmUp } from '../src/devices/index.js';
import { findStopCode, pollStop, resetAnnounced } from '../src/devices/stop.js';
import { normalizeConfig } from '../src/config.js';
import { clearFeedCache } from '../src/feed.js';
import { NOW, fakeFetch } from './fixtures.js';

const config = normalizeConfig({ stop_codes: '1234', alert_minutes: 5 });

beforeEach(() => {
  clearFeedCache();
  resetAnnounced();
});

test('no stop configured, no device', () => {
  assert.deepEqual(buildDiscoveredDevices(createFakeGladys(), normalizeConfig()), []);
});

test('Gladys accepts the discovery payload, and every feature carries its columns', async () => {
  const gladys = createFakeGladys();
  await warmUp(config, fakeFetch());
  const devices = buildDiscoveredDevices(gladys, normalizeConfig({ stop_codes: '1234,5678' }));
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.match(devices[0].name, /Rue Test/);
  for (const feature of devices[0].features) {
    for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[column], undefined, `${feature.external_id}: ${column}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('external ids derive from the stop code', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(findStopCode(gladys, device, config), '1234');
  assert.equal(findStopCode(gladys, { external_id: 'other' }, config), undefined);
});

test('pollStop publishes the minutes left and fires bus_approaching once per bus', async () => {
  const gladys = createFakeGladys();
  const deps = fakeFetch();
  await pollStop(gladys, '1234', config, { now: NOW, deps });
  const states = gladys.fake.states.map((s) => s.state);
  assert.deepEqual(states, [1, 2]);
  // 10:01, 10:02 and 10:07 -> only the first two are within 5 minutes.
  assert.equal(gladys.fake.sceneEvents.length, 2);
  assert.equal(gladys.fake.sceneEvents[0].key, 'bus_approaching');
  assert.equal(gladys.fake.sceneEvents[0].data.stop_code, '1234');

  await pollStop(gladys, '1234', config, { now: NOW, deps });
  assert.equal(gladys.fake.sceneEvents.length, 2, 'announced buses do not fire again');
});

test('an unknown stop publishes nothing', async () => {
  const gladys = createFakeGladys();
  await pollStop(gladys, '9999', config, { now: NOW, deps: fakeFetch() });
  assert.equal(gladys.fake.states.length, 0);
});

test('the poller skips polls inside the refresh interval', async () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  const poll = createPoller({ now: NOW, deps: fakeFetch() });
  const slow = normalizeConfig({ stop_codes: '1234', poll_frequency: 300 });
  assert.equal(await poll(gladys, device, slow), true);
  assert.equal(await poll(gladys, device, slow), false);
  assert.equal(await poll(gladys, { external_id: 'x' }, slow), false);
});

test('testFeed reports found and missing stops', async () => {
  const ok = await testFeed(config, fakeFetch());
  assert.match(ok.en, /Timetable OK: 1234/);
  const missing = await testFeed(normalizeConfig({ stop_codes: '1234,9999' }), fakeFetch());
  assert.match(missing.fr, /1 arrêt\(s\) introuvable/);
  assert.match((await testFeed(normalizeConfig())).de, /Haltestelle/);
});
