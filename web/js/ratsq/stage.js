// Range Rat²: the miniature's stage. Its own THREE.Scene and camera, drawn by the game's renderer INSTEAD of the range
// while you are looking in (views/ratsq.js), so the range costs nothing then and this costs nothing the rest of the time.
// This file is fetched (dynamic import) the first time a Rat comes near the hole, and built once.
//
//   world.js   the set: one merged vertex-coloured mesh, one glow mesh, one sign mesh, a few instanced decorations
//   props.js   what moves that is not a mouse: the cart, MOW-E, Gary's ride, the big ball, pools of peas / cheese / stars
//   mice.js    the cast: every mouse is a row of instances in a handful of shared InstancedMeshes
//   show.js    who does what: the day jobs and the scripted bits (layout.js BITS)
//
// Lighting is one hemisphere and one sun, no shadow maps: contact shadows are a pool of soft blobs (below), warm pools
// of light are painted into the set. No post-processing. Nothing here allocates per frame.
import * as THREE from 'three';
import { CAM, newCam, stepCam, camPose, zoomStep, lookKey } from './layout.js';
import { createPool } from './pool.js';
import { buildWorld } from './world.js';
import { buildProps } from './props.js';
import { createMice } from './mice.js';
import { createShow } from './show.js';

const DARK = 0x1c130c;

function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(20,10,4,0.62)'); r.addColorStop(0.55, 'rgba(20,10,4,0.3)'); r.addColorStop(1, 'rgba(20,10,4,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createStage({ low = false, sfx = null, rng = Math.random } = {}) {
  const scene = new THREE.Scene(); scene.name = 'ratsq';
  scene.background = new THREE.Color(DARK); scene.fog = new THREE.Fog(DARK, 240, 560);
  const camera = new THREE.PerspectiveCamera(CAM.FOV, 16 / 9, CAM.NEAR, CAM.FAR);
  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x6a4a30, 1.15));
  const sun = new THREE.DirectionalLight(0xffe6bd, 1.75); sun.position.set(-70, 150, 95); scene.add(sun);

  const world = buildWorld({ low }); scene.add(world.group);
  const props = buildProps({ low }); scene.add(props.group);
  const mice = createMice({ low }); scene.add(mice.group);
  const show = createShow({ mice, props, world, sfx, rng });

  // Contact shadows: one soft blob under every mouse and mover, a single instanced draw.
  const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
  const blobs = createPool(blobGeo, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), mice.m.length + props.movers.length);
  blobs.mesh.renderOrder = 1; scene.add(blobs.mesh);

  const cam = newCam(), pose = new Float32Array(6), camInfo = { fx: 0, fz: 0, dist: 0, zoom: 0, x: 0, y: 0, z: 0 };
  let key = '', calm = false;

  function place() {
    camPose(cam, pose);
    camera.position.set(pose[0], pose[1], pose[2]); camera.lookAt(pose[3], pose[4], pose[5]);
    camInfo.fx = cam.fx; camInfo.fz = cam.fz; camInfo.dist = cam.dist; camInfo.zoom = cam.zoom; camInfo.x = pose[0]; camInfo.y = pose[1]; camInfo.z = pose[2];
  }
  function shade() {
    const n = mice.m.length;
    for (let i = 0; i < n; i++) { const m = mice.m[i]; if (m.on) { const s = 5.2 * (m.scale ?? 1) * Math.max(0.55, 1 - (m.y ?? 0) * 0.06); blobs.put(i, m.x, 0.06, m.z, s); } else blobs.hide(i); }
    for (let j = 0; j < props.movers.length; j++) { const o = props.movers[j]; if (o.visible) blobs.putS(n + j, o.position.x, 0.05, o.position.z, o.userData.shadow?.[0] ?? 8, 1, o.userData.shadow?.[1] ?? 8, o.rotation.y); else blobs.hide(n + j); }
    blobs.flush();
  }

  return {
    scene, camera, show, world, props, mice, cam,
    // Every visit: repaint what the crew changed upstairs, reset the camera, deal a fresh run of bits.
    enter(look, aspect = 16 / 9) {
      calm = !!look.calm;
      const k = lookKey(look);
      if (k !== key) { key = k; world.update(look); }
      Object.assign(cam, newCam()); if (calm) cam.glide = 1;
      camera.aspect = aspect; camera.updateProjectionMatrix();
      show.reset(look);
      place(); shade();
    },
    tick(dt, t, input, aspect) {
      if (aspect && Math.abs(aspect - camera.aspect) > 0.001) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      stepCam(cam, input, dt, calm); place();
      show.tick(dt, t, camInfo);
      mice.flush(dt, t);
      props.flush(dt, t);
      world.tick?.(dt, t);
      shade();
    },
    zoom() { return zoomStep(cam); },
    exit() { show.pause?.(); },
  };
}
