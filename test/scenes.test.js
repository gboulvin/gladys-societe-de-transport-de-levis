import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { clearFeedCache } from '../src/feed.js';
import { fakeFetch } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ stop_codes: '1234' });
const gladys = createFakeGladys();

beforeEach(() => clearFeedCache());

test('next_departure returns only the outputs the manifest declares', async () => {
  const result = await SCENE_ACTIONS.next_departure(gladys, {
    fields: { stop_code: '1234', route: '11' },
    config,
    deps: fakeFetch(),
  });
  const declared = manifest.scene_actions
    .find((a) => a.key === 'next_departure')
    .outputs.map((o) => o.key);
  assert.deepEqual(Object.keys(result).sort(), [...declared].sort());
});

test('next_departure answers found:false for an unknown stop, and fails without a stop', async () => {
  const none = await SCENE_ACTIONS.next_departure(gladys, {
    fields: { stop_code: '9999' },
    config,
    deps: fakeFetch(),
  });
  assert.equal(none.found, false);
  await assert.rejects(
    SCENE_ACTIONS.next_departure(gladys, { fields: {}, config: normalizeConfig() }),
    /No stop configured/,
  );
});

test('bus_approaching event data only carries variables the trigger declares', async () => {
  const { pollStop, resetAnnounced } = await import('../src/devices/stop.js');
  const { NOW } = await import('./fixtures.js');
  resetAnnounced();
  const fresh = createFakeGladys();
  await pollStop(fresh, '1234', config, { now: NOW, deps: fakeFetch() });
  const trigger = manifest.scene_triggers.find((t) => t.key === 'bus_approaching');
  const variables = trigger.variables.map((v) => v.key);
  assert.ok(fresh.fake.sceneEvents.length > 0);
  for (const event of fresh.fake.sceneEvents) {
    for (const key of Object.keys(event.data)) {
      assert.ok(variables.includes(key), `undeclared variable ${key}`);
    }
  }
});
