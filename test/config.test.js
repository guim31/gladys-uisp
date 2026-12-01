import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  isConfigured,
  normalizeConfig,
  pollIntervalMs,
  siteFilter,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims, types the booleans and refuses unknown choices', () => {
  const config = normalizeConfig({
    uisp_url: ' https://uisp.example.com ',
    api_token: ' token ',
    accept_self_signed: 'true',
    allow_reboot: 'false',
    poll_interval: 45,
    language: 'it',
  });
  assert.equal(config.uisp_url, 'https://uisp.example.com');
  assert.equal(config.api_token, 'token');
  assert.equal(config.accept_self_signed, true);
  assert.equal(config.allow_reboot, false);
  assert.equal(config.poll_interval, '60');
  assert.equal(config.language, 'fr');
  assert.equal(normalizeConfig({ poll_interval: 300 }).poll_interval, '300');
});

test('a config needs the address and the token', () => {
  assert.equal(isConfigured(normalizeConfig({ uisp_url: 'x' })), false);
  assert.equal(isConfigured(normalizeConfig({ api_token: 'x' })), false);
  assert.equal(isConfigured(normalizeConfig({ uisp_url: 'x', api_token: 'y' })), true);
  assert.equal(pollIntervalMs(normalizeConfig({ poll_interval: '120' })), 120000);
});

test('the followed sites are split on commas and semicolons, without case', () => {
  assert.deepEqual(siteFilter(normalizeConfig({ sites: ' Home, Barn;;  ' })), ['home', 'barn']);
  assert.deepEqual(siteFilter(normalizeConfig({})), []);
});
