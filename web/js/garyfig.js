// Classic driver fallback and the Pocket Muni regional manager.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';
import { crewChassis, ride } from './municart.js';

import { buildPerson, animatePerson } from './people.js';
import { rigReady } from './rigmodel.js';

export const SEAT = { x: 0, y: 0.14, z: 0.24, scale: 0.92 };   // cart-local: where his feet rest, how far back the seat is, and his size (he sits under the roof)

// Call every frame while he's on site (cheap until it has swapped). Returns true once the rigged Gary is in the cart.
export function dressGaryFigure(v) {
  if (v.fig) return true;
  if (v.figTried || !rigReady('gary')) return false;
  v.figTried = true;
  const p = buildPerson({ seed: 'gary-regional', shirt: 0x2b3a67, pants: 0x474a52, skin: 0xe0ac86, hat: 'bucket', hatColor: 0x1d4d2f, rig: 'gary' });
  if (!p.puppet) return false;                  // the model didn't take: keep the old driver
  for (const c of v.driver.children) c.visible = false;
  p.root.position.set(SEAT.x, SEAT.y, SEAT.z); p.root.scale.setScalar(SEAT.scale);
  v.g.add(p.root); v.fig = p;
  animatePerson(p, 0, { mode: 'sit' });
  return true;
}

// salute, notes: 0..1 (main.js's arm-up timers). The hat lifts with the salute, as the old one did.
export function tickGaryFigure(v, dt, salute = 0, notes = 0) {
  if (!v.fig) return;
  animatePerson(v.fig, dt, { mode: 'sit', salute, notes });
  v.fig.hatLift?.(salute);
}

// Regional's open-top inspection car. Keep each rigid accessory in one draw.
const green = 0x07543f, mint = 0x18845b, gold = 0xffbb25, cream = 0xffedbd;
const navy = 0x20305c, red = 0xe33924, ink = 0x302025, half = Math.PI/2;
const mat = new THREE.MeshLambertMaterial({vertexColors:true});
const box = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,w,h,d,rz});
const disk = (color,x,y,z,r,h,rx=0) => ({color,x,y,z,g:new THREE.CylinderGeometry(r,r,h,16),rx});
const ball = (color,x,y,z,r) => ({color,x,y,z,g:new THREE.SphereGeometry(r,10,6)});
function attach(parent,parts) {
  const m = new THREE.Mesh(mergeParts(parts),mat);
  parent.add(m);
  return m;
}

export function manager() {
  const fig = buildPerson({ seed:'gary-regional', regional:true, pocket:true, shirt:navy,
    pants:0xd2ae77, skin:0xf2ba88, hat:false });
  const {head,torso} = fig.parts;
  const glasses = [box(ink,0,0.119,0.121,0.042,0.006,0.006)];
  const lapels = [box(cream,0,0.394,0.188,0.113,0.18,0.036),
    box(gold,0.118,0.322,0.172,0.093,0.048,0.027),box(ink,0.118,0.322,0.19,0.058,0.012,0.01)];
  for (const s of [-1,1]) {
    glasses.push({color:ink,x:s*0.045,y:0.117,z:0.111,ry:s*0.33,g:new THREE.TorusGeometry(0.031,0.0045,5,18)},
      {color:gold,x:s*0.098,y:0.121,z:0.048,ry:-s*0.4,w:0.006,h:0.007,d:0.108},
      {color:0x4e342c,x:s*0.016,y:0.092,z:0.118,rz:-s*0.16,g:new THREE.SphereGeometry(0.018,9,5).scale(1,0.36,0.44)});
    lapels.push(box(0x405993,s*0.092,0.383,0.181,0.068,0.218,0.034,-s*0.48),
      ball(gold,s*0.104,0.195,0.192,0.019));
  }
  attach(head,glasses);
  attach(torso,lapels);
  return fig;
}

export function regionalRoadster() {
  const v = crewChassis(true);
  v.g.name = 'gary-roadster';
  const parts = [
    // Quilted luggage rack, trophy and a little stack of case files.
    {color:green,y:0.88,z:0.94,g:softBox(1.29,0.31,0.55,0.064,0.04)},
    box(gold,0,0.91,1.222,1.18,0.036,0.018),
    box(ink,0,0.91,1.244,0.31,0.15,0.035),
    box(gold,0,0.91,1.267,0.18,0.045,0.02),
    disk(gold,0,1.042,-0.99,0.076,0.08),ball(cream,0,1.119,-0.99,0.075),
    disk(gold,0.61,1.64,0.94,0.018,1.59),ball(gold,0.61,2.44,0.94,0.045)
  ];
  for (let i=0;i<3;i++) parts.push(box([red,navy,mint][i],-0.24,1.078+i*0.086,0.94,0.61,0.08,0.44),
    box(cream,-0.24,1.078+i*0.086,1.164,0.55,0.046,0.01));
  for (const s of [-1,1]) parts.push(box(green,s*0.704,0.571,0,0.026,0.15,1.18),
    box(gold,s*0.724,0.573,0,0.026,0.036,1.18),
    {color:gold,x:s*0.738,y:0.577,g:new THREE.CylinderGeometry(0.127,0.127,0.03,14),rz:half});
  attach(v.model,parts);
  v.flag = attach(v.model,[box(green,0.32,0,0,0.64,0.35,0.026),
    box(gold,0.602,0,0,0.052,0.35,0.035),disk(cream,0.293,0,0,0.128,0.037,half),
    disk(gold,0.293,0,0,0.073,0.046,half)]);
  v.flag.position.set(0.61,2.22,0.94);
  const p = v.fig = manager();
  p.root.position.set(0,0.515,0.17);
  p.root.scale.setScalar(1.055/p.height);
  v.model.add(p.root);
  const {head,torso} = p.parts;
  v.hat = attach(head,[
    disk(green,0,0.173,0,0.169,0.013),disk(gold,0,0.18,0,0.167,0.005),
    {color:mint,y:0.22,g:new THREE.CylinderGeometry(0.105,0.136,0.089,18)},
    disk(green,0,0.197,0,0.135,0.025),disk(gold,0,0.21,0.132,0.027,0.013,half),
    disk(cream,0,0.21,0.142,0.016,0.01,half)]);
  v.tie = attach(torso,[box(red,0,-0.135,0,0.074,0.25,0.021),
    box(red,0,-0.252,0,0.053,0.053,0.021,0.78),box(gold,0,-0.156,0.014,0.081,0.018,0.01),
    box(red,0,0,0,0.067,0.067,0.045,0.78)]);
  v.tie.position.set(0,0.45,0.226);
  v.pad = attach(torso,[box(0x733d28,0,0,0,0.4,0.5,0.036),box(cream,0,0,-0.023,0.36,0.448,0.015),
    box(gold,0,0.227,0,0.174,0.08,0.068),box(navy,0,0,0.021,0.34,0.39,0.014),
    ...[0,1,2].map(i=>box(gold,-0.09+i*0.09,-0.066+i*0.034,0.034,0.057,0.102+i*0.068,0.018))]);
  v.pencil = attach(torso,[disk(gold,0,0.114,0,0.024,0.45),disk(red,0,0.356,0,0.026,0.048),
    {color:ink,y:-0.136,g:new THREE.ConeGeometry(0.024,0.06,7),rx:Math.PI}]);
  // Animated punctuation, visible only at the peak of a gesture.
  v.burst = attach(head,[-1,0,1].map(i=>box(gold,-0.19-i*0.021,0.24-i*0.038,0,0.017,0.065,0.018,0.85+i*0.48)));
  v.act = {mode:'sit',regional:true};
  v.clock = 0; v.inspect = 0;
  return v;
}

export function perform(v,dt,salute,notes,calm) {
  const t = v.clock += dt, a = v.act;
  const yaw = v.g.rotation.y, {x,z} = v.g.position;
  const d = -((x-(v.lastX ?? x))*Math.sin(yaw)+(z-(v.lastZ ?? z))*Math.cos(yaw));
  v.lastX = x; v.lastZ = z;
  ride(v,Math.abs(d)>4 ? 0 : d,dt,false,calm);
  v.inspect = THREE.MathUtils.clamp(v.inspect + (v.to.inspecting ? 1 : -1)*dt*4,0,1);
  // A fast snap into a held salute. For the audit, glance up between strokes.
  const k = a.salute = 1-(1-salute)**4;
  const n = a.notes = (1-k)*Math.max(v.inspect,notes);
  const talk = !!v.to.chat;
  const bob = calm ? 0 : Math.sin(t*10);
  a.stroke = calm ? 0 : Math.sin(t*27);
  a.flourish = calm ? 0 : k*Math.sin(salute*8);
  a.talk = talk ? (calm ? 0.4 : 0.55+0.45*bob) : 0;
  a.bounce = calm ? 0 : 0.135*k + 0.026*bob*(n+a.talk);
  a.glance = calm || talk || k || n ? 0 : Math.tanh(3*Math.sin(t*2.35))*0.57;
  a.expression = k>0.35 ? 'joy' : n>0.2 ? 'focus' : talk && bob>0 ? 'laugh'
    : t%3.2<0.12 ? 'blink' : Math.abs(a.glance)>0.545 ? 'focus' : 'grin';
  // Snap his eyes back up over his notes before resuming the audit.
  const peek = !calm && n ? n*Math.max(0,Math.sin(t*4))**2 : 0;
  a.talk += peek*1.4;
  if (peek>0.65) a.expression = 'grin';
  animatePerson(v.fig,dt,a);
  v.burst.visible = !calm && (salute>0.65 || peek>0.72 || (talk && bob>0.4));
  v.burst.scale.setScalar(1+0.09*bob);
  v.hat.position.y = (calm ? 0.04 : 0.124)*salute;
  v.hat.rotation.z = 0.34*a.flourish;
  v.hat.rotation.x = -0.28*salute;
  v.flag.rotation.y = calm ? 0 : Math.sin(t*7)*0.24;
  v.tie.rotation.z = calm ? 0 : 0.25*Math.sin(7*t)+0.55*a.flourish;
  v.tie.rotation.x = -0.16-Math.min(0.72,Math.abs(v.ride.speed)*0.07);
  v.pad.visible = v.pencil.visible = n>0.025;
  v.pad.position.set(0.235,0.18+0.34*n,0.5);
  v.pad.rotation.set(0.27,0.35,-0.65*(1-n)+0.06*a.stroke);
  v.pencil.position.set(0.1+0.075*a.stroke,0.21+0.37*n,0.375);
  v.pencil.rotation.z = 1.02+0.27*a.stroke;
}
