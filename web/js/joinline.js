// Loop 11 (playtest round 10 C #5): a Rat who joins mid-shift during a live event is told the event, not "Pick up
// balls" (the event's ALERT isn't replayed on a rejoin). One toast, at most 8 words. Pure (test/loop11.test.mjs).
import { bossLive } from './mowe.js';
export function liveEventLine(c) {
  if (bossLive(c?.mower)) return "MOW-E's loose!";
  const m = c?.mods ?? {};
  if (m.tourney?.flight?.pips) return "Tournament's on!";
  if (m.happyhour?.on) return "Happy Hour's on!";
  if (m.goldrush?.pips) return 'Gold Rush on!';
  if (c?.gary?.phase === 'warn' || c?.gary?.phase === 'drive') return "Gary's coming. Huddle!";
  return 'Pick up balls.';
}
export const joinLine = (c, left) => `Joined day ${c.day}, ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left. ${liveEventLine(c)}`;
