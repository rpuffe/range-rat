// Gary's review, in cash. Pure: no THREE, no DOM. His verdict already hands out commendations and the Seal; this adds money
// the crew can see on the spot, graded by how many of his stops failed. A clean walkthrough pays well, a scrape pays
// nothing, and a bad one is a fine. The fine is small and never takes the crew below $0 (crew.payCash holds that line).
// Sized like a goal's reward (goals.js rewardFor), so it matters the same at every venue.
// The server module is server/venues/garypay.mjs; the view (views/garypay.js) says it in a toast and on the report.
import { rewardFor } from './goals.js';
import { SEAL_LINE } from './garyvisit.js';

// By the number of failed stops (the stand included): a share of rewardFor, and the grade's name.
export const GRADES = Object.freeze([
  { share: 1.5, name: 'Spotless review' },
  { share: 0.75, name: 'Good review' },
  { share: 0, name: 'Gary shrugged' },
  { share: -0.25, name: 'Poor review' },
  { share: -0.5, name: 'Terrible review' },
]);
export const gradeOf = fails => GRADES[Math.max(0, Math.min(GRADES.length - 1, Math.floor(Number(fails) || 0)))];
// The cash for a verdict, in whole dollars (negative is a fine, before the $0 floor).
export const reviewCash = (fails, bv, venue = 0, crew = 4) => Math.round(rewardFor(bv, venue, crew) * gradeOf(fails).share) || 0;

// Gary can come back the very next day while a goal of his is open, so his cash is paid at most once in GAP days:
// a crew cannot leave that goal open and collect daily, and a day played again after a restart is not paid twice.
export const GAP = 2;
export const paysToday = (day, lastPaid) => !(lastPaid > 0) || day - lastPaid >= GAP;
// A fine never takes more than the shift has earned so far, so the report's shift income cannot go below zero.
export const cappedFine = (cash, earned) => (cash < 0 ? Math.min(0, Math.max(cash, -Math.max(0, earned))) || 0 : cash);
const SOON = 'Gary was just here. No cash this time.';

// Whole dollars read as "$12"; a fine cut short by the $0 floor or the shift's income can carry cents, and says so.
const dollars = n => { const v = Math.abs(Math.round(n * 100) / 100); return '$' + v.toLocaleString('en-US', Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
// "Spotless review! Gary pays +$120" / "Terrible review. Gary fines you $40" / "Gary shrugged. No bonus, no fine."
// The one alert when he is done: his verdict, and the cash on the same line once it is paid (cash 0: nothing to add).
export function verdictLine({ seal, gained = 0, fails = 0 } = {}, cash = 0) {
  const line = seal ? (cash ? 'Gary approves! ×1.25 till the bell.' : SEAL_LINE) : !gained && !fails ? 'Gary approves. No commendation.' : gained ? `Gary approves. +${gained} commendation${gained > 1 ? 's' : ''}.` : `Gary found ${fails} problem${fails === 1 ? '' : 's'}. No commendation.`;
  return cash > 0 ? `${line} +${dollars(cash)}` : cash < 0 ? `${line} Fined ${dollars(cash)}` : line;
}
export function reviewLine(fails, cash, soon = false) {
  if (soon) return SOON;
  const g = gradeOf(fails);
  if (cash > 0) return `${g.name}! Gary pays +${dollars(cash)}`;
  if (cash < 0) return `${g.name}. Gary fines you ${dollars(cash)}`;
  return g.share < 0 ? `${g.name}. Nothing left to fine.` : `${g.name}. No bonus, no fine.`;
}
