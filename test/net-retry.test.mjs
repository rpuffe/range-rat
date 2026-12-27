// The browser's side of the wire (web/js/net.js): what happens to a press when the reply is an error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../web/js/net.js';

async function press(statuses) {
  const keep = { EventSource: globalThis.EventSource, fetch: globalThis.fetch }, sent = [];
  globalThis.EventSource = class { close() {} };
  globalThis.fetch = async (url, o) => {
    sent.push(JSON.parse(o.body).a); const status = statuses.shift() ?? 200;
    return { ok: status === 200, status, json: async () => ({}) };
  };
  const link = connect({ code: 'ABCD', p: 1, k: 'x' }, () => {});
  try { link.act({ t: 'start' }); await new Promise(r => setTimeout(r, 600)); } finally { link.close(); Object.assign(globalThis, keep); }
  return sent;
}

test('a press the game never got (the host answers while it restarts) is sent again, once it gets through only once', async () => {
  assert.deepEqual(await press([503, 502]), [[{ t: 'start' }], [{ t: 'start' }], [{ t: 'start' }]]);
});

test('a press the game choked on is not repeated for ever', async () => {
  assert.deepEqual(await press([500]), [[{ t: 'start' }]]);
});
