import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NEXT_DEPARTURES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { clearFeedCache } from '../src/feed.js';
import { fakeFetch } from './fixtures.js';

const gladys = createFakeGladys();
const widget = WIDGETS[NEXT_DEPARTURES_WIDGET];
const get = (settings, config) => widget.get(gladys, { settings, config, deps: fakeFetch() });

beforeEach(() => clearFeedCache());

test('the content is valid, whatever the state', async () => {
  const configured = normalizeConfig({ stop_codes: '1234' });
  for (const [settings, config] of [
    [{}, configured],
    [{ stop_code: '5678' }, configured],
    [{ stop_code: '9999' }, configured],
    [{}, normalizeConfig()],
  ]) {
    assert.deepEqual(validateWidgetContent(await get(settings, config)), []);
  }
});

test('the content lists the departures of the chosen stop', async () => {
  const content = await get({}, normalizeConfig({ stop_codes: '1234' }));
  assert.equal(content.components[0].text, 'Rue Test, Lévis');
  assert.ok(content.components.some((c) => c.type === 'status'));
});

test('the reload button clears the cache, other actions fail', async () => {
  const toast = await widget.action(gladys, { actionKey: 'reload' });
  assert.ok(toast.en);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope' }), /Unknown widget action/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, [NEXT_DEPARTURES_WIDGET]);
});
