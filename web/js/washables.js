// The washables registry (fb2-washer). Pure, no DOM, no three. This is the hook for "things the backpack washer can clean".
//
// A washable is anything with a place, a reach and a progress value that spray takes away. Register one and the washer's
// server path (crew.mjs wash(), target `w:<id>`) finds it, checks the reach, scales the spray by the crew's nozzle perks
// and calls your `clean`. Later lanes (the boots, the per-level washables) register theirs here and write no spray code.
//
//   const reg = createWashables();
//   reg.register('boots:3', {
//     at: () => ({ x, z }),            // where it is now (a function, so a moving target works)
//     r: 0.6,                         // extra reach, m: how big a target it is
//     get: () => dirt,                // current dirt, 0..1 (1 = filthy). 0 = clean
//     clean: (amount, by) => { ... }, // take `amount` (0..1) off. Return the new dirt.
//     on: ev => {},                   // optional: called with { id, by, before, after, done } on every clean
//     ok: () => true,                 // optional: can it be washed right now?
//   });
//   reg.wash('boots:3', 0.2, { x, z }, { reach: 7, by: 'rat1' })  -> { ok, done, before, after } or null (out of reach / unknown)
//
// `progress(id)` is 1 - dirt: the clean fraction (what a meter above the target shows).
export function createWashables() {
  const items = new Map();
  const reg = {
    register(id, w) { items.set(id, w); return () => items.delete(id); },
    unregister(id) { items.delete(id); },
    has: id => items.has(id),
    ids: () => [...items.keys()],
    dirt: id => { const w = items.get(id); return w ? Math.max(0, Math.min(1, w.get())) : null; },
    progress: id => { const d = reg.dirt(id); return d == null ? null : 1 - d; },
    // Spray `amount` (already scaled by the nozzle) at washable `id` from `from` ({x,z}). Null when it can't be reached.
    wash(id, amount, from, { reach = 7, by = null } = {}) {
      const w = items.get(id);
      if (!w || !(amount > 0) || (w.ok && !w.ok())) return null;
      const at = w.at();
      if (!at || Math.hypot(at.x - from.x, at.z - from.z) > reach + (w.r ?? 0)) return null;
      const before = reg.dirt(id);
      if (before <= 0) return { ok: true, done: false, before, after: 0 };
      const after = Math.max(0, Math.min(1, w.clean(amount, by) ?? before - amount));
      const done = before > 1e-6 && after <= 1e-6;
      w.on?.({ id, by, before, after, done });
      return { ok: true, done, before, after };
    },
  };
  return reg;
}
