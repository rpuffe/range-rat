// The hop (fb2 input lane): A / Space. Cosmetic height only: the camera, your gear and what the crew sees lift by `y`;
// walking, reach and every rule still work on the ground plane. Pure and allocation-free (test/jump.test.mjs).
//   peak = V^2 / 2G = 0.78 m, airtime = 2V / G = 0.67 s.
// No jump while swimming (A floats you up there: inputHooks.floatUp), driving, knocked down, in a menu, a ride or the
// Deck Cam: main.js passes `can`. Pressing a little before landing still jumps (BUFFER), and a short grace after
// walking off an edge is not needed (the field is flat).
export const JUMP = { V: 5.0, G: 16, MAX: 1.0, BUFFER: 0.12 };

export const newJump = () => ({ y: 0, vy: 0, air: false, buf: 0 });

// One step. press: A / Space went down this frame. can: a jump is allowed now. Returns 'launch' | 'land' | null.
export function stepJump(j, dt, press, can) {
  if (press) j.buf = JUMP.BUFFER; else if (j.buf > 0) j.buf -= dt;
  if (!can) { if (j.air || j.y !== 0) { j.air = false; j.y = 0; j.vy = 0; j.buf = 0; return 'land'; } j.buf = 0; return null; }
  let ev = null;
  if (!j.air && j.buf > 0) { j.air = true; j.vy = JUMP.V; j.buf = 0; ev = 'launch'; }
  if (j.air) {
    j.vy -= JUMP.G * dt;
    j.y += j.vy * dt;
    if (j.y <= 0) { j.y = 0; j.vy = 0; j.air = false; ev = 'land'; }
  }
  return ev;
}
