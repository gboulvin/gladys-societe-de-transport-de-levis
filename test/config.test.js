import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  MAX_STOPS,
  normalizeConfig,
  routeFilter,
  stopCodes,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ alert_minutes: '8', poll_frequency: '120' });
  assert.equal(config.alert_minutes, 8);
  assert.equal(config.poll_frequency, 120);
});

test('stopCodes splits, trims, deduplicates and caps the list', () => {
  assert.deepEqual(stopCodes(normalizeConfig({ stop_codes: ' 1234, 5678;1234 ' })), [
    '1234',
    '5678',
  ]);
  assert.deepEqual(stopCodes(normalizeConfig()), []);
  const many = Array.from({ length: 30 }, (_, i) => i + 1).join(',');
  assert.equal(stopCodes(normalizeConfig({ stop_codes: many })).length, MAX_STOPS);
});

test('routeFilter lists the routes to keep', () => {
  assert.deepEqual(routeFilter(normalizeConfig({ route_filter: '11, 12' })), ['11', '12']);
});
