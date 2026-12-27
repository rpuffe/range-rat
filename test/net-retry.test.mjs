// The browser's side of the wire (web/js/net.js): what happens to a press when the reply is an error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../web/js/net.js';

async function press(statuses, presses = [{ t: 'start' }]) {
  const keep = { EventSource: globalThis.EventSource, fetch: globalThis.fetch }, sent = [];
  globalThis.EventSource = class { close() {} };
  globalThis.fetch = async (url, o) => {
    sent.push(JSON.parse(o.body).a); const status = statuses.shift() ?? 200;
    return { ok: status === 200, status, json: async () => ({}) };
  };
  const link = connect({ code: 'ABCD', p: 1, k: 'x' }, () => {});
  try { for (const a of presses) link.act(a); await new Promise(r => setTimeout(r, 600)); } finally { link.close(); Object.assign(globalThis, keep); }
  return sent;
}

test('a press the game never got (the host answers while it restarts) is sent again, once it gets through only once', async () => {
  assert.deepEqual(await press([503, 502]), [[{ t: 'start' }], [{ t: 'start' }], [{ t: 'start' }]]);
});

test('a press the game choked on is not repeated for ever', async () => {
  assert.deepEqual(await press([500]), [[{ t: 'start' }]]);
});

test('impatient taps while the game restarts are one press, and a long queue goes out eight at a time', async () => {
  const buy = { t: 'buy', id: 'shoes' }, others = Array.from({ length: 10 }, (_, i) => ({ t: 'pick', id: i }));
  const got = (await press([503, 503], [buy, buy, buy, buy, ...others])).slice(2);
  assert.ok(got.every(a => a.length <= 8), 'the server reads eight from one post');
  assert.deepEqual(got.flat(), [buy, ...others]);
});

test('presses that switch something on and off all go again, in order: the last one has to win', async () => {
  const hold = on => ({ t: 'clockout', on }), list = [hold(1), hold(0), hold(1), hold(0), { t: 'serve' }, { t: 'serve' }];
  assert.deepEqual((await press([503, 502], list)).slice(2).flat(), list);
});
