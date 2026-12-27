// Cosmetic effects only. Game actions and the HUD never wait for a flight.
// A single fixed pool serves pickup arcs, pours and cart dumps.
import * as THREE from 'three';
import { SIM } from './sim.js';
import { KIT } from './returnkit.js';

const isLive = f => f.live;
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { const u = clamp(x); return u * u * (3 - 2 * u); };
const hub = new THREE.Vector3(SIM.STAND.x, KIT.hub.funnel.y1, SIM.STAND.z);

export function carryMotion(scene, camera, low, reduced) {
  const cap = low ? 24 : 40;
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 6),
    new THREE.MeshLambertMaterial({ color: 0xfffdf3, emissive: 0x292421 }), cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'carry-flights';
  mesh.count = 0;
  mesh.visible = mesh.frustumCulled = false;
  scene.add(mesh);
  // A short brass glint off the lip when the first ball arrives.
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 28),
    new THREE.MeshBasicMaterial({ color: 0xffdc52, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  rim.name = 'bank-glint';
  rim.position.copy(hub);
  rim.rotation.x = -Math.PI / 2;
  rim.visible = false;
  scene.add(rim);
  let flash = 1;
  const pool = Array.from({ length: cap }, () => ({
    live: false, from: new THREE.Vector3(), to: new THREE.Vector3(),
  }));
  const m = new THREE.Matrix4(), point = new THREE.Vector3(), mouth = new THREE.Vector3();
  const base = new THREE.Vector3(), local = new THREE.Vector3();
  let cursor = 0, level = -1, tool = null, kick = 1, swap = 1, pour = 1, load = 0;
  function next() {
    const f = pool[cursor];
    cursor = (cursor + 1) % cap;
    f.live = true;
    f.age = 0;
    return f;
  }
  function cancelPickups() {
    for (const f of pool) if (f.pick) f.live = false;
  }
  function equip(id, collector) {
    if (tool) {
      tool.root.position.copy(base);
      tool.root.rotation.set(0, 0, 0);
    }
    cancelPickups();
    swap = level === -1 || reduced() ? 1 : 0;
    level = id;
    tool = collector;
    kick = pour = 1;
    if (tool) base.copy(tool.root.position);
  }
  function pickup(ball) {
    if (reduced()) return;
    kick = 0;
    const f = next();
    f.pick = true;
    f.id = ball.id;
    f.from.set(ball.x, Math.max(0.06, ball.y), ball.z);
    f.duration = level === 3 ? 0.15 : 0.23;
  }
  function reject(id) {
    for (const f of pool) if (f.pick && f.id === id) f.live = false;
  }
  function bank(n, target = hub, cart = null) {
    if (reduced() || n <= 0) return;
    if (!cart) {
      cancelPickups();
      pour = kick = 0;
      load = n;
    }
    const count = Math.min(n, low ? 12 : 20);
    for (let i = 0; i < count; i++) {
      const f = next();
      f.pick = false;
      f.source = cart || tool;
      f.cart = !!cart;
      f.flash = i === 0 && target === hub;
      f.age = -(cart ? 0 : 0.095) - i * Math.min(0.042, 0.23 / count);
      f.started = false;
      f.duration = 0.34 + (i % 4) * 0.019;
      f.to.copy(target);
      f.to.x += 0.095 * Math.cos(i * 2.4);
      f.to.z += 0.095 * Math.sin(i * 2.4);
      f.spread = Math.sin(i * 2.4) * 0.115;
    }
  }

  function pose(dt, fp, showing) {
    const quiet = reduced() || !showing;
    if (quiet) {
      swap = kick = pour = flash = 1;
      for (const f of pool) f.live = false;
    }
    swap = Math.min(1, swap + dt / 0.215);
    kick = Math.min(1, kick + dt / 0.22);
    pour = Math.min(1, pour + dt / 0.57);
    const lift = (1 - swap) ** 2 * (1 - 2.1 * swap);
    const tap = Math.sin(kick * Math.PI * 2) * (1 - kick);
    const tilt = ease(pour / 0.31) * (1 - ease((pour - 0.55) / 0.45));
    // main.js supplies the neutral walking pose each frame.
    fp.position.y += -0.27 * lift - 0.046 * tap;
    fp.rotation.z += -0.33 * lift + 0.075 * tap;
    if (tool) {
      tool.root.position.copy(base);
      if (level === 2) {
        // Lift the pail and roll its open rim toward the centre of the view.
        tool.root.rotation.x = 0.39 * (1 - tilt) + 0.1 * tap;
        tool.root.rotation.z = 1.48 * tilt;
        tool.root.position.x -= 0.23 * tilt;
        tool.root.position.y += 0.315 * tilt;
      } else if (level === 1) {
        tool.root.position.y += 0.155 * tilt;
        tool.root.rotation.z = -0.16 * tilt;
      } else if (tool.grip) {
        // The handle pivots independently from the cage and the collision area.
        tool.grip.rotation.x += 0.19 * lift + 0.052 * tap - 0.14 * tilt;
      }
    }
  }
  function tick(dt, pocket) {
    let count = 0, incoming = 0;
    if (pool.some(isLive)) {
      camera.updateWorldMatrix(true, false);
      if (tool) tool.root.localToWorld(mouth.copy(tool.mouth));
    }
    for (const f of pool) {
      if (!f.live) continue;
      f.age += dt;
      if (f.age < 0) continue;
      const u = f.age / f.duration;
      if (u >= 1) {
        if (!f.pick && f.flash) flash = 0;
        f.live = false;
        continue;
      }
      let size = 0.055;
      if (f.pick) {
        incoming++;
        if (tool) f.to.copy(mouth);
        else camera.localToWorld(f.to.set(0.22, -0.44, -0.55));
        point.lerpVectors(f.from, f.to, ease(u));
        point.y += 4 * u * (1 - u) * (level === 3 ? 0.12 : 0.36);
        size *= 1 - ease((u - 0.76) / 0.24);
      } else {
        if (!f.started) {
          if (f.cart) f.source.localToWorld(f.from.set(f.spread * 3, 0.36, -0.06));
          else if (tool && f.source === tool) f.from.copy(mouth);
          else camera.localToWorld(f.from.set(0.24, -0.42, -0.64));
          f.started = true;
        }
        point.lerpVectors(f.from, f.to, u);
        point.y += 4 * u * (1 - u) * (0.36 + f.spread);
        point.x += Math.sin(Math.PI * u) * f.spread;
        size *= 1 - ease((u - 0.92) / 0.08);
      }
      // Don't flash giant balls across the screen if the player turns through a flight.
      const depth = -local.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
      if (depth < 0.23) continue;
      size *= ease((depth - 0.23) / 0.26);
      m.makeScale(size, size, size).setPosition(point);
      mesh.setMatrixAt(count++, m);
    }
    if (tool) {
      const remaining = Math.round(load * (1 - ease((pour - 0.16) / 0.4)));
      tool.setLoad(Math.max(remaining, pocket - incoming));
    }
    rim.visible = flash < 1;
    if (rim.visible) {
      rim.position.y = hub.y + 0.06 + 0.16 * flash;
      rim.scale.setScalar(KIT.hub.funnel.r1 + 0.32 * flash);
      rim.material.opacity = 0.9 * (1 - flash);
      flash = Math.min(1, flash + dt / 0.22);
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (count) mesh.instanceMatrix.needsUpdate = true;
  }
  return { equip, pickup, reject, bank, pose, tick };
}

// Some browsers expose the pad without an actuator. A missed pulse must
// never block input, even on a disconnect in the middle of a sweep.
export function carryPulse() {
  let until = 0;
  return (pad, now, bank = false) => {
    if (!pad || (!bank && now < until)) return;
    until = now + (bank ? 210 : 115);
    try {
      const vibration = pad.vibrationActuator;
      vibration?.playEffect?.('dual-rumble', {
        duration: bank ? 105 : 35, startDelay: 0,
        weakMagnitude: bank ? 0.45 : 0.22, strongMagnitude: bank ? 0.25 : 0,
      })?.catch(() => {});
    } catch { /* Haptics are optional. */ }
  };
}
