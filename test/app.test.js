// -----------------------------------------------------------------------------
// End to end: the integration between the SDK's fake Gladys and the fake UISP
// server. Refresh by the container's own timer (no onPoll), scene events on
// transitions only, the restart behind its option, the widget, the status,
// and quiet logs that never show the token.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createWorld } from './helpers/world.js';
import { API_TOKEN, createUispState } from './helpers/fakeUisp.js';
import { HEARTBEAT_MS } from '../src/app.js';
import { LANGUAGES } from '../src/config.js';

const SEL = 'ext:test-integration';
const feature = (mac, key) => `${SEL}:device:${mac}:${key}`;
const server = (key) => `${SEL}:server:uisp:${key}`;
const ROUTER = `${SEL}:device:fcecda000001`;
const SWITCH = `${SEL}:device:fcecda000002`;
const BACKHAUL = `${SEL}:device:fcecda000004`;
const RADIO_ID = '0b2c1a52-0000-4000-8000-000000000003';
const BACKHAUL_ID = '0b2c1a52-0000-4000-8000-000000000004';

/** A clock the tests move by hand. */
function createClock(start = Date.UTC(2026, 10, 2, 8, 0, 0)) {
  let value = start;
  return {
    now: () => value,
    advance(ms) {
      value += ms;
    },
  };
}

/** Wait until `condition()` holds, letting the real I/O of the fake server run. */
async function until(condition, what) {
  for (let i = 0; i < 400; i += 1) {
    if (condition()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.fail(`timed out waiting for ${what}`);
}

test('discovery: the summary and every authorized device, states once added', async () => {
  const world = await createWorld();
  try {
    const devices = world.gladys.fake.discoveredDevices;
    assert.deepEqual(
      devices.map((d) => d.name),
      ['UISP', 'Gateway', 'Core switch', 'Barn link', 'Backhaul', 'Fiber ONU'],
    );
    // Nothing published before the user adds a device.
    assert.equal(world.gladys.fake.states.length, 0);
    await world.addDevices();
    const last = (id) => world.gladys.fake.lastState(id);
    assert.equal(last(feature('fcecda000001', 'online')), 1);
    assert.equal(last(feature('fcecda000001', 'cpu')), 12);
    assert.equal(last(feature('fcecda000001', 'uptime')), 360);
    assert.equal(last(feature('fcecda000001', 'temperature')), 48.5);
    assert.equal(last(feature('fcecda000001', 'rx')), 48);
    assert.equal(last(feature('fcecda000001', 'tx')), 6);
    assert.equal(last(feature('fcecda000003', 'signal')), -58);
    assert.equal(last(feature('fcecda000004', 'online')), 0);
    // An offline device keeps no invented figure.
    assert.equal(last(feature('fcecda000004', 'cpu')), undefined);
    assert.equal(last(server('devices_online')), 4);
    assert.equal(last(server('devices_offline')), 1);
    assert.equal(last(server('outages')), 1);
    const firmware = world.gladys.fake.states.find(
      (s) => s.device_feature_external_id === feature('fcecda000001', 'firmware'),
    );
    assert.equal(firmware.text, 'v2.2.5');
    // The widget is told about the new devices.
    assert.ok(world.gladys.fake.widgetRefreshes.includes('network'));
  } finally {
    await world.close();
  }
});

test('the followed sites limit the devices, the counters and the outages', async () => {
  const world = await createWorld({ config: { sites: 'home' } });
  try {
    assert.deepEqual(
      world.gladys.fake.discoveredDevices.map((d) => d.name),
      ['UISP', 'Gateway', 'Core switch', 'Fiber ONU'],
    );
    await world.addDevices((d) => d.name === 'UISP');
    assert.equal(world.gladys.fake.lastState(server('devices_offline')), 0);
    assert.equal(world.gladys.fake.lastState(server('outages')), 0);
  } finally {
    await world.close();
  }
});

test('the container refreshes the states by its own timer, without any onPoll', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const clock = createClock();
  const world = await createWorld({ timers: true, now: clock.now });
  try {
    await world.addDevices();
    assert.equal(world.gladys.fake.lastState(feature('fcecda000003', 'online')), 1);
    world.uisp.state.setStatus(RADIO_ID, 'disconnected');
    clock.advance(60000);
    t.mock.timers.tick(60000);
    await until(
      () => world.gladys.fake.lastState(feature('fcecda000003', 'online')) === 0,
      'the radio offline state',
    );
    assert.ok(!world.gladys.fake.wsMessages.some((m) => m.type === 'device.poll'));
  } finally {
    await world.close();
  }
});

test('onPoll is a fallback: it reads only when the timer has not for 90 % of a period', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    const [device] = await world.addDevices((d) => d.external_id === ROUTER);
    const reads = () => world.uisp.calls('GET', /\/devices$/).length;
    const before = reads();
    assert.deepEqual(await world.gladys.fake.poll(device), { success: true });
    assert.equal(reads(), before, 'read just done: skipped');
    clock.advance(55000);
    await world.gladys.fake.poll(device);
    assert.equal(reads(), before + 1);
  } finally {
    await world.close();
  }
});

test('only the changes are published, and an unchanged value again after the heartbeat', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    await world.addDevices((d) => d.external_id === SWITCH);
    const count = world.gladys.fake.states.length;
    clock.advance(60000);
    await world.app.readNow();
    assert.equal(world.gladys.fake.states.length, count, 'nothing changed, nothing sent');
    await world.gladys.fake.deviceUpdated(
      structuredClone(world.gladys.fake.discoveredDevices.find((d) => d.external_id === SWITCH)),
    );
    assert.ok(world.gladys.fake.states.length > count, 'republished on onDeviceUpdated');
    assert.ok(HEARTBEAT_MS <= 12 * 60 * 60 * 1000);
  } finally {
    await world.close();
  }
});

test('scene events: offline and back online on transitions only, with the duration', async () => {
  const clock = createClock();
  const world = await createWorld({ now: clock.now });
  try {
    assert.deepEqual(world.gladys.fake.sceneEvents, [], 'the first read only learns');
    world.uisp.state.setStatus(RADIO_ID, 'disconnected');
    clock.advance(60000);
    await world.app.readNow();
    assert.deepEqual(world.gladys.fake.sceneEvents, [
      {
        key: 'device_offline',
        data: {
          device: `${SEL}:device:fcecda000003`,
          device_name: 'Barn link',
          model: 'LiteBeam 5AC Gen2',
          site: 'Barn',
          mac: 'FC:EC:DA:00:00:03',
        },
      },
    ]);
    clock.advance(60000);
    await world.app.readNow();
    assert.equal(world.gladys.fake.sceneEvents.length, 1, 'still offline: no new event');
    world.uisp.state.setStatus(RADIO_ID, 'active');
    world.uisp.state.setStatus(BACKHAUL_ID, 'active');
    clock.advance(4 * 60000);
    await world.app.readNow();
    const back = world.gladys.fake.sceneEvents.filter((e) => e.key === 'device_back_online');
    assert.deepEqual(
      back.map((e) => [e.data.device_name, e.data.offline_minutes]),
      [
        ['Barn link', 5],
        // Offline since before the container started: duration unknown.
        ['Backhaul', 6],
      ],
    );
    const info = world.logger.at('info').map((l) => l.text);
    assert.ok(info.includes('Barn link is offline (UISP status disconnected)'));
    assert.ok(info.includes('Barn link is back online'));
  } finally {
    await world.close();
  }
});

test('restart: off by default, then refused or done with a message in red or green', async () => {
  const world = await createWorld();
  try {
    let ack = await world.gladys.fake.action('restart_device', { device: ROUTER });
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Autoriser les redémarrages/);
    assert.match(ack.error.de, /Neustarts erlauben/);

    await world.gladys.fake.configUpdated({ ...world.config, allow_reboot: true });
    ack = await world.gladys.fake.action('restart_device', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Choisissez l'équipement/);
    ack = await world.gladys.fake.action('restart_device', { device: `${SEL}:server:uisp` });
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /not the UISP summary/);
    ack = await world.gladys.fake.action('restart_device', { device: BACKHAUL });
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /Backhaul est hors ligne/);
    ack = await world.gladys.fake.action('restart_device', {
      device: `${SEL}:device:aabbccddeeff`,
    });
    assert.equal(ack.success, false);
    assert.match(ack.error.es, /ya no está en UISP/);

    world.uisp.state.readOnly = true;
    ack = await world.gladys.fake.action('restart_device', { device: ROUTER });
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /accès en écriture/);
    assert.deepEqual(world.uisp.state.restarted, []);

    world.uisp.state.readOnly = false;
    ack = await world.gladys.fake.action('restart_device', { device: ROUTER });
    assert.equal(ack.success, true);
    assert.match(ack.data.message.fr, /Gateway redémarre/);
    assert.deepEqual(world.uisp.state.restarted, ['0b2c1a52-0000-4000-8000-000000000001']);
    assert.ok(world.logger.at('info').some((l) => l.text === 'Command: restart of Gateway'));

    const scene = await world.gladys.fake.sceneAction('restart_device', { device: SWITCH });
    assert.equal(scene.success, true);
  } finally {
    await world.close();
  }
});

test('connection test: green with the figures, red with the reason', async () => {
  const world = await createWorld();
  try {
    let ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, true);
    assert.equal(
      ack.data.message.fr,
      'Connecté à UISP 3.1.73 : 5 équipements suivis, 1 hors ligne, 1 coupure(s) en cours.',
    );
    world.uisp.state.token = 'another-token';
    ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.fr, /jeton d'API refusé/);
    await world.gladys.fake.configUpdated({ uisp_url: '', api_token: '' });
    ack = await world.gladys.fake.action('test_connection', {});
    assert.equal(ack.success, false);
    assert.match(ack.error.en, /Fill in the UISP address/);
  } finally {
    await world.close();
  }
});

test('the status says why, in the four languages, and recovers', async () => {
  const world = await createWorld({ config: { api_token: 'wrong-token' } });
  try {
    const status = world.gladys.fake.connectionStatus;
    assert.equal(status.connected, false);
    assert.deepEqual(Object.keys(status.message).sort(), [...LANGUAGES].sort());
    assert.match(status.message.fr, /UISP injoignable : jeton d'API refusé/);
    await world.gladys.fake.configUpdated({ ...world.config, api_token: API_TOKEN });
    assert.equal(world.gladys.fake.connectionStatus.connected, true);
    world.uisp.state.htmlStatus = 200;
    await world.app.readNow();
    assert.match(world.gladys.fake.connectionStatus.message.en, /does not answer like a UISP/);
    // UISP restarting behind its proxy: unreachable, and the message follows the reason.
    world.uisp.state.htmlStatus = 502;
    await world.app.readNow();
    assert.match(world.gladys.fake.connectionStatus.message.en, /unexpected answer \(HTTP 502\)/);
    world.uisp.state.htmlStatus = 503;
    await world.app.readNow();
    assert.match(world.gladys.fake.connectionStatus.message.en, /HTTP 503/);
  } finally {
    await world.close();
  }
});

test('the widget: counts, offline devices under their Gladys name, a setting to hide them', async () => {
  const world = await createWorld();
  try {
    const [backhaul] = await world.addDevices((d) => d.external_id === BACKHAUL);
    await world.gladys.fake.deviceUpdated({ ...structuredClone(backhaul), name: 'Liaison grange' });
    let ack = await world.gladys.fake.widgetGet('network', { settings: {}, language: 'fr' });
    assert.equal(ack.success, true);
    const content = ack.data.content ?? ack.data;
    validateWidgetContent(content);
    assert.deepEqual(
      content.components.slice(0, 3).map((c) => [c.label, c.value]),
      [
        ['En ligne', 4],
        ['Hors ligne', 1],
        ['Coupures', 1],
      ],
    );
    assert.deepEqual(content.components[3].items[0], {
      label: 'Liaison grange',
      value: 'Barn',
      color: 'danger',
      icon: 'alert-triangle',
    });
    ack = await world.gladys.fake.widgetGet('network', {
      settings: { show_offline_list: false },
      language: 'de',
    });
    const hidden = ack.data.content ?? ack.data;
    validateWidgetContent(hidden);
    assert.equal(hidden.components.length, 3);
    assert.equal(hidden.components[0].label, 'Online');

    world.uisp.state.token = 'revoked';
    await world.app.readNow();
    ack = await world.gladys.fake.widgetGet('network', { settings: {}, language: 'es' });
    const failed = ack.data.content ?? ack.data;
    validateWidgetContent(failed);
    assert.match(failed.components[0].text, /UISP inaccesible/);
  } finally {
    await world.close();
  }
});

test('quiet logs: a normal cycle writes nothing in info, a failure once, never the token', async () => {
  const clock = createClock();
  const state = createUispState();
  const world = await createWorld({ now: clock.now, state });
  try {
    await world.addDevices();
    const infoBefore = world.logger.at('info').length;
    for (let i = 0; i < 3; i += 1) {
      clock.advance(60000);
      await world.app.readNow();
    }
    assert.equal(world.logger.at('info').length, infoBefore, 'a normal cycle is silent');
    state.htmlStatus = 503;
    for (let i = 0; i < 3; i += 1) {
      clock.advance(60000);
      await world.app.readNow();
    }
    assert.equal(world.logger.at('warn').length, 1, 'one warning for a repeated failure');
    state.htmlStatus = null;
    clock.advance(60000);
    await world.app.readNow();
    assert.ok(world.logger.at('info').some((l) => l.text === 'UISP reachable again'));
    assert.ok(!world.logger.lines.some((l) => l.text.includes(API_TOKEN)));
  } finally {
    await world.close();
  }
});

test('an optional feature once published stays: no structure change when UISP misses it', async () => {
  const world = await createWorld();
  try {
    const router = () => world.gladys.fake.discoveredDevices.find((d) => d.external_id === ROUTER);
    const before = router().features.map((f) => f.external_id);
    const raw = world.uisp.state.devices[0];
    raw.overview.temperature = null;
    raw.identification.wanInterfaceId = null;
    await world.gladys.fake.scanRequest();
    assert.deepEqual(
      router().features.map((f) => f.external_id),
      before,
    );
  } finally {
    await world.close();
  }
});
