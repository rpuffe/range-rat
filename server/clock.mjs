// fb4-bugfix: the sim's fixed-step clock. The server ticks every crew a fixed 50 ms, but a setInterval(50) only fires
// that often if the OS timer allows it: on Windows it fires every 62-80 ms (0.62-0.82 of real time, measured), and on any
// OS a slow tick pushes the next one back. Counting callbacks made a 150 s shift last up to 240 s. Counting wall time
// instead: each callback runs the ticks its elapsed time is owed, carrying the remainder, at most MAX_CATCHUP at once
// (after a long stall the backlog is dropped rather than fast-forwarded).
export const MAX_CATCHUP = 4;

export function ticksDue(owedMs, elapsedMs, tickMs, max = MAX_CATCHUP) {
  const t = owedMs + Math.max(0, elapsedMs);
  const n = Math.min(max, Math.floor(t / tickMs));
  return { n, owedMs: n === max ? 0 : t - n * tickMs };
}
