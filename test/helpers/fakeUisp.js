// -----------------------------------------------------------------------------
// A fake UISP server on 127.0.0.1, serving the NMS API v2.1 the integration
// uses:
//   - test/fixtures/uisp/*-real*.json: answers of a real UISP 3.1.73 (Docker
//     image nico640/docker-unms), anonymized;
//   - devices.json, sites.json, outages.json: built after the Joi schemas of
//     that same UISP (DeviceStatusOverview, Outage), since a UISP without
//     hardware lists no device.
//
// The state is mutable (a device goes offline, an outage starts) and every
// request is recorded, so the tests drive scenarios end to end without
// network nor hardware.
// -----------------------------------------------------------------------------

import http from 'node:http';
import { readFileSync } from 'node:fs';

export const fixture = (name) =>
  JSON.parse(readFileSync(new URL(`../fixtures/uisp/${name}`, import.meta.url), 'utf8'));

export const API_TOKEN = 'test-api-token-0123456789';

export function createUispState() {
  return {
    sites: fixture('sites.json'),
    devices: fixture('devices.json'),
    outages: fixture('outages.json'),
    version: fixture('version-real.json'),
    token: API_TOKEN,
    /** A read-only token: POST answers 403. */
    readOnly: false,
    /** Every request answers this HTTP status with a web page (a wrong address). */
    htmlStatus: null,
    restarted: [],
    /** @param {string} id @param {string} status */
    setStatus(id, status) {
      const device = this.devices.find((d) => d.identification.id === id);
      device.overview.status = status;
      device.identification.status = status;
    },
  };
}

/**
 * @param {{ state?: ReturnType<typeof createUispState> }} [options]
 */
export async function startFakeUisp({ state = createUispState() } = {}) {
  const requests = [];
  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    requests.push({ method: req.method, path: url.pathname, query: url.search });
    req.resume();
    req.on('end', () => {
      if (state.htmlStatus) {
        res.writeHead(state.htmlStatus, { 'Content-Type': 'text/html' });
        res.end('<html><body>Not UISP</body></html>');
        return;
      }
      const path = url.pathname.replace('/nms/api/v2.1', '');
      if (!url.pathname.startsWith('/nms/api/v2.1/')) {
        send(res, 404, { statusCode: 404, error: 'Not Found', message: 'Not Found' });
        return;
      }
      if (path === '/nms/version' && req.method === 'GET') {
        send(res, 200, state.version);
        return;
      }
      if (req.headers['x-auth-token'] !== state.token) {
        send(res, 401, fixture('error-401-real.json'));
        return;
      }
      if (req.method === 'GET' && path === '/sites') {
        send(res, 200, state.sites);
      } else if (req.method === 'GET' && path === '/devices') {
        const withInterfaces = url.searchParams.get('withInterfaces') === 'true';
        send(
          res,
          200,
          state.devices.map((d) => {
            if (withInterfaces) return d;
            const { interfaces, ...rest } = d;
            void interfaces;
            return rest;
          }),
        );
      } else if (req.method === 'GET' && path === '/outages') {
        if (!url.searchParams.get('count') || !url.searchParams.get('page')) {
          send(res, 400, { statusCode: 400, error: 'Bad Request', message: '"count" is required' });
          return;
        }
        const inProgress = url.searchParams.get('inProgress');
        const items = state.outages.items.filter(
          (o) => inProgress === null || String(o.inProgress) === inProgress,
        );
        send(res, 200, { ...state.outages, items });
      } else if (req.method === 'POST' && /^\/devices\/[^/]+\/restart$/.test(path)) {
        if (state.readOnly) {
          send(res, 403, { statusCode: 403, error: 'Forbidden', message: 'Insufficient scope' });
          return;
        }
        const id = decodeURIComponent(path.split('/')[2]);
        if (!state.devices.some((d) => d.identification.id === id)) {
          send(res, 404, { statusCode: 404, error: 'Not Found', message: 'Device not found' });
          return;
        }
        state.restarted.push(id);
        if (state.emptyCommandAnswer) {
          res.writeHead(204);
          res.end();
          return;
        }
        send(res, 200, { result: true, message: 'Device restarted' });
      } else {
        send(res, 404, { statusCode: 404, error: 'Not Found', message: 'Not Found' });
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    state,
    requests,
    /** The requests matching a method and a path pattern. */
    calls(method, pattern) {
      return requests.filter((r) => r.method === method && pattern.test(r.path));
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
