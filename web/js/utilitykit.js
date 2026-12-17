// Municipal ball works. Static colour and trim share a single mesh per
// assembly. Pipe collars use the same spline as the travelling balls.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';
import { CHUTE_BUCKETS, DISPENSER, FILLER } from './layout.js';

const teal = 0x087c73, pine = 0x10483f, cream = 0xffefca, ink = 0x20343e;
const orange = 0xff7921, gold = 0xffbe22, red = 0xe04326, brass = 0xb06019;
const half = Math.PI / 2;
const box = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,w,h,d,rz});
const pad = (color,x,y,z,w,h,d,r,b) => ({color,x,y,z,g:softBox(w,h,d,r,b)});
const cyl = (color,x,y,z,r,h,rx=0,n=12) =>
  ({color,x,y,z,g:new THREE.CylinderGeometry(r,r,h,n),rx});
const ring = (color,x,y,z,r,t,rx=half) =>
  ({color,x,y,z,g:new THREE.TorusGeometry(r,t,5,20),rx});
const dot = (color,x,y,z,r) => ({color,x,y,z,g:new THREE.SphereGeometry(r,8,5)});
const enamel = new THREE.MeshLambertMaterial({vertexColors:true});

export function fitPipe(mesh, clean) {
  const {path,radius:r} = mesh.geometry.parameters;
  const parts = [], axis = new THREE.Vector3(0,0,1);
  const count = Math.max(2,Math.round(path.getLength()/1.38));
  for (let i=0;i<=count;i++) {
    const end = i===0 || i===count;
    const u = end ? (i===0 ? 0.025 : 0.975) : i/count;
    const {x,y,z} = path.getPointAt(u);
    const q = new THREE.Quaternion().setFromUnitVectors(axis,path.getTangentAt(u));
    // Open flanges, so the balls pass through the centre.
    for (const s of [-1,1]) {
      const g = new THREE.TorusGeometry(r+0.009,0.021,5,12)
        .translate(0,0,s*0.052).applyQuaternion(q);
      parts.push({color:end ? ink : brass,x,y,z,g});
    }
    parts.push({color:clean ? teal : orange,x,y,z,
      g:new THREE.CylinderGeometry(r+0.024,r+0.024,0.094,12,1,true).rotateX(half).applyQuaternion(q)},
      {color:cream,x,y,z,g:new THREE.TorusGeometry(r+0.024,0.009,4,12).applyQuaternion(q)});
  }
  // Trace the same longitudinal edges as the glass so pipes stay legible
  // against grass even when there are no balls moving through them.
  const {tubularSegments,radialSegments} = mesh.geometry.parameters;
  const vertices = mesh.geometry.attributes.position;
  for (const edge of [0,Math.floor(radialSegments/2)]) {
    const points = [];
    for (let i=0;i<=tubularSegments;i++)
      points.push(new THREE.Vector3().fromBufferAttribute(vertices,i*(radialSegments+1)+edge));
    parts.push({color:edge ? 0x64afbc : 0xdaf9ed,
      g:new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),tubularSegments,0.008,4,false)});
  }
  const trim = new THREE.Mesh(mergeParts(parts),enamel);
  trim.name = 'pipe-collars';
  mesh.add(trim);
  return trim;
}

export function siloJacket() {
  const p = [
    cyl(ink,0,0.06,0,0.608,0.12,0,28),cyl(teal,0,0.147,0,0.58,0.097,0,28),
    cyl(pine,0,2.53,0,0.594,0.13,0,28),cyl(teal,0,2.633,0,0.54,0.084,0,28),
    cyl(gold,0,2.71,0,0.201,0.098),dot(cream,0,2.816,0,0.131),
    ring(gold,0,0.2,0,0.523,0.031),ring(gold,0,2.465,0,0.529,0.033),
  ];
  for (let j=0;j<4;j++) {
    const a = j*half+Math.PI/4, x = 0.5*Math.sin(a), z = 0.5*Math.cos(a);
    p.push(cyl(teal,x,1.33,z,0.036,2.33,0,8));
    for (const y of [0.256,2.386]) p.push(cyl(cream,x,y,z,0.056,0.123,0,8));
  }
  // Graduations on both sides of the sight glass. The gold float rides the fill.
  for (const s of [-1,1]) {
    p.push(box(pine,s*0.28,1.327,s*0.435,0.097,2.26,0.074));
    for (let i=0;i<=20;i++) {
      const major = i%5===0;
      p.push(box(major ? gold : cream,s*0.28,0.268+i*0.106,s*0.477,major?0.147:0.067,major?0.033:0.016,0.016));
    }
  }
  return mergeParts(p);
}

export function siloFloat() {
  return mergeParts([ring(gold,0,0,0,0.591,0.021),
    ...[-1,1].map(s=>box(orange,0,0,s*0.601,0.143,0.093,0.049))]);
}

// Dispenser frame in world axes, front faces -Z. Keep the readout and
// glowing sign as separate surfaces for props.js to update.
export function dispenserShell() {
  const p = [
    pad(red,0,0.76,0,0.9,1.46,0.7,0.11,0.045),
    pad(ink,0,0.089,0,0.976,0.161,0.772,0.042,0.026),
    pad(cream,0,0.193,0,0.929,0.053,0.732,0.016,0.009),
    pad(cream,0,1.45,0,0.958,0.097,0.757,0.026,0.019),
    ring(ink,0,1.52,0,0.41,0.037),ring(gold,0,1.565,0,0.41,0.026),
    cyl(ink,0,1.923,0,0.134,0.055),cyl(gold,0,1.955,0,0.121,0.019),
    pad(ink,0,1.677,-0.435,1.032,0.328,0.238,0.061,0.03),
    pad(gold,0,1.68,-0.545,0.957,0.275,0.032,0.041,0.011),
    pad(ink,0.08,0.98,-0.362,0.634,0.476,0.056,0.053,0.019),
    pad(cream,0,0.497,-0.351,0.583,0.399,0.058,0.068,0.015),
    pad(ink,0,0.492,-0.379,0.516,0.344,0.042,0.051,0.014),
    pad(gold,0,0.307,-0.47,0.616,0.065,0.321,0.017,0.013),
    cyl(0x187fd5,0,0.496,-0.482,0.162,0.297,0,16),
    ring(cream,0,0.609,-0.482,0.161,0.013),
    cyl(ink,0,0.65,-0.482,0.149,0.016),
    box(cream,0,0.747,0.354,0.801,0.062,0.026)
  ];
  for (const bucket of CHUTE_BUCKETS) {
    const z = bucket.z-DISPENSER.z;
    p.push(box(pine,0.49,1.256,z,0.211,0.149,0.203),
      cyl(ink,0.537,1.15,z,0.088,0.194),
      ring(gold,0.537,1.064,z,0.087,0.023),
      ring(teal,0.66,0.031,z,0.183,0.026));
  }
  for (let j=0;j<4;j++) p.push(box(ink,-0.449,0.415+0.064*j,0,0.023,0.027,0.36));
  for (const s of [-1,1]) p.push(cyl(gold,0.348*s,0.279,-0.35,0.027,0.035,half));
  return mergeParts(p);
}

export function fillerShell(tier) {
  const {W,H,D,SPOUT_Y:y} = FILLER;
  const paint = tier>=2 ? gold : 0x879698;
  const p = [
    pad(paint,0,H/2,0,W,H,D,0.07,0.029),
    pad(ink,0,0.069,0,W+0.04,0.124,D+0.044,0.031,0.024),
    pad(ink,0,H,0,W+0.041,0.072,D+0.033,0.02,0.015),
    cyl(teal,0,1.027,-0.316,0.167,0.104,half),
    cyl(cream,0,1.027,-0.375,0.12,0.028,half),
    cyl(ink,0,1.027,-0.394,0.056,0.02,half),
    box(pine,0,y,-0.388,0.223,0.101,0.244),
    cyl(ink,0,y-0.103,-0.42,0.081,0.136),
    ring(cream,0,y-0.148,-0.42,0.085,0.017),
    cyl(ink,0.119,H+0.108,0,0.063,0.177),
    {color:teal,x:0.231,y:H+0.199,g:new THREE.CylinderGeometry(0.067,0.067,0.25,10),rz:half},
    dot(teal,0.12,H+0.199,0,0.069)
  ];
  for (let j=0;j<3;j++) p.push(box(ink,0,0.282+j*0.067,-D/2,0.296,0.03,0.014));
  if (tier>=2) {
    for (const s of [-1,1]) p.push(box(orange,s*0.188,0.509,-0.304,0.054,0.347,0.023));
    p.push(dot(0x68e578,-0.169,1.167,-0.316,0.039));
  }
  return mergeParts(p);
}

// Crank-speed dial, manifold, louvres, brass axle bushes and enamel hopper bands.
// The pointer is the only independent moving part here.
export function washerTrim() {
  const p = [
    ring(gold,0,1.928,0,0.443,0.041),ring(pine,0,1.879,0,0.434,0.019),
    ring(cream,0,1.776,0,0.369,0.023),ring(gold,0,1.576,0,0.22,0.027),
    ring(gold,0,1.2,0.375,0.22,0.05,0),
    cyl(ink,-0.347,1.305,0.381,0.113,0.068,half,20),
    ring(gold,-0.347,1.305,0.416,0.095,0.014,0),
    cyl(cream,-0.347,1.305,0.419,0.09,0.008,half,20),
    cyl(pine,0,1.05,-0.402,0.143,0.129,half),
    ring(gold,0,1.05,-0.468,0.134,0.018,0),
    box(pine,0,0.225,0,0.439,0.135,0.439),
    box(cream,0,0.277,0,0.447,0.033,0.447)
  ];
  for (let i=0;i<7;i++) {
    const a = (i-3)*0.422;
    p.push(box(i===6 ? red : ink,-0.347+Math.sin(a)*0.069,1.305+Math.cos(a)*0.069,0.426,0.009,0.024,0.006,-a));
  }
  for (let i=0;i<8;i++) {
    const a = i*Math.PI/4;
    p.push(cyl(ink,0.22*Math.cos(a),1.2+0.22*Math.sin(a),0.425,0.017,0.018,half,6));
  }
  for (const s of [-1,1]) {
    p.push({color:ink,x:s*0.48,y:1.2,g:new THREE.CylinderGeometry(0.151,0.151,0.067,16),rz:half},
      {color:gold,x:s*0.518,y:1.2,g:new THREE.CylinderGeometry(0.112,0.112,0.038,16),rz:half},
      cyl(pine,s*0.302,0.437,0,0.044,0.597),cyl(gold,s*0.302,0.236,0,0.056,0.093),
      cyl(gold,s*0.302,0.64,0,0.056,0.083),box(cream,s*0.34,1.02,0.37,0.173,0.037,0.026));
  }
  for (let i=0;i<4;i++) p.push(box(ink,0.337,1.145+i*0.072,0.37,0.135,0.037,0.024));
  return mergeParts(p);
}

export function speedNeedle() {
  return mergeParts([box(red,0,0.029,0,0.016,0.078,0.009),cyl(ink,0,0,0.004,0.018,0.017,half)]);
}

export function crankGrip() {
  return mergeParts([cyl(red,0,0,0,0.05,0.132),
    ...[-1,1].map(s=>cyl(gold,0,s*0.057,0,0.056,0.015)),
    ...[-1,0,1].map(i=>cyl(ink,0,i*0.029,0,0.052,0.012))]);
}

// The filler winds through one revolution with each bucket, then parks.
export function fillerRotor() {
  const m = new THREE.Mesh(mergeParts([
    box(red,0,0.051,0,0.028,0.102,0.012),
    cyl(gold,0,0,0.002,0.029,0.02,half),
    dot(red,0,0.093,0,0.022)
  ]),enamel);
  m.name = 'filler-progress';
  m.position.set(0,1.027,-0.416);
  return m;
}

// The industrial upgrade is a matching panelled enclosure. Keep the top
// clear down the middle for the glass chute and its couplings.
export function industrialHood() {
  const p = [
    pad(teal,0,0.484,-0.85,1.1,0.896,0.5,0.092,0.028),
    pad(ink,0,0.078,-0.85,1.19,0.125,0.561,0.033,0.02),
    pad(cream,0,0.875,-0.85,1.155,0.072,0.541,0.022,0.012),
    cyl(ink,0.4,0.963,-0.85,0.107,0.089),
    box(gold,0,0.182,-1.093,1.034,0.049,0.038)
  ];
  for (const s of [-1,1]) {
    for (const y of [0.091,0.916]) {
      p.push(cyl(pine,0.7*s,y,-0.85,0.154,0.102),
        box(pine,s*0.56,y,-0.85,0.313,0.08,0.231),
        cyl(gold,0.7*s,y+0.05,-0.85,0.123,0.016));
    }
    for (let i=0;i<4;i++) p.push(box(ink,s*0.411,0.245+i*0.049,-1.103,0.136,0.021,0.014));
    p.push(box(gold,s*0.552,0.51,-0.85,0.02,0.49,0.078));
  }
  return mergeParts(p);
}

// Pack from the narrow throat up. Fixed slots keep the outer balls inside
// the flared wall as the heap empties and avoid rewriting matrices per wash.
export function hopperHeap() {
  const layers = [
    [[1,0],[6,0.109]],
    [[1,0],[6,0.109]],
    [[1,0],[6,0.109],[12,0.218]],
    [[1,0],[6,0.109],[12,0.218],[18,0.327]],
    [[10,0.179]]
  ];
  const slots = layers.reduce((n,rings)=>n+rings.reduce((k,[count])=>k+count,0),0);
  const heap = new THREE.InstancedMesh(new THREE.SphereGeometry(0.053,8,6),
    new THREE.MeshLambertMaterial({color:0x744326}),slots);
  heap.name = 'washer-hopper';
  const m = new THREE.Matrix4();
  let slot = 0;
  layers.forEach((rings,i) => {
    for (const [count,r] of rings) for (let j=0;j<count;j++) {
      const a = 2*Math.PI*j/count+i*0.43;
      heap.setMatrixAt(slot++,m.makeTranslation(r*Math.cos(a),1.608+0.11*i,r*Math.sin(a)));
    }
  });
  heap.computeBoundingSphere();
  heap.count = 0;
  return heap;
}
