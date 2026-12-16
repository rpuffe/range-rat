// Crew cart, local -Z forward. The server owns every dimension that affects pickup.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';

const ink = 0x253039, rubber = 0x252330, ivory = 0xffefc5, amber = 0xffae18;
const orange = 0xff721b, red = 0xe43023, steel = 0x9daeb1, half = Math.PI / 2;
const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
const box = (color,x,y,z,w,h,d) => ({ color,x,y,z,w,h,d });
const pad = (color,x,y,z,w,h,d,r,b) => ({ color,x,y,z,g:softBox(w,h,d,r,b) });
const disc = (color,x,y,z,r,h,rx=half,rz=0) =>
  ({color,x,y,z,g:new THREE.CylinderGeometry(r,r,h,16),rx,rz});

function trimGeometry() {
  const parts = [
    box(ink,0,0.32,0,1.22,0.16,2.21),
    pad(ink,0,0.38,-1.22,1.52,0.16,0.18,0.04,0.03),
    pad(ink,0,0.31,1.18,1.49,0.115,0.16,0.03,0.022),
    pad(ink,0,0.65,-1.21,0.65,0.2,0.08,0.06,0.015),
    box(steel,0,0.65,-1.255,0.5,0.032,0.016),
    disc(amber,0,0.65,-1.27,0.086,0.035), disc(ivory,0,0.65,-1.29,0.05,0.012),
    // Piped bench, backrest, dashboard and wheel.
    pad(0x59332a,0,0.825,0.27,1.29,0.14,0.59,0.035,0.03),
    pad(0xba6533,0,0.9,0.26,1.26,0.115,0.58,0.03,0.025),
    pad(0x74372a,0,1.13,0.59,1.26,0.49,0.16,0.08,0.04),
    pad(0xd68243,0,1.14,0.507,1.19,0.42,0.095,0.075,0.03),
    box(ivory,0,0.876,-0.037,1.16,0.016,0.016),
    box(ink,0,0.99,-0.57,1.18,0.13,0.21),
    disc(ink,0,1.095,-0.465,0.035,0.35,0.77),
    {color:ink,y:1.22,z:-0.34,rx:-0.8,g:new THREE.TorusGeometry(0.18,0.026,6,20)},
    box(ink,0,1.22,-0.34,0.36,0.033,0.04),disc(amber,0,1.22,-0.34,0.047,0.072,0.77),
  ];
  for (const s of [-1,1]) {
    // Lamp bezels, lenses, rear reflectors and bumper stops.
    const x = 0.49*s;
    parts.push(disc(ink,x,0.68,-1.2,0.152,0.08),disc(amber,x,0.68,-1.25,0.123,0.04),
      disc(0xfffbd6,x,0.68,-1.277,0.098,0.028),disc(ink,x,0.595,1.205,0.12,0.075),
      disc(red,x,0.595,1.25,0.092,0.045),disc(0xff9362,x,0.624,1.275,0.045,0.015),
      box(amber,x,0.38,-1.32,0.17,0.075,0.025),box(amber,x,0.31,1.27,0.2,0.045,0.025),
      box(ink,s*0.71,0.37,0,0.21,0.075,0.85),
      box(steel,s*0.81,0.39,0,0.025,0.044,0.78),
      box(ivory,s*0.711,0.692,0,0.024,0.04,2.16));
    for (const z of [-0.8,0.85]) parts.push(pad(ink,s*0.726,0.655,z,0.23,0.095,0.68,0.02,0.02));
  }
  return mergeParts(parts);
}

function tyreGeometry() {
  // Both faces have hubs so all four tyres use one buffer and rotate around X.
  const parts = [disc(rubber,0,0,0,0.292,0.257,0,half)];
  for (const s of [-1,1]) {
    parts.push(disc(ink,s*0.128,0,0,0.25,0.035,0,half),
      disc(ivory,s*0.15,0,0,0.18,0.025,0,half),
      disc(orange,s*0.166,0,0,0.121,0.022,0,half),
      disc(ink,s*0.18,0,0,0.057,0.023,0,half));
    for (let j=0;j<4;j++) {
      const a = j*half;
      parts.push(box(ivory,s*0.179,0.09*Math.sin(a),0.09*Math.cos(a),0.016,0.027,0.027));
    }
  }
  for (let j=0;j<16;j++) {
    const a = j*Math.PI/8;
    parts.push({...box(0x393439,0,0.287*Math.cos(a),0.287*Math.sin(a),0.25,0.026,0.077),rx:a});
  }
  return mergeParts(parts);
}

// All four bullseyes flash together. Two draws total, with a private red material per cart.
function targetGeometry() {
  const rims = [], marks = [];
  for (const [x,y,z,rx,ry] of [[-0.79,1.55,0.05,0,-half],[0.79,1.55,0.05,0,half],
    [0,1.55,0.92,0,0],[0,2.35,0.05,-half,0]]) {
    for (const [r,offset,color] of [[0.347,-0.015,ink],[0.32,0,red],[0.21,0.006,ivory],[0.1,0.012,red]]) {
      const g = new THREE.CircleGeometry(r,24).translate(0,0,offset);
      (color === red ? marks : rims).push({x,y,z,rx,ry,color,g});
    }
  }
  return [mergeParts(rims),mergeParts(marks)];
}

let kit;
function templates() {
  return kit ??= {
    body: softBox(1.4,0.45,2.4,0.105,0.05),
    paint: mergeParts([pad(0xffffff,0,0.846,-0.878,1.405,0.33,0.66,0.098,0.06),
      box(0xffffff,0,0.735,1.202,1.22,0.065,0.04),
      ...[-1,1].map(s=>box(0xffffff,s*0.706,0.735,0,0.022,0.055,2.2))]),
    trim:trimGeometry(), tyre:tyreGeometry(), targets:targetGeometry(),
    rimMat:new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),
    mud:new THREE.SphereGeometry(1,8,5), mudMat:new THREE.MeshLambertMaterial({color:0x913d18}),
  };
}

export function crewChassis(regional = false) {
  const t = templates(), g = new THREE.Group(), model = new THREE.Group();
  const body = new THREE.Mesh(t.body,new THREE.MeshLambertMaterial());
  body.position.y = 0.55;
  body.castShadow = true;
  const hood = new THREE.Mesh(t.paint,new THREE.MeshLambertMaterial({color:0x2e7d4f}));
  const trim = new THREE.Mesh(t.trim,solid);
  model.add(body,hood,trim);
  g.add(model);
  const wheels = [];
  for (const z of [-0.8,0.85]) for (const x of [-0.72,0.72]) {
    const w = new THREE.Mesh(t.tyre,solid);
    w.position.set(x,0.3,z);
    wheels.push(w);
    g.add(w);
  }
  const chassis = {g,model,body,hood,wheels,ride:{speed:0,travel:0,steer:0}};
  if (regional) {
    body.material.color.setHex(0xfff4d6);
    hood.material.color.setHex(0x07543f);
    return chassis;
  }
  const marks = new THREE.Mesh(t.targets[1],new THREE.MeshBasicMaterial({color:red,side:THREE.DoubleSide}));
  model.add(new THREE.Mesh(t.targets[0],t.rimMat),marks);
  // Fixed transforms, only the visible prefix changes with the server mud meter.
  const dirt = new THREE.InstancedMesh(t.mud,t.mudMat,16);
  const patch = new THREE.Object3D();
  for (let i=0;i<16;i++) {
    const side = i%4 < 2, sign = i%2 ? 1 : -1;
    const u = Math.floor(i/4)*0.25 - 0.375 + 0.045*Math.sin(i*7);
    const r = 0.13 + 0.052*Math.cos(i*5);
    patch.position.set(side ? 0.7*sign : u*1.33,0.554+0.088*Math.sin(i*2),side ? u*2.27 : 1.2*sign);
    patch.scale.set(side ? 0.033 : r,r*0.81,side ? r*1.45 : 0.033);
    patch.updateMatrix();
    dirt.setMatrixAt(i,patch.matrix);
  }
  dirt.computeBoundingSphere();
  dirt.count = 0;
  model.add(dirt);
  return { ...chassis, marks, dirt };
}

// Use rendered travel for both local and remote carts. Never change the root,
// hopper hinge, reel, chase camera or simulation pose.
export function ride(v, d, dt, amph, calm) {
  const a = v.ride, yaw = v.g.rotation.y;
  const turn = yaw - (a.yaw ?? yaw);
  a.yaw = yaw;
  const speed = dt > 0 ? d/dt : 0;
  const ease = 1 - Math.exp(-10*dt);
  a.speed += (speed-a.speed)*ease;
  a.travel += d;
  const steer = Math.atan2(Math.sin(turn),Math.cos(turn)) / Math.max(dt,0.001);
  a.steer += (THREE.MathUtils.clamp(steer*0.16,-0.34,0.34)-a.steer)*ease;
  for (let i=0;i<v.wheels.length;i++) {
    const w = v.wheels[i];
    w.visible = !amph;
    w.rotation.set(-a.travel/0.3,i<2 ? a.steer : 0,0,'YXZ');
  }
  const pitch = THREE.MathUtils.clamp((speed-a.speed)*0.009,-0.035,0.035);
  v.model.rotation.x = calm ? 0 : v.model.rotation.x + (pitch-v.model.rotation.x)*ease;
  v.model.position.y = calm ? 0 : Math.sin(a.travel*2.3)*0.012*Math.min(1,Math.abs(a.speed)/4);
}
