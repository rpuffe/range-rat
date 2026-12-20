// Range Rat²: the mice on the ball run (errand.js says where they are), as seen from the range. Three draw calls while
// a run is on and none between runs: a mouse on all fours, a mouse upright with its paws up, and the balls, each an
// InstancedMesh of ERRAND.MAX. Sized to the game's own (big) golf ball, so a ball comes up to a mouse's chest.
// Rigid instances: the scurry is a hop and a rock, no bones. Range frame, metres.
import * as THREE from 'three';
import { mergeParts } from '../boxmerge.js';
import { SIM } from '../sim.js';
import { PAL } from './layout.js';
import { ERRAND, runnerPose } from './errand.js';

const FUR = PAL.fur[0], PINK = 0xf29bb5, PAW = 0xf1b0a6, DARK = 0x2a1d1b, VEST = 0xf2e24a;
const TINT = [0xffffff, 0xd0b79c, 0xfff0d4];   // grey, brown, cream (multiplies the baked colours)
const SIZE = 2;   // owner feedback ("more obvious"): well over true to the ball, so a run is seen from the tee line
const BALL = { y: 0.262, y0: SIM.BALL_R / SIZE, z0: 0.12 };   // the ball's centre over a mouse's head, and where it lies before the lift

function parts(low) {
  const P = [], w = low ? 6 : 9, h = low ? 4 : 6;
  const ell = (r, sx, sy, sz, color, x, y, z) => P.push({ g: new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz), color, x, y, z });
  const cyl = (r, len, color, x, y, z, rx = 0, rz = 0, n = low ? 5 : 7) => P.push({ g: new THREE.CylinderGeometry(r, r, len, n), color, x, y, z, rx, rz });
  const box = (bw, bh, bd, color, x, y, z) => P.push({ w: bw, h: bh, d: bd, color, x, y, z });
  // The head is the same either way up: skull, muzzle, nose, eyes and two round ears, at (y, z).
  const head = (y, z) => {
    ell(0.042, 1.05, 0.95, 1, FUR, 0, y, z); ell(0.02, 1, 0.85, 1.2, FUR, 0, y - 0.01, z + 0.036); ell(0.008, 1, 1, 1, PINK, 0, y - 0.006, z + 0.06);
    for (const s of [-1, 1]) {
      ell(0.007, 1, 1.2, 1, DARK, s * 0.019, y + 0.008, z + 0.036);
      cyl(0.027, 0.006, FUR, s * 0.036, y + 0.04, z - 0.008, Math.PI / 2, 0, low ? 7 : 10);
      cyl(0.018, 0.003, PINK, s * 0.036, y + 0.04, z - 0.003, Math.PI / 2, 0, low ? 7 : 10);
    }
  };
  return { P, ell, cyl, box, head };
}

// On all fours, nose forward (+z).
function runGeo(low) {
  const { P, ell, cyl, box, head } = parts(low);
  ell(0.05, 1, 0.95, 1.5, FUR, 0, 0.06, 0);
  cyl(0.052, 0.055, VEST, 0, 0.061, -0.005, Math.PI / 2, 0, low ? 7 : 10);
  head(0.088, 0.085);
  cyl(0.005, 0.15, PINK, 0, 0.085, -0.12, -1.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.018, 0.01, 0.03, PAW, sx * 0.03, 0.005, sz * 0.05);
  return mergeParts(P);
}
// Upright, both paws over its head (the ball sits on them).
function carryGeo(low) {
  const { P, ell, cyl, box, head } = parts(low);
  ell(0.05, 1, 1.25, 0.95, FUR, 0, 0.07, 0);
  cyl(0.052, 0.05, VEST, 0, 0.082, 0, 0, 0, low ? 7 : 10);
  head(0.152, 0.008);
  for (const s of [-1, 1]) { cyl(0.008, 0.09, FUR, s * 0.047, 0.165, 0, 0, s * 0.08); box(0.02, 0.012, 0.02, PAW, s * 0.043, 0.208, 0); box(0.022, 0.01, 0.032, PAW, s * 0.025, 0.005, 0.012); }
  cyl(0.005, 0.13, PINK, 0, 0.03, -0.09, -1.25);
  return mergeParts(P);
}

export function buildRunners(low = false) {
  const n = ERRAND.MAX, group = new THREE.Group(); group.name = 'ratsq-runners'; group.visible = false;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const run = new THREE.InstancedMesh(runGeo(low), mat, n), carry = new THREE.InstancedMesh(carryGeo(low), mat, n);
  const ball = new THREE.InstancedMesh(new THREE.SphereGeometry(SIM.BALL_R, low ? 8 : 12, low ? 6 : 8), new THREE.MeshLambertMaterial({ color: 0xf4f1e8 }), n);
  const tint = new THREE.Color();
  for (const m of [run, carry, ball]) { m.frustumCulled = false; m.castShadow = true; group.add(m); }
  for (let i = 0; i < n; i++) { tint.set(TINT[i % TINT.length]); run.setColorAt(i, tint); carry.setColorAt(i, tint); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), P = {};
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);

  return {
    group,
    hide() { group.visible = false; },
    // Put every mouse of run e where errand.js says. calm: Reduce Motion (they glide: no hop, no rock).
    place(e, calm) {
      for (let i = 0; i < n; i++) {
        runnerPose(e, i, P);
        if (!P.on) { run.setMatrixAt(i, NONE); carry.setMatrixAt(i, NONE); ball.setMatrixAt(i, NONE); continue; }
        const up = P.carry > 0.15, ph = P.d * ERRAND.STEP, s = P.s * SIZE;
        const hop = calm || (P.carry > 0 && P.carry < 1) ? 0 : Math.abs(Math.sin(ph)) * (up ? 0.012 : 0.022) * s;
        E.set(calm || up ? 0 : Math.sin(ph * 2) * 0.12, P.yaw, calm || !up || P.carry < 1 ? 0 : Math.sin(ph) * 0.13);
        M.compose(V.set(P.x, P.y + hop, P.z), Q.setFromEuler(E), S.set(s, s, s));
        run.setMatrixAt(i, up ? NONE : M); carry.setMatrixAt(i, up ? M : NONE);
        if (P.carry > 0) {
          // The ball lies in front of its nose, then goes up over its head and stays there.
          const g = Math.min(1, Math.max(0, (P.carry - 0.15) / 0.6)), lift = g * g * (3 - 2 * g), fz = BALL.z0 * (1 - lift) * s;
          M.compose(V.set(P.x + Math.sin(P.yaw) * fz, P.y + hop + (BALL.y0 + (BALL.y - BALL.y0) * lift) * s, P.z + Math.cos(P.yaw) * fz), Q.identity(), S.set(P.s, P.s, P.s));
          ball.setMatrixAt(i, M);
        } else ball.setMatrixAt(i, NONE);
      }
      run.instanceMatrix.needsUpdate = carry.instanceMatrix.needsUpdate = ball.instanceMatrix.needsUpdate = true;
      group.visible = true;
    },
  };
}
