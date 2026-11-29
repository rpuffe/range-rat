// Loop 11 (playtest round 10 A M4): an event beam (Happy Hour, the Gold Rush, the Tournament) the camera stands in
// turned the whole view into a flat wash. Each beam shrinks away as the camera comes within BEAM_FADE.FAR of it and is
// gone inside BEAM_FADE.NEAR, the way the name plates fade. Pure (test/loop11.test.mjs).
export const BEAM_FADE = Object.freeze({ NEAR: 1.4, FAR: 3 });
export function beamFade(cam, x, z, f = BEAM_FADE) {
  if (!cam) return 1;
  const d = Math.hypot(cam.x - x, cam.z - z);
  return Math.max(0, Math.min(1, (d - f.NEAR) / (f.FAR - f.NEAR)));
}
