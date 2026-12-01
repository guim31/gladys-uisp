// -----------------------------------------------------------------------------
// The UISP client against the fake server: the shapes of a read, the errors
// sorted by kind, the model and the site filter.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUispClient } from '../src/uisp/client.js';
import { ERROR_KINDS } from '../src/uisp/errors.js';
import { normalizeBaseUrl } from '../src/uisp/http.js';
import { filterSites, normalizeMac, toEquipment, toOutage } from '../src/uisp/model.js';
import { API_TOKEN, fixture, startFakeUisp } from './helpers/fakeUisp.js';
import { normalizeConfig } from '../src/config.js';

const clientFor = (uisp, overrides = {}) =>
  createUispClient(normalizeConfig({ uisp_url: uisp.url, api_token: API_TOKEN, ...overrides }));

test('the address typed by the user becomes an origin', () => {
  assert.equal(normalizeBaseUrl('uisp.example.com'), 'https://uisp.example.com');
  assert.equal(
    normalizeBaseUrl('https://uisp.example.com:8443/nms/dashboard/'),
    'https://uisp.example.com:8443',
  );
  assert.equal(normalizeBaseUrl('http://192.0.2.10/'), 'http://192.0.2.10');
  assert.equal(normalizeBaseUrl(''), '');
  assert.equal(normalizeBaseUrl('https://'), '');
});

test('one read: sites, authorized devices with their figures, outages in progress', async () => {
  const uisp = await startFakeUisp();
  try {
    const client = clientFor(uisp);
    assert.equal(await client.version(), '3.1.73');
    const snapshot = await client.snapshot();
    assert.deepEqual(
      snapshot.sites.map((s) => s.name),
      ['Home', 'Barn'],
    );
    // The device waiting for adoption is left out.
    assert.equal(snapshot.devices.length, 5);
    const router = snapshot.devices.find((d) => d.key === 'fcecda000001');
    assert.equal(router.online, true);
    assert.equal(router.cpu, 12);
    assert.equal(router.temperature, 48.5);
    // The WAN port gives the throughput (eth0), not the LAN nor the bridge.
    assert.equal(router.rx, 48000000);
    assert.equal(router.tx, 6000000);
    const radio = snapshot.devices.find((d) => d.key === 'fcecda000003');
    assert.equal(radio.wireless, true);
    assert.equal(radio.signal, -58);
    // No WAN: the radio interface is the link.
    assert.equal(radio.rx, 25000000);
    const sw = snapshot.devices.find((d) => d.key === 'fcecda000002');
    assert.equal(sw.traffic, false);
    assert.equal(sw.rx, null);
    const backhaul = snapshot.devices.find((d) => d.key === 'fcecda000004');
    assert.equal(backhaul.online, false);
    assert.equal(backhaul.cpu, null);
    assert.deepEqual(
      snapshot.outages.map((o) => o.deviceId),
      ['0b2c1a52-0000-4000-8000-000000000004'],
    );
    // Three requests per read, devices with their interfaces.
    assert.equal(uisp.calls('GET', /\/devices$/).at(-1).query, '?withInterfaces=true');
    assert.match(uisp.calls('GET', /\/outages$/).at(-1).query, /inProgress=true/);
  } finally {
    await uisp.close();
  }
});

test('the real answers of a UISP without hardware read as an empty network', async () => {
  const uisp = await startFakeUisp();
  try {
    uisp.state.sites = fixture('sites-real-empty.json');
    uisp.state.devices = [];
    uisp.state.outages = fixture('outages-real-empty.json');
    const snapshot = await clientFor(uisp).snapshot();
    assert.deepEqual(snapshot, {
      sites: [{ id: '5a1e0000-0000-4000-8000-000000000001', name: 'My First Site', parent: null }],
      devices: [],
      outages: [],
    });
  } finally {
    await uisp.close();
  }
});

test('the errors are sorted by what the user can do', async () => {
  const uisp = await startFakeUisp();
  try {
    // /nms/version answers without a token: the token is checked too.
    await assert.rejects(clientFor(uisp, { api_token: 'wrong' }).version(), {
      kind: ERROR_KINDS.AUTH,
    });
    await assert.rejects(clientFor(uisp, { api_token: 'wrong' }).snapshot(), {
      kind: ERROR_KINDS.AUTH,
    });
    uisp.state.readOnly = true;
    await assert.rejects(clientFor(uisp).restart('0b2c1a52-0000-4000-8000-000000000001'), {
      kind: ERROR_KINDS.FORBIDDEN,
    });
    uisp.state.readOnly = false;
    await assert.rejects(clientFor(uisp).restart('0b2c1a52-0000-4000-8000-00000000dead'), {
      kind: ERROR_KINDS.NOT_FOUND,
    });
    uisp.state.htmlStatus = 200;
    await assert.rejects(clientFor(uisp).snapshot(), { kind: ERROR_KINDS.NOT_UISP });
    uisp.state.htmlStatus = 404;
    await assert.rejects(clientFor(uisp).version(), { kind: ERROR_KINDS.NOT_UISP });
    uisp.state.htmlStatus = 503;
    await assert.rejects(clientFor(uisp).snapshot(), { kind: ERROR_KINDS.REFUSED, status: 503 });
    // A command accepted without a body is a success.
    uisp.state.htmlStatus = null;
    uisp.state.emptyCommandAnswer = true;
    assert.equal(await clientFor(uisp).restart('0b2c1a52-0000-4000-8000-000000000001'), undefined);
  } finally {
    await uisp.close();
  }
  await assert.rejects(clientFor({ url: 'http://127.0.0.1:1' }).snapshot(), {
    name: 'UispTransportError',
  });
  await assert.rejects(clientFor({ url: '' }).snapshot(), { kind: ERROR_KINDS.NOT_UISP });
});

test('the model leaves out what UISP does not give, never 0', () => {
  assert.equal(normalizeMac('FC:EC:DA:00:00:01'), 'fcecda000001');
  assert.equal(normalizeMac('fc:ec'), null);
  assert.equal(toEquipment({}), null);
  const bare = toEquipment({ identification: { id: '0B2C1A52-0000-4000-8000-0000000000AA' } });
  assert.equal(bare.key, '0b2c1a520000400080000000000000aa');
  assert.equal(bare.name, '0B2C1A52-0000-4000-8000-0000000000AA');
  assert.equal(bare.online, false);
  assert.equal(bare.cpu, null);
  assert.equal(bare.traffic, false);
  assert.equal(toOutage({ id: 'x', inProgress: false }), null);
});

test('the site filter keeps the followed sites, by name or id, and their client sites', () => {
  const device = (key, siteId) => ({ key, siteId });
  const snapshot = {
    sites: [
      { id: 'S1', name: 'Home', parent: null },
      { id: 'S2', name: 'Barn', parent: null },
      { id: 'E1', name: 'Client 1', parent: 'S2' },
    ],
    devices: [device('a', 'S1'), device('b', 'S2'), device('c', 'E1'), device('d', null)],
    outages: [{ id: 'o', siteId: 'E1' }],
  };
  assert.deepEqual(
    filterSites(snapshot, ['barn']).devices.map((d) => d.key),
    ['b', 'c'],
  );
  assert.equal(filterSites(snapshot, ['barn']).outages.length, 1);
  assert.deepEqual(
    filterSites(snapshot, ['s1']).devices.map((d) => d.key),
    ['a'],
  );
  assert.equal(filterSites(snapshot, []), snapshot);
});
