// fb-gary: the Hard hats upgrade says what it does, and the number it shows is the number the game uses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP_BY_ID, SIM, perks } from '../web/js/sim.js';

test('the Hard hats text states both numbers, and they are the real knockdown times', () => {
  const t = SHOP_BY_ID.hardhat.tiers;
  assert.match(t[0].desc, new RegExp(`${SIM.KNOCK_SECS} seconds`));
  assert.equal(t[1].desc, `Hard hats: back up in ${SIM.HARDHAT_SECS} s, not ${SIM.KNOCK_SECS}. Goes CLONK.`);
  assert.equal(perks({ hardhat: 1 }).knockSecs, SIM.HARDHAT_SECS);
  assert.equal(perks({}).knockSecs, SIM.KNOCK_SECS);
  assert.ok(SIM.HARDHAT_SECS < SIM.KNOCK_SECS);
});
