// One active set of architecture. Each piece is a single vertex-colour
// draw, rebuilt only when the promotion changes the venue.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { DECK_ART } from './deckkit.js';

const cream = 0xffedc8, gold = 0xffb92d, red = 0xe54327, white = 0xfff9e9, dark = 0x203445;
export const liveries = [
  {roof:0xe34420, trim:0x116655, accent:0xff8c23, wall:0xffde98},
  {roof:0x106057, trim:0x11473e, accent:0xe9b137, wall:0xfff2c7},
  {roof:0x504293, trim:0x342866, accent:0x22cfbf, wall:0xffd8b5},
  {roof:0xd83225, trim:0x253965, accent:0xffb322, wall:0xffecd0},
  {roof:0xa62c23, trim:0x256549, accent:0xffc445, wall:0xde6241},
  {roof:0x305398, trim:0x1d3058, accent:0x42dfed, wall:0xd4e4e7},
  {roof:0xec7422, trim:0x094f52, accent:0xffcd26, wall:0xffe5a8}
];
const box = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,w,h,d,rz});
const tube = (color,x,y,z,r,h,n=12) => ({color,x,y,z,g:new THREE.CylinderGeometry(r,r,h,n)});
const ball = (color,x,y,z,r) => ({color,x,y,z,g:new THREE.SphereGeometry(r,12,8)});
const disc = (color,x,y,z,r,d) => ({...tube(color,x,y,z,r,d,20),rx:Math.PI/2});
const ring = (color,x,y,z,r,t,rx=0,ry=0) => ({color,x,y,z,g:new THREE.TorusGeometry(r,t,5,24),rx,ry});

// Club clock, stacked neon fins, stadium lights, farm windmill, observatory
// and the crew's trophy bucket. Y is the base of each roof ornament.
function crest(p,id,x,y,z,k) {
  const {accent,trim,roof} = liveries[id];
  const parts = [];
  if (id===0) {
    parts.push(tube(trim,0,0.16,0,0.49,0.32),tube(gold,0,0.34,0,0.55,0.1),ball(white,0,1.04,0,0.8));
    for (const s of [-1,1]) {
      parts.push(box(red,0,0.48,s*0.69,0.23,0.59,0.09),box(red,0,0.819,s*0.77,0.234,0.234,0.09,Math.PI/4));
      for (const a of [-1,1]) parts.push(disc(dark,a*0.245,1.21,s*0.749,0.07,0.044));
    }
  } else if (id===1) {
    parts.push(box(cream,0,1.15,0,2.33,2.34,1.85),box(trim,0,2.32,0,2.66,0.2,2.13),
      {color:roof,y:2.97,g:new THREE.ConeGeometry(1.94,1.27,4).rotateY(Math.PI/4)},ball(gold,0,3.68,0,0.17));
    for (const s of [-1,1]) parts.push(disc(trim,0,1.23,s*0.94,0.92,0.11),
      disc(white,0,1.23,s,0.779,0.045),ring(gold,0,1.23,s*1.023,0.81,0.052),
      box(trim,-0.16,1.43,s*1.06,0.094,0.55,0.06,0.68),
      box(trim,0.245,1.37,s*1.06,0.08,0.64,0.06,-1.05),disc(gold,0,1.23,s*1.1,0.106,0.05));
  } else if (id===2) {
    for (let i=-2;i<=2;i++) {
      const h = 3.65-Math.abs(i)*0.83;
      parts.push(box(trim,i*0.69,h/2,0,0.66,h,1.1),
        box(i%2 ? 0xff6384 : accent,i*0.69,h/2,0,0.238,h-0.18,1.14));
    }
    parts.push(disc(cream,0,1,0,0.78,1.24),disc(roof,0,1,0,0.57,1.27),box(gold,0,1,0,0.56,0.56,1.3,Math.PI/4));
  } else if (id===3) {
    for (const s of [-1,1]) parts.push(box(trim,s*0.69,0.64,0,0.2,1.28,0.23));
    parts.push(box(dark,0,1.82,0,3.35,1.78,0.58),box(roof,0,2.78,0,3.54,0.16,0.73));
    for (let i=-1;i<=1;i++) for (const h of [1.43,2.22]) {
      parts.push(disc(gold,i, h,0,0.36,0.63),disc(white,i,h,0,0.29,0.69));
    }
  } else if (id===4) {
    parts.push({color:cream,y:1.1,g:new THREE.CylinderGeometry(0.59,0.9,2.2,8)},
      {color:roof,y:2.54,g:new THREE.ConeGeometry(0.86,0.86,8)});
  } else if (id===5) {
    parts.push(tube(trim,0,0.36,0,1.35,0.72),tube(accent,0,0.7,0,1.42,0.16),
      ball(white,0,1.51,0,1.16),tube(gold,0,2.96,0,0.062,0.89),ball(red,0,3.45,0,0.19));
  } else {
    parts.push(tube(trim,0,0.21,0,1.1,0.42),
      {color:gold,y:1.12,g:new THREE.CylinderGeometry(1.18,0.81,1.55,16)},
      tube(cream,0,1.84,0,1.22,0.16),ring(trim,0,1.87,0,1.13,0.085),
      disc(trim,0,1.19,0,0.39,2.22),disc(cream,0,1.19,0,0.27,2.29));
    for (let i=-1;i<=1;i++) parts.push(ball(white,i*0.67,2.04,0,0.42));
    parts.push(ball(white,0.29,2.54,0,0.4));
  }
  for (const part of parts) {
    const geo = part.g ?? new THREE.BoxGeometry(part.w,part.h,part.d);
    p.push({...part,g:geo.scale(k,k,k),x:x+(part.x??0)*k,y:y+(part.y??0)*k,z:z+(part.z??0)*k});
  }
}

export function gateGeometry(id) {
  const {trim,accent,roof} = liveries[id], p = [
    box(trim,0,5.45,0,9.8,1.5,0.3),
    box(accent,0,4.74,0,9.92,0.11,0.49),box(cream,0,6.16,0,10.04,0.14,0.55),
    box(roof,0,6.32,0,10.32,0.22,0.79)
  ];
  for (const s of [-1,1]) {
    const x = s*4.4;
    p.push(box(trim,x,2.52,0,0.61,5.04,0.61),box(cream,x,0.55,0,0.87,1.1,0.87),
      box(trim,x,0.13,0,0.98,0.26,0.98),box(accent,x,1.15,0,0.91,0.15,0.91),
      box(cream,x,4.45,0,0.84,0.46,0.84),box(accent,x,4.2,0,0.76,0.12,0.76),
      box(cream,x,2.78,0,0.21,2.69,0.638),box(trim,x,6.55,0,0.65,0.24,0.65),
      ball(cream,x,6.91,0,0.32),
      box(trim,x-s*0.49,4.22,0,0.24,1.63,0.28,-s*0.79));
    for (const side of [-1,1]) {
      p.push(disc(accent,x,2.99,side*0.33,0.262,0.094),disc(cream,x,2.99,side*0.392,0.17,0.05));
    }
  }
  crest(p,id,0,6.4,0,id===0 ? 1.12 : 0.74);
  return mergeParts(p);
}

export function houseGeometry(id) {
  const {trim,roof,accent} = liveries[id];
  const p = [box(cream,0,4.48,0,15.05,0.25,9.63),
    box(trim,0,4.33,-4.64,14.93,0.14,0.33),box(cream,0,6.33,-0.2,4.1,1.49,3.23),
    box(roof,0,7.07,-0.2,4.39,0.22,3.54),box(accent,0,7.22,-0.2,4.1,0.09,3.32)];
  for (const s of [-1,1]) {
    p.push(box(cream,s*6.88,2.35,-4,0.34,4.23,0.32),
      box(trim,s*6.96,1.76,0,0.18,3.52,0.36),
      box(trim,s*5.69,5.07,-3.16,0.92,1.51,1.36),
      box(roof,s*5.69,5.87,-3.16,1.12,0.17,1.54),
      box(cream,s*5.69,5.42,-3.858,0.63,0.5,0.075),
      box(accent,s*5.69,5.42,-3.91,0.074,0.52,0.047));
    for (let j=0;j<4;j++) {
      const x = s*(1.52+j*1.42);
      p.push(box(trim,x,0.82,-6.31,0.116,1.03,0.116),box(cream,x,1.37,-6.31,0.16,0.106,0.16));
    }
    p.push(box(trim,s*3.64,1.29,-6.31,4.34,0.11,0.126));
    // The porch reads at ground level while the roof stays visible from the range.
    for (const dx of [2.94,5.1]) {
      const x = s*dx;
      p.push(box(trim,x,1.055,-4.36,1.77,0.305,0.358),
        box(accent,x,1.205,-4.36,1.82,0.07,0.415));
      for (let j=-2;j<=2;j++) {
        const petal = j%2 ? white : (id===4 ? gold : 0xf16352);
        p.push({color:0x5b9a39,x:x+j*0.32,y:1.27,z:-4.36,g:new THREE.SphereGeometry(0.193,6,4)},
          {color:petal,x:x+j*0.32,y:1.408,z:-4.462,g:new THREE.IcosahedronGeometry(0.108)});
      }
    }
    if (id===1) {
      // Paired portico columns with broad stone capitals.
      for (const dx of [0.97,1.35]) p.push(tube(cream,s*dx,1.767,-6.07,0.144,2.94),
        tube(trim,s*dx,0.56,-6.07,0.178,0.53),tube(gold,s*dx,3.081,-6.07,0.195,0.131));
    } else if (id===4) {
      p.push(box(cream,s*6.54,2.28,-4.09,0.21,3.93,0.17),
        box(trim,s*5.705,5.42,-3.931,0.67,0.065,0.044,0.57));
    } else if (id===5) {
      p.push(tube(trim,s*6.95,2.4,-4.15,0.32,4.19),
        tube(accent,s*6.95,3.8,-4.15,0.339,0.42),tube(cream,s*6.95,0.55,-4.15,0.403,0.63));
    } else if (id===3 || id===6) {
      const x = s*6.68;
      p.push(tube(cream,x,5.02,-4.31,0.065,4.6,8),
        {color:trim,x:x+s*0.85,y:6.74,z:-4.31,g:new THREE.ConeGeometry(0.59,1.72,4).rotateZ(-s*Math.PI/2)},
        ball(gold,x,7.42,-4.31,0.15));
    }
    for (const dz of [-2,2]) {
      p.push(box(trim,s*7.03,2.28,dz,0.19,2.23,2.31),box(0xffbc5c,s*7.14,2.28,dz,0.05,1.83,1.96),
        box(trim,s*7.18,2.28,dz,0.07,1.91,0.095),box(trim,s*7.18,2.28,dz,0.07,0.09,2));
    }
  }
  crest(p,id,0,7.24,-0.2,id===0 ? 1.34 : 1.06);
  return mergeParts(p);
}

export function deckCrown(id) {
  const {trim,roof,accent} = liveries[id], p = [];
  const y = DECK_ART.WALL_TOP, z = DECK_ART.WALL_Z;
  p.push(box(trim,0,y+0.12,z,40.4,0.31,0.62),box(accent,0,y+0.324,z,40.54,0.116,0.72));
  // Front marquee behind the rail. Leave the screen at the east end clear.
  p.push(box(trim,0,y+0.9,z,13.28,1.89,0.56),
    box(accent,0,y+1.88,z,13.6,0.145,0.83),box(cream,0,y+0.086,z,13.5,0.14,0.81));
  for (const s of [-1,1]) {
    for (const height of [0.22,1.72]) for (let i=0;i<12;i++)
      p.push({color:white,x:s*(0.27+i*0.541),y:y+height,z:z-0.299,g:new THREE.IcosahedronGeometry(0.07)});
    const x = s*10.55;
    p.push(box(trim,x,y+0.53,z,4.17,0.86,1.42),box(cream,x,y+0.98,z,4.41,0.16,1.57));
    if (id===3 || id===2) crest(p,id,x,y+1.05,z,0.98);
    else if (id===4) {
      // Red haylofts with a pair of crossed doors.
      p.push(box(roof,x,y+1.95,z,3.48,1.88,1.62),
        box(trim,x,y+1.95,z,1.86,1.87,1.68));
      for (const m of [-1,1]) p.push(box(cream,x,y+1.95,z,0.152,2.38,1.77,m*Math.PI/4),
        box(trim,x+m*0.98,y+3.36,z,2.28,0.21,2.14,-m*0.453));
    } else if (id===5) {
      for (const m of [-1,1]) {
        p.push(tube(trim,x+m, y+1.97,z,0.39,2),tube(accent,x+m,y+2.65,z,0.436,0.31),
          {color:cream,x:x+m,y:y+3.37,z,g:new THREE.ConeGeometry(0.41,0.9,10)});
      }
      p.push(ring(accent,x,y+2.43,z,1.69,0.093,1.29,0.44));
    } else {
      for (const m of [-1,0,1]) p.push(tube(trim,x+m,y+1.418,z,0.16,0.85,8),
        ball(m===0?gold:cream,x+m,y+1.99+(m===0?0.32:0),z,0.588));
    }
    for (let j=0;j<5;j++) {
      const h = id===2 ? 1.62-j*0.27 : 0.37;
      p.push(box(j%2?roof:accent,s*(13.48+j*1.4),y+0.38+h/2,z,1.24,h,0.501));
    }
  }
  return mergeParts(p);
}

// Ends and scallops are part of the purchased awning. Its presence and
// the length of the west wing remain controlled by the existing upgrade.
export function valance(id,width) {
  const {trim,accent,roof} = liveries[id];
  const p = [box(trim,0,0,0,width,0.5,0.126),
    box(accent,0,0.228,-0.065,width,0.076,0.086)];
  const n = Math.round(width/1.18), w = width/n;
  for (let i=0;i<n;i++) {
    const x = (i-(n-1)/2)*w, color = i%2 ? cream : (id===1 ? trim : roof);
    p.push(box(color,x,-0.014,-0.069,w,0.398,0.058));
    if (id===1 || id===4 || id===6) {
      p.push({color,x,y:-0.195,z:-0.068,g:new THREE.CylinderGeometry(0.5,0.5,0.06,8,1,false,-Math.PI/2,Math.PI)
        .rotateX(Math.PI/2).scale(w,0.39,1)});
    } else {
      p.push(box(i%2 ? cream : accent,x,-0.243,-0.073,w,0.073,0.076));
    }
  }
  return mergeParts(p);
}

// Keep a single geometry resident per location, including when a crew
// switches saves without reloading the page.
export function replaceShape(mesh,geometry) {
  mesh.geometry.dispose();
  mesh.geometry = geometry;
}

// Both landmarks share one moving part per theme. Keep the pivots in
// crest coordinates so the small gate and the clubhouse turn together.
function mill() {
  const {trim,accent} = liveries[4];
  const parts = [disc(red,0,0,0,0.34,1.88),disc(gold,0,0,0,0.19,1.96)];
  for (let i=0;i<4;i++) {
    const a = i*Math.PI/2+0.55, x = -Math.sin(a), y = Math.cos(a);
    for (const side of [-1,1]) {
      parts.push(box(trim,x*1.13,y*1.13,side*0.82,0.43,1.86,0.12,a),
        box(accent,x*1.36,y*1.36,side*0.89,0.29,1.22,0.045,a));
    }
  }
  return mergeParts(parts);
}

function orbit() {
  const tilt = 0.36;
  return mergeParts([ring(liveries[5].accent,0,0,0,1.9,0.106,Math.PI/2-tilt),
    ball(0xff7625,0,1.9*Math.sin(tilt),1.9*Math.cos(tilt),0.32)]);
}

// The snack thief wears a club visor and keeps one eye on the counter.
function gull() {
  const orange = 0xff801b, blue = 0x12655e;
  const parts = [
    {color:white,x:0,y:0.26,z:0,g:new THREE.SphereGeometry(0.22,10,7).scale(1,0.91,1.43)},
    ball(white,0,0.491,-0.145,0.19),
    box(dark,0,0.31,0.308,0.26,0.052,0.22),
    tube(blue,0,0.596,-0.145,0.18,0.06),
    box(blue,0,0.58,-0.31,0.37,0.035,0.21),
    box(orange,0,0.454,-0.369,0.132,0.072,0.17),
    box(gold,0.05,0.428,-0.449,0.42,0.044,0.045,0.19)
  ];
  for (const s of [-1,1]) parts.push(
    box(orange,s*0.049,0.022,-0.016,0.048,0.042,0.119),
    tube(orange,s*0.049,0.071,0,0.019,0.095,6),
    ball(dark,s*0.101,0.508,-0.3,0.032),
    {color:0x9cb7c6,x:s*0.179,y:0.254,z:0.062,g:new THREE.SphereGeometry(0.1,8,5).scale(0.76,1.23,2.37)}
  );
  return mergeParts(parts);
}

export function venueMotion(gate) {
  const bird = new THREE.Mesh(gull(),gate.material);
  bird.name = 'snack-thief';
  // Fence post immediately to the right of the gate.
  bird.position.set(2.5-gate.position.x,1.2,0);
  gate.add(bird);
  const rotors = new THREE.Mesh(mill(),gate.material);
  const planet = new THREE.Mesh(orbit(),gate.material);
  rotors.name = 'windmill-sails';
  planet.name = 'planet-ring';
  const houseMill = rotors.clone(), housePlanet = planet.clone();
  function mount(parent,blades,ring,y,z,k) {
    blades.position.set(0,y+2.05*k,z);
    ring.position.set(0,y+1.53*k,z);
    blades.scale.setScalar(k);
    ring.scale.setScalar(k);
    parent.add(blades,ring);
  }
  mount(gate,rotors,planet,6.4,0,0.74);
  function select(id) {
    rotors.visible = houseMill.visible = id===4;
    planet.visible = housePlanet.visible = id===5;
  }
  select(0);
  let time = 0;
  return {
    attachHouse(house) { mount(house,houseMill,housePlanet,7.24,-0.2,1.06); },
    select,
    tick(dt,calm) {
      if (calm) return;
      time += dt;
      if (rotors.visible) rotors.rotation.z = houseMill.rotation.z = -0.63*time+0.12*Math.sin(time*0.81);
      if (planet.visible) planet.rotation.y = housePlanet.rotation.y = time*0.48;
      // Two quick hops, a suspicious look, then a long pause.
      const phase = time%11;
      const hop = phase<0.55 ? Math.min(1,phase/0.38) : Math.min(1,(phase-0.55)/0.31);
      bird.position.y = 1.2+0.48*hop*(1-hop);
      bird.rotation.y = 0.2+0.85*Math.tanh(5*Math.sin((phase-0.22)*Math.PI*2/11));
      bird.rotation.x = 0.25*Math.max(0,1-Math.abs(phase-2.4)*3);
    }
  };
}
