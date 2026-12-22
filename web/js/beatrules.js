// Wave 4 (report lane): the end of the day as a short run of full-focus beats, then the report for the sign / Ready
// step. The owner: "we should point those things out at the end of day screen, and call out everyone. the end of day
// thing is a little cluttered, so maybe we show each thing individually".
// Pure: no DOM, no THREE (test/report4.test.mjs). server/crew.mjs builds report.callouts at the bell (callouts below);
// daybeats.js plays beatPlan on each client.
import { BADGE_BY_ID } from './badgerules.js';
import { shortMoney } from './bvtext.js';

import { singular } from './awards.js';

const num = v => (Number.isFinite(+v) ? +v : 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// The ledger award's number (crew.mjs ledger(): [title, shift key]) in words: "212 balls banked".
const AWARD_WORDS = { banked: 'balls banked', knockdowns: 'times flat', dived: 'dives', cooked: 'portions cooked', scrubbed: 'balls scrubbed',
  hosed: 'sprays and cleans', pings: 'cart pings', mowed: 'times mown down', lastOrders: 'last orders filled', targets: 'TARGETs landed' };
export const awardLine = (key, n) => (AWARD_WORDS[key] && num(n) > 0 ? singular(`${num(n).toLocaleString('en-US')} ${AWARD_WORDS[key]}`) : '');

// rats: [{ id, name, color, spent, bought, runSpent, runBought, award, awardLine, badges: [{ id, n }], banked }]
// (spent / bought: today, the shop's day; badges: the leader badges held at the bell, in BADGES order).
// Every Rat gets exactly one callout: [{ id, name, color, title, value, line }], the spender first, then the most
// upgrades, then the rest by balls banked. Solo: one personal line ("YOU BOUGHT 3 UPGRADES"), never "beat yourself".
export function callouts(rats = []) {
  const list = rats.filter(r => r && r.id != null);
  if (!list.length) return [];
  const runLine = r => (num(r.runBought) > num(r.bought) ? `${plural(num(r.runBought), 'upgrade')} this run` : '');
  const fromBadge = r => {
    const b = (r.badges ?? []).find(x => BADGE_BY_ID[x.id] && x.id !== 'spent');
    return b ? { title: BADGE_BY_ID[b.id].name.toUpperCase(), value: BADGE_BY_ID[b.id].line(num(b.n)), line: '' } : null;
  };
  const fromAward = r => (r.award && r.award !== 'Present' ? { title: r.award.toUpperCase(), value: r.awardLine ?? '', line: '' } : null);
  const base = r => ({ id: r.id, name: r.name, color: r.color ?? '#fff8ec' });

  if (list.length === 1) {
    const r = list[0], n = num(r.bought);
    const c = n > 0 ? { title: `YOU BOUGHT ${plural(n, 'upgrade').toUpperCase()}`, value: `${shortMoney(num(r.spent))} today`, line: runLine(r) }
      : fromBadge(r) ?? fromAward(r) ?? { title: 'YOU SHOWED UP', value: 'Corporate noticed', line: '' };
    return [{ ...base(r), ...c }];
  }

  const out = new Map();
  const best = (key, ok) => list.filter(r => !out.has(r.id) && ok(r))
    .sort((a, b) => num(b[key]) - num(a[key]) || num(b.spent) - num(a.spent) || String(a.name).localeCompare(String(b.name)))[0];
  const spender = best('spent', r => num(r.spent) > 0);
  if (spender) out.set(spender.id, { title: 'BIG SPENDER', value: shortMoney(num(spender.spent)), line: `on ${plural(num(spender.bought), 'upgrade')}` });
  const most = best('bought', r => num(r.bought) > 0);
  if (most) out.set(most.id, { title: 'MOST UPGRADES', value: plural(num(most.bought), 'upgrade'), line: `${shortMoney(num(most.spent))} today` });
  const rest = list.filter(r => !out.has(r.id)).sort((a, b) => num(b.banked) - num(a.banked));
  for (const r of rest) out.set(r.id, fromBadge(r) ?? fromAward(r) ?? { title: 'SHOWED UP', value: 'Corporate noticed', line: '' });
  const order = [spender, most, ...rest].filter(Boolean);
  return order.map(r => ({ ...base(r), ...out.get(r.id) }));
}

// The beats, in order: the day's result, the goal card (when there is one), one beat per Rat. Each auto-advances. The
// whole run fits inside BUDGET s, under the report's own 20 s Ready countdown (crew.mjs READY_SECS), so the beats never
// hold the crew longer than the report did. -> [{ kind: 'result' | 'goals' | 'rat', i?, secs }]
export const BEATS = Object.freeze({ RESULT: 3.2, GOALS: 3.2, RAT: 2.6, RAT_MIN: 1.6, BUDGET: 16 });
export function beatPlan({ goals = false, rats = 0 } = {}) {
  const plan = [{ kind: 'result', secs: BEATS.RESULT }];
  if (goals) plan.push({ kind: 'goals', secs: BEATS.GOALS });
  const left = BEATS.BUDGET - plan.reduce((s, b) => s + b.secs, 0);
  const n = Math.max(0, Math.floor(num(rats)));
  const each = n ? Math.max(BEATS.RAT_MIN, Math.min(BEATS.RAT, left / n)) : 0;
  for (let i = 0; i < n; i++) plan.push({ kind: 'rat', i, secs: Math.round(each * 100) / 100 });
  return plan;
}
export const planSecs = plan => plan.reduce((s, b) => s + b.secs, 0);

// The beat a client should show `t` s after the beats began (or -1 when they are over).
export function beatAt(plan, t) {
  let acc = 0;
  for (let i = 0; i < plan.length; i++) { acc += plan[i].secs; if (t < acc) return i; }
  return -1;
}
// Ⓐ / Space: the start time that puts the next beat up now (t0: when the beats began, now: the clock).
export function skipTo(plan, t0, now) {
  const i = beatAt(plan, now - t0);
  if (i < 0) return t0;
  let acc = 0;
  for (let k = 0; k <= i; k++) acc += plan[k].secs;
  return now - acc;
}
